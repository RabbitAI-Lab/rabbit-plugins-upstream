#!/usr/bin/env python3
"""Agent Secret Guard — zero-dependency secret scanner for AI coding agents.

Scans a working tree (or git-staged files) for leaked credentials and reports
findings in REDACTED form only: rule name, file:line, and the first four
characters of the matched value followed by ``***``. Full secret values are
never printed.

Usage:
    python agent_secret_guard.py scan [path] [--json] [--staged]
    python agent_secret_guard.py init [path]
    python agent_secret_guard.py install-hook [path] [--force]
    python agent_secret_guard.py doctor [path]

Exit codes for ``scan``: 0 = clean, 1 = findings, 2 = usage/runtime error.
Requires Python 3.9+. Standard library only.
"""

import argparse
import fnmatch
import json
import math
import os
import re
import shutil
import stat
import subprocess
import sys
from collections import Counter
from pathlib import Path

__version__ = "0.1.0"

MAX_FILE_BYTES = 2 * 1024 * 1024  # skip files larger than 2 MiB

SKIP_DIRS = {
    ".git", "node_modules", "__pycache__", ".venv", "venv", "dist", "build",
    ".next", ".tox", ".mypy_cache", ".pytest_cache", "target", "vendor",
}

BINARY_EXTS = {
    ".png", ".jpg", ".jpeg", ".gif", ".webp", ".ico", ".pdf", ".zip", ".gz",
    ".tar", ".xz", ".bz2", ".7z", ".rar", ".exe", ".dll", ".so", ".dylib",
    ".class", ".jar", ".woff", ".woff2", ".ttf", ".otf", ".eot", ".mp3",
    ".mp4", ".mov", ".avi", ".wav", ".flac", ".pyc", ".pyo", ".bin", ".dat",
    ".db", ".sqlite", ".sqlite3",
}

# Values containing any of these markers are treated as placeholders, not leaks.
PLACEHOLDER_MARKERS = (
    "your-", "your_", "example", "xxx", "changeme", "change-me",
    "placeholder", "redacted", "<", "${", "{{", "****", "insert-",
    "replace-me", "replace_me", "todo", "dummy-value", "sample-value",
    "not-a-real", "fake-value",
)

# Each rule: (name, compiled pattern, group index holding the sensitive value)
RULES = [
    ("stripe-live-key",
     re.compile(r"\b[sr]k_live_[A-Za-z0-9]{16,}\b"), 0),
    ("anthropic-api-key",
     re.compile(r"\bsk-ant-[A-Za-z0-9_\-]{20,}\b"), 0),
    ("openai-api-key",
     re.compile(r"\bsk-(?:proj-)?[A-Za-z0-9_\-]{20,}\b"), 0),
    ("github-token",
     re.compile(r"\b(?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{36,}\b"), 0),
    ("github-fine-grained-pat",
     re.compile(r"\bgithub_pat_[A-Za-z0-9_]{20,}\b"), 0),
    ("aws-access-key-id",
     re.compile(r"\bAKIA[0-9A-Z]{16}\b"), 0),
    ("google-api-key",
     re.compile(r"\bAIza[0-9A-Za-z_\-]{35}\b"), 0),
    ("slack-token",
     re.compile(r"\bxox[baprs]-[A-Za-z0-9-]{10,}\b"), 0),
    ("jwt",
     re.compile(r"\beyJ[A-Za-z0-9_\-]{10,}\.[A-Za-z0-9_\-]{10,}"
                r"\.[A-Za-z0-9_\-]{10,}\b"), 0),
    ("pem-private-key",
     re.compile(r"-----BEGIN (?:RSA |EC |DSA |OPENSSH |PGP )?PRIVATE KEY-----"), 0),
    ("database-url-password",
     re.compile(r"\b(?:postgres(?:ql)?|mysql|mongodb(?:\+srv)?|redis|amqp)"
                r"://[^:\s/@'\"]+:([^@\s/'\"]{3,})@"), 1),
    ("generic-credential-assignment",
     re.compile(r"(?i)\b[A-Za-z0-9_\-]*(?:api[_-]?key|secret|token|password"
                r"|passwd|private[_-]?key)[A-Za-z0-9_\-]*\s*[:=]\s*"
                r"[\"']?([^\s\"',;]{16,})"), 1),
]


def is_placeholder(value):
    """Return True if a matched value looks like a documented placeholder."""
    low = value.lower()
    if any(marker in low for marker in PLACEHOLDER_MARKERS):
        return True
    # Values made of a single repeated character (aaaa..., 1111...) are filler.
    if len(set(value)) <= 2:
        return True
    return False


def shannon_entropy(value):
    if not value:
        return 0.0
    counts = Counter(value)
    n = len(value)
    return -sum((c / n) * math.log2(c / n) for c in counts.values())


def generic_value_looks_real(value):
    """Extra gate for the generic rule to keep false positives low."""
    if is_placeholder(value):
        return False
    # Code references / expressions are not literal credentials.
    if any(ch in value for ch in "()[]{}*"):
        return False
    # File paths and glob patterns are not literal credentials.
    if value.lower().endswith((".txt", ".md", ".py", ".js", ".json",
                               ".yaml", ".yml", ".toml")):
        return False
    if value.startswith(("$", "%", "@", "./", "../", "/")):
        return False
    has_digit = any(ch.isdigit() for ch in value)
    has_alpha = any(ch.isalpha() for ch in value)
    # Slug / entry-point values (e.g. a console-script target) are not secrets.
    if not has_digit and re.fullmatch(r"[a-z0-9_\-.:/]+", value):
        return False
    if not (has_digit and has_alpha):
        # Long pure-alpha strings can still be credentials if high entropy.
        if shannon_entropy(value) < 3.5:
            return False
    return shannon_entropy(value) >= 3.0


def redact(value):
    return value[:4] + "***"


class Finding:
    __slots__ = ("rule", "path", "line", "preview")

    def __init__(self, rule, path, line, preview):
        self.rule = rule
        self.path = path
        self.line = line
        self.preview = preview

    def to_dict(self):
        return {"rule": self.rule, "path": self.path,
                "line": self.line, "preview": self.preview}


def load_allowlist(root):
    """Read .secret-guard-allow: lines of ``rule:path-glob`` (# = comment).

    Use ``*:path-glob`` to allow every rule for matching paths.
    """
    entries = []
    allow_file = Path(root) / ".secret-guard-allow"
    if allow_file.is_file():
        for raw in allow_file.read_text(encoding="utf-8", errors="ignore").splitlines():
            line = raw.strip()
            if not line or line.startswith("#") or ":" not in line:
                continue
            rule, _, glob = line.partition(":")
            entries.append((rule.strip(), glob.strip()))
    return entries


def is_allowlisted(allowlist, rule, rel_path):
    for allowed_rule, glob in allowlist:
        if allowed_rule in ("*", rule) and fnmatch.fnmatch(rel_path, glob):
            return True
    return False


def scan_text(text, rel_path, allowlist):
    findings = []
    for lineno, line in enumerate(text.splitlines(), start=1):
        seen_spans = []
        for rule, pattern, group in RULES:
            for match in pattern.finditer(line):
                value = match.group(group)
                if value is None:
                    continue
                # Skip matches already covered by a more specific rule.
                span = match.span(group)
                if any(span[0] >= s and span[1] <= e for s, e in seen_spans):
                    continue
                if rule == "generic-credential-assignment":
                    if not generic_value_looks_real(value):
                        continue
                elif is_placeholder(value):
                    continue
                if is_allowlisted(allowlist, rule, rel_path):
                    continue
                seen_spans.append(span)
                findings.append(Finding(rule, rel_path, lineno, redact(value)))
    return findings


def iter_files(root):
    root = Path(root)
    if root.is_file():
        yield root
        return
    for dirpath, dirnames, filenames in os.walk(root):
        dirnames[:] = sorted(d for d in dirnames if d not in SKIP_DIRS)
        for name in sorted(filenames):
            yield Path(dirpath) / name


def scan_file(path, rel_path, allowlist):
    if path.suffix.lower() in BINARY_EXTS:
        return []
    try:
        if path.stat().st_size > MAX_FILE_BYTES:
            return []
        data = path.read_bytes()
    except OSError:
        return []
    if b"\x00" in data[:8192]:
        return []  # binary content
    text = data.decode("utf-8", errors="ignore")
    return scan_text(text, rel_path, allowlist)


def git_staged_files(root):
    """Return paths staged in git, or None if root is not a git work tree."""
    try:
        result = subprocess.run(
            ["git", "-C", str(root), "diff", "--cached", "--name-only",
             "--diff-filter=ACM"],
            capture_output=True, text=True, timeout=30,
        )
    except (OSError, subprocess.TimeoutExpired):
        return None
    if result.returncode != 0:
        return None
    return [line.strip() for line in result.stdout.splitlines() if line.strip()]


def cmd_scan(args):
    root = Path(args.path).resolve()
    if not root.exists():
        print("error: path does not exist: %s" % args.path, file=sys.stderr)
        return 2
    scan_root = root if root.is_dir() else root.parent
    allowlist = load_allowlist(scan_root)
    findings = []
    files_scanned = 0

    if args.staged:
        staged = git_staged_files(scan_root)
        if staged is None:
            print("error: --staged requires a git repository", file=sys.stderr)
            return 2
        targets = [scan_root / rel for rel in staged]
        for target in targets:
            if not target.is_file():
                continue
            files_scanned += 1
            rel = str(target.relative_to(scan_root))
            findings.extend(scan_file(target, rel, allowlist))
    else:
        for target in iter_files(root):
            files_scanned += 1
            try:
                rel = str(target.relative_to(scan_root))
            except ValueError:
                rel = str(target)
            findings.extend(scan_file(target, rel, allowlist))

    findings.sort(key=lambda f: (f.path, f.line, f.rule))
    if args.json:
        print(json.dumps({
            "clean": not findings,
            "files_scanned": files_scanned,
            "findings": [f.to_dict() for f in findings],
        }, indent=2))
    else:
        for f in findings:
            print("%s:%d: [%s] %s" % (f.path, f.line, f.rule, f.preview))
        if findings:
            print("\n%d potential secret(s) found in %d file(s) scanned. "
                  "Values are redacted; rotate anything real before committing."
                  % (len(findings), files_scanned))
        else:
            print("Clean: no secrets found in %d file(s) scanned." % files_scanned)
    return 1 if findings else 0


IGNORE_ENTRIES = [
    ".env",
    ".env.*",
    "!.env.example",
    "*.pem",
    "*.key",
    "id_rsa",
    "id_rsa.pub",
    "id_ed25519",
    "id_ed25519.pub",
    "credentials.json",
    ".secret-guard-allow.local",
]

GITIGNORE_MARKER = "# --- agent-secret-guard ---"

HOOK_SCRIPT = """#!/bin/sh
# agent-secret-guard pre-commit hook: block commits that stage secrets.
# Installed by: python agent_secret_guard.py install-hook
set -eu
if [ -f agent_secret_guard.py ]; then
  exec python3 agent_secret_guard.py scan . --staged
elif command -v agent-secret-guard >/dev/null 2>&1; then
  exec agent-secret-guard scan . --staged
else
  echo "agent-secret-guard not found; skipping secret scan" >&2
  exit 0
fi
"""

PRE_COMMIT_SNIPPET = """# Optional: if you use the pre-commit framework (https://pre-commit.com),
# merge this into your .pre-commit-config.yaml:
#
# repos:
#   - repo: local
#     hooks:
#       - id: agent-secret-guard
#         name: agent-secret-guard (staged secret scan)
#         entry: python3 agent_secret_guard.py scan . --staged
#         language: system
#         pass_filenames: false
#         always_run: true
"""


def append_ignore_entries(path, entries, marker=None):
    """Append missing entries to an ignore file. Returns True if changed."""
    existing_lines = []
    if path.is_file():
        existing_lines = path.read_text(encoding="utf-8", errors="ignore").splitlines()
    existing = {line.strip() for line in existing_lines}
    missing = [e for e in entries if e not in existing]
    if not missing:
        return False
    lines = list(existing_lines)
    if lines and lines[-1].strip():
        lines.append("")
    if marker and marker not in existing:
        lines.append(marker)
    lines.extend(missing)
    path.write_text("\n".join(lines) + "\n", encoding="utf-8")
    return True


def cmd_init(args):
    root = Path(args.path).resolve()
    root.mkdir(parents=True, exist_ok=True)
    changed = []
    for name in (".claudeignore", ".cursorignore"):
        if append_ignore_entries(root / name, IGNORE_ENTRIES):
            changed.append(name)
    if append_ignore_entries(root / ".gitignore", IGNORE_ENTRIES,
                             marker=GITIGNORE_MARKER):
        changed.append(".gitignore")
    hooks_dir = root / "hooks"
    hooks_dir.mkdir(exist_ok=True)
    hook_path = hooks_dir / "pre-commit"
    if not hook_path.is_file() or hook_path.read_text(
            encoding="utf-8", errors="ignore") != HOOK_SCRIPT:
        hook_path.write_text(HOOK_SCRIPT, encoding="utf-8")
        changed.append("hooks/pre-commit")
    hook_path.chmod(hook_path.stat().st_mode | stat.S_IXUSR | stat.S_IXGRP
                    | stat.S_IXOTH)
    snippet = root / "hooks" / "pre-commit-config.snippet.yaml"
    if not snippet.is_file():
        snippet.write_text(PRE_COMMIT_SNIPPET, encoding="utf-8")
        changed.append("hooks/pre-commit-config.snippet.yaml")
    if changed:
        print("Updated: " + ", ".join(changed))
    else:
        print("Already initialized; nothing to change (idempotent).")
    print("Next: python agent_secret_guard.py install-hook %s" % args.path)
    print("Then scan before every commit: "
          "python agent_secret_guard.py scan %s --staged" % args.path)
    return 0


def cmd_install_hook(args):
    root = Path(args.path).resolve()
    git_dir = root / ".git"
    if not git_dir.is_dir():
        print("error: %s is not a git repository (no .git directory)" % root,
              file=sys.stderr)
        return 2
    source = root / "hooks" / "pre-commit"
    dest_dir = git_dir / "hooks"
    dest_dir.mkdir(exist_ok=True)
    dest = dest_dir / "pre-commit"
    if dest.is_file() and not args.force:
        print("error: %s already exists; re-run with --force to overwrite"
              % dest, file=sys.stderr)
        return 2
    if source.is_file():
        shutil.copyfile(str(source), str(dest))
    else:
        dest.write_text(HOOK_SCRIPT, encoding="utf-8")
    dest.chmod(dest.stat().st_mode | stat.S_IXUSR | stat.S_IXGRP | stat.S_IXOTH)
    print("Installed pre-commit hook: %s" % dest)
    return 0


def git_tracked_env_files(root):
    try:
        result = subprocess.run(
            ["git", "-C", str(root), "ls-files"],
            capture_output=True, text=True, timeout=30,
        )
    except (OSError, subprocess.TimeoutExpired):
        return None
    if result.returncode != 0:
        return None
    tracked = []
    for line in result.stdout.splitlines():
        name = Path(line.strip()).name
        if name == ".env" or (name.startswith(".env.")
                              and name != ".env.example"):
            tracked.append(line.strip())
    return tracked


def cmd_doctor(args):
    root = Path(args.path).resolve()
    problems = 0

    def report(ok, label, hint=""):
        nonlocal problems
        print("%s %s%s" % ("OK  " if ok else "WARN", label,
                           (" — " + hint) if hint and not ok else ""))
        if not ok:
            problems += 1

    for name in (".gitignore", ".claudeignore", ".cursorignore"):
        report((root / name).is_file(), "%s exists" % name,
               "run: python agent_secret_guard.py init %s" % args.path)
    gitignore = root / ".gitignore"
    if gitignore.is_file():
        content = gitignore.read_text(encoding="utf-8", errors="ignore")
        report(".env" in content, ".gitignore covers .env",
               "add .env (keep !.env.example) to .gitignore")
    if not (root / ".git").exists():
        print("INFO not a git repository; skipped tracked-.env and hook checks")
    else:
        # Check the hook before invoking git: some sandboxed environments
        # quarantine .git/hooks when a git command runs.
        hook = root / ".git" / "hooks" / "pre-commit"
        report(hook.is_file() and os.access(str(hook), os.X_OK),
               "pre-commit hook installed and executable",
               "run: python agent_secret_guard.py install-hook %s" % args.path)
        tracked = git_tracked_env_files(root)
        if tracked is None:
            print("INFO could not run git ls-files; skipped tracked-.env check")
        else:
            report(not tracked, "no .env file tracked by git",
                   "tracked: %s — remove from git and rotate those secrets"
                   % ", ".join(tracked))
    print("Doctor: %s" % ("all checks passed" if problems == 0
                          else "%d issue(s) to fix" % problems))
    return 0 if problems == 0 else 1


def build_parser():
    parser = argparse.ArgumentParser(
        prog="agent-secret-guard",
        description="Redacted secret scanning for AI coding agents "
                    "(Claude Code / Cursor / Codex / OpenClaw).")
    parser.add_argument("--version", action="version",
                        version="agent-secret-guard " + __version__)
    sub = parser.add_subparsers(dest="command")

    p_scan = sub.add_parser("scan", help="scan for leaked secrets (redacted)")
    p_scan.add_argument("path", nargs="?", default=".")
    p_scan.add_argument("--json", action="store_true", help="JSON output")
    p_scan.add_argument("--staged", action="store_true",
                        help="only scan git-staged files")
    p_scan.set_defaults(func=cmd_scan)

    p_init = sub.add_parser("init", help="write ignore files and hook script")
    p_init.add_argument("path", nargs="?", default=".")
    p_init.set_defaults(func=cmd_init)

    p_hook = sub.add_parser("install-hook",
                            help="copy hooks/pre-commit into .git/hooks")
    p_hook.add_argument("path", nargs="?", default=".")
    p_hook.add_argument("--force", action="store_true",
                        help="overwrite an existing pre-commit hook")
    p_hook.set_defaults(func=cmd_install_hook)

    p_doc = sub.add_parser("doctor", help="check ignore files, tracked .env, hook")
    p_doc.add_argument("path", nargs="?", default=".")
    p_doc.set_defaults(func=cmd_doctor)
    return parser


def main(argv=None):
    parser = build_parser()
    args = parser.parse_args(argv)
    if not getattr(args, "func", None):
        parser.print_help()
        return 2
    return args.func(args)


if __name__ == "__main__":
    sys.exit(main())
