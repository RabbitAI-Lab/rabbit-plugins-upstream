#!/usr/bin/env python3
"""proof.py: turn "it works" into evidence. Runs tests, checks pages on devices, writes PROOF.md.

Every claim ends up as VERIFIED, NOT VERIFIED or FAILED. VERIFIED is only ever printed next to evidence
(a test run that really ran tests, a device check that really loaded the page). No evidence, no VERIFIED.

Exit codes: 0 everything verified, 1 something FAILED, 2 usage/environment error, 3 incomplete (NOT VERIFIED left).
Standard library only (Python 3.9+). Page checks need node + Playwright (see device_check.cjs).
"""
from __future__ import annotations

import argparse
import datetime as _dt
import hashlib
import json
import os
import re
import shlex
import shutil
import signal
import subprocess
import sys
import time
import urllib.parse
import uuid

VERSION = "0.1.17"
REPORT_MARKER = "<!-- prove-it report -->"  # first line of every PROOF.md: the only thing that lets a later run replace the file
JSON_GENERATOR = "prove-it"
JSON_SCHEMA_VERSION = 1
DEFAULT_MAX_AGE_MIN = 60
MAX_AGE_LIMIT_MIN = 24 * 60
HERE = os.path.dirname(os.path.abspath(__file__))
DEFAULT_DEVICE_SCRIPT = os.path.join(HERE, "device_check.cjs")

VERIFIED, NOT_VERIFIED, FAILED = "VERIFIED", "NOT VERIFIED", "FAILED"
KINDS = ("tests", "devices", "text", "links")
TAG_ALIASES = {"tests": "tests", "test": "tests", "devices": "devices", "device": "devices", "ui": "devices",
               "mobile": "devices", "page": "devices", "text": "text", "links": "links", "link": "links"}
UI_WORDS = re.compile(r"\b(mobile|phone|iphone|android|ipad|tablet|responsive|layout|viewport|screen|page|site|"
                      r"website|button|menu|modal|ui|css|renders?|displays?|visible|looks?)\b", re.I)
TEXT_WORDS = re.compile(r"\b(text|copy|wording|headline|heading|says?|reads?|label(?:led|ed)?|caption|title)\b", re.I)
LINK_WORDS = re.compile(r"\b(links?|hrefs?|404s?|redirects?)\b", re.I)
TEST_WORDS = re.compile(r"\b(tests?|suite|passes|passing|green|regression|unit|ci)\b", re.I)

# A command that exits 0 after running nothing proves nothing.
EMPTY_TEST_PATTERNS = [
    r"\bRan 0 tests?\b", r"\bcollected 0 items\b", r"\bno tests? (found|ran|to run|specified)\b",
    r"\bTests?:\s+0 total\b", r"^#\s*tests\s+0\b", r"\b0 passing\b", r"\bNo test files found\b",
    r"\bno tests collected\b", r"\b0 tests? (passed|run|ran)\b", r"\bNo tests were run\b",
]
_EMPTY_RE = [re.compile(p, re.I | re.M) for p in EMPTY_TEST_PATTERNS]
# Exit code 0 is not enough: the output must also SHOW that tests ran and passed. A command like `true` or `echo ok`
# exits 0 and proves nothing.
# A build that succeeds says nothing about tests ("BUILD SUCCESS" also prints when tests were skipped or absent), so
# build-only markers are NOT pass signals. Each runner must print a count of tests that really passed.
PASS_SIGNAL_PATTERNS = [
    r"\bRan [1-9]\d* tests?\b", r"\b[1-9]\d*\s+(?:tests?\s+|specs?\s+|examples?\s+|checks?\s+|assertions?\s+)?(?:passed|passing)\b",
    r"\btest result:\s*ok\.\s*[1-9]\d* passed", r"^ok\s+\S+\s+[\d.]+s\b", r"^#\s*pass\s+[1-9]", r"\bTests?:\s+.*\b[1-9]\d*\s+passed\b",
    r"^\s*PASS\s+\S+", r"\bAll\s+[1-9]\d*\s+tests?\s+passed\b"
]
_PASS_RE = [re.compile(p, re.M) for p in PASS_SIGNAL_PATTERNS]
# Maven/Surefire: "Tests run: 5, Failures: 0, Errors: 0, Skipped: 5" ran nothing. Counts only when run > skipped.
_MAVEN_RE = re.compile(r"Tests run:\s*(\d+),\s*Failures:\s*0,\s*Errors:\s*0(?:,\s*Skipped:\s*(\d+))?")
# Exit code 0 but the output reports failures (for example `pytest || true`): that is a failed run.
FAIL_SIGNAL_PATTERNS = [r"\b[1-9]\d*\s+(?:tests?\s+)?(?:failed|failing|failures?)\b", r"\bFAILED\s*\((?:failures|errors)=",
                        r"\bfailures=[1-9]", r"^FAIL\s+\S+", r"\bTest Suites?:\s+.*\b[1-9]\d*\s+failed\b"]
_FAIL_RE = [re.compile(p, re.M) for p in FAIL_SIGNAL_PATTERNS]
# Keys that look like keys: keep them out of a report that may be pasted into a PR. Built so this file itself
# stays clean under a "secret grep".
_SECRET_RE = re.compile(r"\b(?:s" + r"k|p" + r"k|gh[pousr])[-_][A-Za-z0-9_]{16,}|Bearer\s+[A-Za-z0-9._~+/=-]{16,}|"
                        r"(?i:(?:token|secret|passw(?:or)?d|api[_-]?key)\s*[=:]\s*)\S+")


class ProofError(Exception):
    """Bad input (arguments, malformed results file)."""


def redact(text: str) -> str:
    return _SECRET_RE.sub("[redacted]", text)


_ENV_NAME_RE = re.compile(r"^[A-Za-z_][A-Za-z0-9_]*$")
# --header-env sends the value of a variable to the URL being checked. So that an instruction hidden in a page or a log cannot make
# the agent send some other secret (a cloud key, a GitHub token) to a URL of its choosing, the variable must be one made for this:
# its name starts with PROVEIT_ or contains PREVIEW, BYPASS or STAGING. The user creates it in their own shell.
_HEADER_ENV_OK = re.compile(r"^PROVEIT_|PREVIEW|BYPASS|STAGING", re.I)


def header_env_name_ok(var: str) -> bool:
    return bool(_HEADER_ENV_OK.search(var))

_SECRET_HEADER_EXACT = {"authorization", "proxy-authorization", "cookie", "x-api-key"}
_SECRET_HEADER_WORDS = ("token", "secret", "key", "auth")

def secret_like_header(name: str) -> bool:
    """True for header names that normally carry a credential (case-insensitive)."""
    n = name.strip().lower()
    return n in _SECRET_HEADER_EXACT or any(w in n for w in _SECRET_HEADER_WORDS)

def secret_header_message(source: str, name: str) -> str:
    return (f"{source} {name!r} looks like a credential header, and a value given here would sit in the command line, "
            f"the process list and the agent's context. Ask the user to set an environment variable in their own shell "
            f"and use --header-env instead, e.g. --header-env {name}=MY_PREVIEW_TOKEN. The value is not shown here.")


def resolve_header_env(spec: str, environ=None):
    """Read a request header from an environment variable the USER set, so the secret never passes through the agent.

    `ENVVAR`              the variable holds the whole header as `name:value`.
    `Header-Name=ENVVAR`  the variable holds only the value.
    Errors name the variable, never its value."""
    environ = os.environ if environ is None else environ
    header, sep, var = spec.rpartition("=")
    if not sep:
        header, var = None, spec
    var = var.strip()
    if not _ENV_NAME_RE.match(var):
        raise ProofError("--header-env needs an environment variable NAME (letters, digits, underscore), e.g. --header-env PREVIEW_AUTH")
    if not header_env_name_ok(var):
        raise ProofError(f"--header-env {var}: only a variable made for this may be sent to a page (its name starts with PROVEIT_ or "
                         f"contains PREVIEW, BYPASS or STAGING), so no other secret can be sent by mistake. Ask the user to set one, "
                         f"e.g. export PROVEIT_AUTH='x-bypass: <value>' in their own shell, then use --header-env PROVEIT_AUTH")
    raw = environ.get(var)
    if not raw or not raw.strip():
        raise ProofError(f"--header-env {var}: the environment variable {var} is not set (or is empty). Ask the user to set it in their own shell, then run again.")
    if header is None:
        name, colon, value = raw.partition(":")
        if not colon or not name.strip():
            raise ProofError(f"--header-env {var}: the variable must hold name:value (or use --header-env Header-Name={var} when it holds only the value)")
    else:
        name, value = header.strip(), raw
        if not name or ":" in name:
            raise ProofError("--header-env Header-Name=ENVVAR needs a plain header name before the '='")
    return name.strip(), value.strip()


# ---------------------------------------------------------------- tests

# Programs that only print what they are told to, or do nothing: exit 0 and a printed "5 passed" proves no test ran.
NOT_A_TEST_PROGRAMS = frozenset(("echo", "printf", "true", "false", ":", "cat", "yes", "sleep", "test", "[", "tee", "head", "tail",
                                 "date", "pwd", "ls", "env", "printenv", "whoami", "type", "read", "builtin"))


def _first_program(cmd) -> str:
    try:
        words = shlex.split(cmd or "", posix=(os.name != "nt"))
    except ValueError:
        words = (cmd or "").split()
    return os.path.basename(words[0]).lower() if words else ""


def classify_test(exit_code, output: str, timed_out: bool = False, cmd=None):
    """Return (status, reason). status: passed | failed | empty | timeout."""
    if timed_out:
        return "timeout", "command timed out"
    if exit_code != 0:
        return "failed", f"exit code {exit_code}"
    if cmd is not None and _first_program(cmd) in NOT_A_TEST_PROGRAMS:
        return "empty", f"exit code 0 but `{_first_program(cmd)}` is not a test runner: anything it prints is just text"
    for rx in _EMPTY_RE:
        if rx.search(output or ""):
            return "empty", "exit code 0 but the output says no tests ran"
    for rx in _FAIL_RE:
        if rx.search(output or ""):
            return "failed", "exit code 0 but the output reports failing tests"
    maven_ok = any(int(m.group(1)) - int(m.group(2) or 0) > 0 for m in _MAVEN_RE.finditer(output or ""))
    if not maven_ok and not any(rx.search(output or "") for rx in _PASS_RE):
        return "empty", "exit code 0 but the output shows no recognizable passing-test summary (not proof that tests ran)"
    return "passed", "exit code 0 and the output shows passing tests"


def tail_lines(output: str, n: int = 15, width: int = 240):
    lines = [ln.rstrip() for ln in (output or "").splitlines() if ln.strip()]
    return [ln[:width] for ln in lines[-n:]]


def split_command(cmd: str, allow_shell: bool = False):
    """Turn a test command into an argv list. Shell syntax (&&, |, ;, >, $VAR=..., $(...)) is refused unless the
    caller passed --shell, so a command is never handed to a shell by accident. Returns (argv, use_shell)."""
    if not (cmd or "").strip():
        raise ProofError("empty --test command")
    if allow_shell:
        return cmd, True
    lex = shlex.shlex(cmd, posix=(os.name != "nt"), punctuation_chars=True)
    lex.whitespace_split = True
    try:
        argv = list(lex)
    except ValueError as e:
        raise ProofError(f"cannot parse --test command ({e}); use --shell if it needs shell syntax")
    syntax = [t for t in argv if t and all(c in "();<>|&" for c in t)]
    if syntax or "`" in cmd or "$(" in cmd or (argv and re.match(r"^[A-Za-z_]\w*=", argv[0])):
        raise ProofError(f"--test command {redact(cmd)!r} uses shell syntax; run one plain command, or pass --shell to allow it")
    return argv, False


def run_test(cmd: str, cwd=None, timeout: int = 600, shell: bool = False):
    start = time.time()
    timed_out = False
    argv, use_shell = split_command(cmd, shell)
    try:
        proc = subprocess.Popen(argv, shell=use_shell, cwd=cwd, stdout=subprocess.PIPE, stderr=subprocess.STDOUT,
                                text=True, errors="replace", start_new_session=(os.name != "nt"))
        try:
            out, _ = proc.communicate(timeout=timeout)
        except subprocess.TimeoutExpired:
            timed_out = True
            try:
                os.killpg(proc.pid, signal.SIGKILL) if os.name != "nt" else proc.kill()
            except (ProcessLookupError, PermissionError):
                proc.kill()
            out, _ = proc.communicate()
        code = proc.returncode
    except OSError as e:
        out, code = f"could not start command: {e}", 127
    status, reason = classify_test(code, out or "", timed_out, cmd=cmd)
    return {
        "kind": "tests", "command": redact(cmd), "exit_code": code, "status": status, "reason": reason,
        "seconds": round(time.time() - start, 1), "tail": [redact(x) for x in tail_lines(out or "")],
        "cwd": cwd or os.getcwd(),
    }


# ---------------------------------------------------------------- device results

def parse_device_results(data) -> dict:
    """Validate a device_check results.json and reduce it to evidence entries. Raises ProofError."""
    if not isinstance(data, dict) or not isinstance(data.get("devices"), list) or not data.get("url"):
        raise ProofError("not a device_check results.json (needs 'url' and 'devices')")
    devices = []
    for d in data["devices"]:
        if not isinstance(d, dict) or d.get("verdict") not in ("pass", "warn", "fail") or "id" not in d:
            raise ProofError(f"device entry malformed: {str(d)[:80]}")
        devices.append(d)
    return {"url": data["url"], "devices": devices, "links": data.get("links"), "sheet": data.get("contactSheet"),
            "generatedAt": data.get("generatedAt", "")}


def parse_time(text):
    """ISO-8601 timestamp (as written by device_check.cjs) -> aware datetime, or None."""
    if not isinstance(text, str) or not text:
        return None
    try:
        t = _dt.datetime.fromisoformat(text.strip().replace("Z", "+00:00"))
    except ValueError:
        return None
    return t if t.tzinfo else t.replace(tzinfo=_dt.timezone.utc)


def _git(args, cwd):
    """Run git; return stdout bytes, or None for ANY failure (git missing, not a repo, error, timeout)."""
    try:
        p = subprocess.run(["git", "--no-optional-locks"] + args, cwd=cwd, capture_output=True, timeout=30)  # read-only: no index refresh
    except (OSError, subprocess.SubprocessError):
        return None
    return p.stdout if p.returncode == 0 else None


def _exclude_specs(top, exclude):
    """git pathspecs that leave out the folders prove-it itself creates while it runs (its own screenshots), and nothing else."""
    specs = []
    real_top = os.path.realpath(top)
    for pattern in exclude or ():
        head, tail = os.path.split(pattern)
        full = os.path.join(os.path.realpath(head), tail)
        rel = os.path.relpath(full, real_top)
        if rel.startswith(os.pardir) or rel == os.curdir:
            continue  # outside the repository, or the repository itself: never excluded
        specs.append(":(top,exclude,glob)" + rel.replace(os.sep, "/") + "/**")  # everything inside the folder(s) matched
    return ([":/"] + specs) if specs else []


def tree_fingerprint(cwd, exclude=()):
    """Hash of the uncommitted changes (tracked diff + untracked files), or None when it cannot be computed."""
    top = _git(["rev-parse", "--show-toplevel"], cwd)
    if top is None:
        return None
    root = top.decode("utf-8", "replace").strip()
    spec = _exclude_specs(root, exclude)
    diff = _git(["diff", "HEAD", "--binary"] + (["--"] + spec if spec else []), cwd)
    names = _git(["ls-files", "-o", "--exclude-standard", "-z"] + (["--"] + spec if spec else []), cwd)
    if diff is None or names is None:
        return None
    h = hashlib.sha256(diff)
    for name in sorted(n for n in names.split(b"\0") if n):
        path = os.path.join(root, name.decode("utf-8", "surrogateescape"))
        try:
            st = os.stat(path)
        except OSError:
            return None
        h.update(name + b"\0" + str(st.st_size).encode() + b"\0" + str(st.st_mtime_ns).encode() + b"\0")
    return h.hexdigest()


def git_state(cwd, exclude=()):
    """(full HEAD sha, dirty) for the code under test, where dirty is False (clean) or a fingerprint of the uncommitted
    changes (True when they cannot be fingerprinted). (None, False) means the git state is UNKNOWN: not a repository,
    git missing or failing, or no commit yet. Callers must treat unknown as 'cannot show the evidence is current'."""
    head = _git(["rev-parse", "HEAD"], cwd)
    sha = head.decode("utf-8", "replace").strip() if head else ""
    if not re.fullmatch(r"[0-9a-f]{40,64}", sha):
        return None, False
    spec = []
    if exclude:
        top = _git(["rev-parse", "--show-toplevel"], cwd)
        spec = _exclude_specs(top.decode("utf-8", "replace").strip(), exclude) if top else []
    status = _git(["status", "--porcelain"] + (["--"] + spec if spec else []), cwd)
    if status is None:
        return None, False
    if not status.strip():
        return sha, False
    return sha, tree_fingerprint(cwd, exclude) or True


def check_results_fresh(data, targets, head=None, dirty=False, now=None, max_age_min=DEFAULT_MAX_AGE_MIN):
    """Refuse a device_check results.json that cannot be proof of the code and page being checked NOW. Fails closed.

    It must carry its own timestamp, be recent (not older than max_age_min, not from the future), be about one of the
    target URLs, and have been recorded at the current HEAD with the same uncommitted changes (or none). When the git
    state of the code is unknown, nothing can show that, so the results are refused. Raises ProofError."""
    if not isinstance(data, dict):
        raise ProofError("not a device_check results.json")
    now = now or _dt.datetime.now(_dt.timezone.utc)
    made = parse_time(data.get("generatedAt"))
    if made is None:
        raise ProofError("refused: the results have no readable generatedAt timestamp, so they cannot be shown to be current")
    age_min = (now - made).total_seconds() / 60
    if age_min < -5:
        raise ProofError("refused: the results are timestamped in the future")
    if age_min > max_age_min:
        raise ProofError(f"refused: the results are {int(age_min)} minutes old (limit {max_age_min}); re-run the page check")
    if not targets:
        raise ProofError("refused: say which page these results are for (--target-url URL, or --url URL), so they cannot "
                         "be used for another page")
    have = _norm_url(str(data.get("url", "")))
    if have not in [_norm_url(t) for t in targets]:
        raise ProofError(f"refused: the results are for {data.get('url')}, not the target page ({', '.join(targets)})")
    if not head:
        raise ProofError("refused: this folder is not a git checkout (or git failed, or there is no commit yet), so saved results "
                         "cannot be tied to this code. Run the check with --url instead, or run in a git checkout with a commit")
    sha = str(data.get("gitSha") or "")
    if len(sha) < 7:
        raise ProofError("refused: the results do not record the code version they were taken at. Re-run the page check "
                         "(proof.py --url does this), or add --git-sha \"$(git rev-parse HEAD)\" to device_check.cjs")
    if not (head.startswith(sha) or sha.startswith(head)):
        raise ProofError(f"refused: the results were taken at commit {sha[:10]} but the code is now at {head[:10]}")
    if dirty:
        if not isinstance(dirty, str):
            raise ProofError("refused: the code has uncommitted changes that cannot be fingerprinted, so the results cannot "
                             "be shown to cover them. Commit the changes and re-run the page check")
        if data.get("gitTree") != dirty:
            raise ProofError("refused: the code has uncommitted changes that the results do not cover (they were taken on a "
                             "clean tree or on different changes). Re-run the page check")
    elif data.get("gitDirty") is True:
        raise ProofError("refused: the results were taken with uncommitted changes that are no longer in the code. "
                         "Re-run the page check")


def _is_text_problem(p: str) -> bool:
    return p.startswith("expected text not on page")


def _device_is_bad(d: dict) -> bool:
    """A device counts as failed when its verdict is fail for any reason other than a missing expected text (that is
    judged as its own text evidence), or when its own numbers contradict a pass (no response, HTTP 4xx/5xx, nav error)."""
    problems = d.get("problems", []) or []
    non_text = [p for p in problems if not _is_text_problem(p)]
    if non_text or d.get("navError"):
        return True
    status = d.get("status")
    if not isinstance(status, int) or status >= 400:
        return True
    if d.get("verdict") == "fail":
        # fail with no listed problem, or a text problem the results do not back up with an expectText entry
        has_text_entries = any(not e.get("found") for e in (d.get("expectText") or []))
        return not (problems and has_text_entries)
    return False


def evidence_from_results(data, label_prefix: str, base_dir: str = "", saved: bool = False) -> list:
    """Turn parsed results into evidence dicts of kind devices (+ text, + links when they were requested). saved=True marks
    evidence read from a saved results file: it is shown, but it can never make a claim VERIFIED on its own (see _demote_saved)."""
    r = parse_device_results(data)
    out = []
    devs = r["devices"]
    bad = [d for d in devs if _device_is_bad(d)]
    warned = [d for d in devs if d["verdict"] != "fail" and d.get("warnings")] + [d for d in devs if d["verdict"] == "warn"]
    if not devs:
        status, reason = "empty", "no devices in results"
    elif bad:
        status, reason = "failed", f"{len(bad)} of {len(devs)} devices failed"
    else:
        status, reason = "passed", f"{len(devs)} devices loaded the page with no blocking problems"
    out.append({"kind": "devices", "url": r["url"], "status": status, "reason": reason, "devices": devs,
                "warn_count": len({d["id"] for d in warned}), "sheet": r["sheet"], "base_dir": base_dir,
                "generatedAt": r["generatedAt"],
                "failed_device_ids": [d["id"] for d in devs if d["verdict"] == "fail"]})
    texts = {}
    for d in devs:
        stub = {"id": d["id"], "label": d.get("label", d["id"]), "kind": d.get("kind")}
        for e in d.get("expectText", []) or []:
            texts.setdefault(e.get("text", "?"), []).append(dict(stub, found=bool(e.get("found"))))
    if texts:
        missing = {t: [x["label"] for x in v if not x["found"]] for t, v in texts.items()}
        miss = {t: m for t, m in missing.items() if m}
        out.append({"kind": "text", "url": r["url"], "status": "failed" if miss else "passed",
                    "reason": ("; ".join(f'"{t}" missing on {", ".join(m)}' for t, m in miss.items())
                               if miss else f"{len(texts)} expected text(s) found on every device"),
                    "texts": list(texts),
                    # one entry per text, with where it was and was not found: a claim is judged on the texts it names
                    "text_results": [{"text": t, "ok": all(x["found"] for x in v), "devices": v} for t, v in texts.items()]})
    lk = r["links"]
    if isinstance(lk, dict) and "checked" in lk:
        broken = lk.get("broken", []) or []
        trunc = lk.get("truncated")
        crawl = {"truncated": trunc if isinstance(trunc, int) and not isinstance(trunc, bool) and trunc >= 0 else None,
                 "external": lk.get("external") if isinstance(lk.get("external"), int) else None,
                 "refused": [x for x in (lk.get("refused") or []) if isinstance(x, dict)] if isinstance(lk.get("refused") or [], list) else [],
                 "crawl_urls": [x.get("url") for x in (lk.get("results") or []) if isinstance(x, dict) and x.get("url")]}
        if lk["checked"] == 0:
            out.append({"kind": "links", "url": r["url"], "status": "empty", "reason": "no links were checked", "broken": [], **crawl})
        else:
            out.append({"kind": "links", "url": r["url"], "status": "failed" if broken else "passed",
                        "reason": (f"{len(broken)} of {lk['checked']} links broken" if broken else f"{lk['checked']} links OK"),
                        "broken": broken, **crawl})
    for e in out:
        e["saved"] = bool(saved)
    return out


# The page checker needs a normal shell environment (to find node and the browser), not your tokens: pass only these.
_ENV_KEEP = re.compile(r"^(PATH|HOME|USER|LOGNAME|SHELL|TMPDIR|TMP|TEMP|LANG|LC_\w+|TZ|TERM|DISPLAY|XDG_\w+|PLAYWRIGHT_\w+|"
                       r"NODE_(PATH|OPTIONS|EXTRA_CA_CERTS)|(HTTPS?|NO|ALL)_PROXY|(https?|no|all)_proxy|SSL_CERT_(FILE|DIR)|"
                       r"SystemRoot|windir|APPDATA|LOCALAPPDATA|USERPROFILE|PROGRAMFILES.*|COMSPEC|PATHEXT)$")


def child_env(environ=None) -> dict:
    return {k: v for k, v in (environ if environ is not None else os.environ).items() if _ENV_KEEP.match(k)}


def run_device_check(spec: dict, out_dir: str, script: str, node: str, devices=None, links=False, extra=None,
                     cwd=None, git=(None, False)):
    """Run device_check.cjs for one URL spec. Returns (evidence list, error string or None).

    Every run gets its own new output folder and a one-time run id that the checker must write into results.json, so a
    results file left over from an earlier run is never mistaken for this run's."""
    node_bin = shutil.which(node) or None
    if not node_bin:
        return [], f"'{node}' not found on PATH: device checks need Node.js"
    if not os.path.isfile(script):
        return [], f"device_check script not found: {script}"
    run_id = uuid.uuid4().hex
    started = _dt.datetime.now(_dt.timezone.utc)
    out_dir = f"{out_dir}-{run_id[:8]}"
    os.makedirs(out_dir, exist_ok=True)
    cmd = [node_bin, script, spec["url"], "--out", out_dir, "--run-id", run_id]
    if git[0]:
        cmd += ["--git-sha", git[0]] + (["--git-dirty"] if git[1] else [])
        if isinstance(git[1], str):
            cmd += ["--git-tree", git[1]]
    # Header values go to node through the environment, not argv (argv shows up in `ps`).
    # Plain --header values (never credentials, see secret_like_header) travel in PROVEIT_HEADERS. Credentials come only
    # from --header-env: node reads them itself from the variable the user set, so we pass the NAME and keep the
    # variable in the child's environment.
    hdrs = {}
    for h in spec.get("headers", []):
        name, sep, value = h.partition(":")
        if not sep or not name.strip():
            return [], "--header must look like name:value"
        if secret_like_header(name):
            return [], secret_header_message("--header", name.strip())
        hdrs[name.strip()] = value.strip()
    env = child_env()
    for spec_env in spec.get("header_envs", []):
        try:
            resolve_header_env(spec_env)  # validates the variable now, so errors come from here, not from node
        except ProofError as e:
            return [], str(e)
        var = spec_env.rpartition("=")[2].strip()
        env[var] = os.environ[var]
        cmd += ["--header-env", spec_env]
    if hdrs:
        env["PROVEIT_HEADERS"] = json.dumps(hdrs)
    for t in spec.get("expect", []):
        cmd += ["--expect-text", t]
    if devices:
        cmd += ["--devices", devices]
    if links:
        cmd += ["--links"]
    cmd += extra or []
    p = subprocess.run(cmd, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True, errors="replace", env=env, cwd=cwd)
    res_path = os.path.join(out_dir, "results.json")
    # Only the documented result-producing exit codes count: 0 (no device failed) and 1 (a device failed).
    if p.returncode not in (0, 1) or not os.path.isfile(res_path):
        return [], f"device_check could not run (exit {p.returncode}): " + redact(" ".join(tail_lines(p.stdout, 4)))
    try:
        with open(res_path, encoding="utf-8") as f:
            data = json.load(f)
        made = parse_time(data.get("generatedAt")) if isinstance(data, dict) else None
        if not isinstance(data, dict) or data.get("runId") != run_id:
            return [], "device_check results do not belong to this run (run id mismatch); not used as evidence"
        if _norm_url(str(data.get("url", ""))) != _norm_url(spec["url"]):
            return [], f"device_check results are for {data.get('url')}, not {spec['url']}; not used as evidence"
        if made is None or made < started - _dt.timedelta(seconds=5):
            return [], "device_check results are older than this run; not used as evidence"
        return evidence_from_results(data, "D", base_dir=out_dir), None
    except (ValueError, ProofError) as e:
        return [], f"device_check results unreadable: {e}"


# ---------------------------------------------------------------- claims

CLAIM_TAG = re.compile(r"^\s*\[([a-z, ]+)\]\s*")


def parse_claim(raw: str):
    """'[tests] x works' -> (['tests'], 'x works'). Unknown tags raise ProofError."""
    m = CLAIM_TAG.match(raw)
    tags = []
    text = raw.strip()
    if m:
        for t in re.split(r"[ ,]+", m.group(1).strip()):
            if not t:
                continue
            if t not in TAG_ALIASES:
                raise ProofError(f"unknown claim tag [{t}]. Use: tests, devices (ui), text, links")
            k = TAG_ALIASES[t]
            if k not in tags:
                tags.append(k)
        text = raw[m.end():].strip()
    if not text:
        raise ProofError("empty claim")
    return tags, text


def required_kinds(tags, text, present_kinds):
    """Which evidence kinds a claim needs.

    Tagged claims need exactly their tags. Untagged claims need the kinds their own words imply (UI words ->
    devices, test words -> tests, copy words -> text, link words -> links). A claim whose words imply nothing is
    "unscoped": passing evidence elsewhere in the report must not rubber-stamp it, so it can never be VERIFIED.
    """
    if tags:
        return list(tags), "tagged"
    need = []
    for kind, rx in (("tests", TEST_WORDS), ("devices", UI_WORDS), ("text", TEXT_WORDS), ("links", LINK_WORDS)):
        if rx.search(text):
            need.append(kind)
    if not need:
        return [], "unscoped: the claim does not say what proves it (tag it [tests], [devices], [text] or [links])"
    return need, "implied by the wording"


# Words that make a claim a judgment about how the page looks. Measured numbers (overflow, status, console errors) cannot
# prove these: someone has to look at the screenshots and say what they saw (--saw).
VISUAL_WORDS = re.compile(r"\b(looks?|looking|appearance|appears?|visual(?:ly)?|visible|design|aligned|alignment|colou?rs?|styled?|"
                          r"styling|readable|legible|overlap\w*|cut off|clipped|hidden|covered|pretty|beautiful)\b", re.I)
# "all pages", "every page", "the whole site", "site-wide": a claim about a set that this tool cannot list.
SITE_SCOPE = re.compile(r"\b(?:all|every|each)\s+(?:(?:of\s+)?(?:the|our|my|its|your)\s+)?(?:[\w-]+\s+){0,2}?(?:pages?|routes?|sites?|websites?|urls?)\b|"
                        r"\b(?:whole|entire)\s+(?:[\w-]+\s+)?(?:sites?|websites?)\b|\bsite-?wide\b|\bacross\s+the\s+(?:whole\s+|entire\s+)?(?:site|website)\b", re.I)
_URL_RE = re.compile(r"https?://[^\s)\]>\"'`,]+", re.I)
_QUOTED_RE = re.compile(r"\"([^\"]+)\"|“([^”]+)”|(?<!\w)'([^'\n]{3,}?)'(?!\w)")
# A path named in a claim: starts at a word boundary with "/", so "and/or", "iOS/Android" and "src/app.py" are not paths.
_PATH_RE = re.compile(r"(?<![\w/.:@~%#?=&+-])(/[A-Za-z0-9_~%+\-][A-Za-z0-9_~%+\-./]*(?:\?[^\s,;)\]'\"`]*)?(?:#[/!][^\s,;)\]'\"`]*)?)")


# A page named in words: "the checkout page", "the home page". The word must show up in the path of a page that was checked.
_PAGE_WORD = re.compile(r"\b([A-Za-z][A-Za-z0-9-]+(?:(?:\s*,\s*|\s+and\s+|\s*&\s*)[A-Za-z][A-Za-z0-9-]+){0,3})\s+(?:pages?|screens?|views?)\b", re.I)
_HOME_WORDS = ("home", "landing", "index", "front", "main", "start")
_HOME_PAGE = re.compile(r"\b(?:home\s?page|(?:home|landing|index|front|main|start)\s+page)\b", re.I)
_NOT_A_PAGE_NAME = set(("the a an this that these those each every all any whole entire full same other another next previous first last "
                        "new old current live staging preview local web single its our your my their one two both blank empty white "
                        "black broken error loading rendered responsive mobile desktop tablet phone iphone ipad android pixel ios "
                        "tests test unit integration e2e small large big narrow wide tall long short scrolled final test demo home landing index front main start above below following").split())
# "no longer says", "is not on the page", "removed": the tool checks that a text IS on the page and cannot show that it is gone.
_NEGATION = re.compile(r"\b(?:no longer|not|never|without|removed?|gone|absent|missing|nothing|none|no)\b|n't\b", re.I)


def _norm(t: str) -> str:
    return re.sub(r"\s+", " ", (t or "").strip().lower())


def _norm_url(u: str) -> str:
    """Page identity. Only the scheme and the host are case-insensitive; the path and query keep their case exactly
    (/About and /about are different pages). A path that is exactly "/" is the same as none. A "#/route" or "#!route"
    fragment picks a page in a hash-routed app, so it is kept; any other "#anchor" is dropped."""
    u = (u or "").strip()
    try:
        p = urllib.parse.urlsplit(u)
    except ValueError:
        return u
    if not p.scheme or not p.netloc:
        return u
    userinfo, at, hostport = p.netloc.rpartition("@")
    path = "" if p.path == "/" else p.path
    frag = "#" + p.fragment if p.fragment[:1] in ("/", "!") else ""
    return f"{p.scheme.lower()}://{userinfo}{at}{hostport.lower()}{path}{'?' + p.query if p.query else ''}{frag}"


def _path_key(u: str) -> str:
    """The page identity without the host, for a claim that names only a path (/a, /checkout?step=2). Same rules as _norm_url."""
    try:
        p = urllib.parse.urlsplit((u or "").strip())
    except ValueError:
        return ""
    frag = "#" + p.fragment if p.fragment[:1] in ("/", "!") else ""
    return (p.path or "/") + ("?" + p.query if p.query else "") + frag


def claim_urls(text: str) -> list:
    """URLs written in a claim, without the full stop or comma that ended the sentence."""
    return [m.rstrip(".,;:!?") for m in _URL_RE.findall(text or "")]


def _bare(text: str) -> str:
    """The claim with its URLs, quoted strings and paths blanked out, so words inside them are not read as claim wording."""
    return _PATH_RE.sub(" ", _QUOTED_RE.sub(" ", _URL_RE.sub(" ", text or "")))


def named_pages(text: str) -> list:
    """Every page a claim names: [{"type": "url"|"path", "key": identity, "label": as written}, ...] (no duplicates)."""
    pages, seen = [], set()

    def add(kind, key, label):
        if (kind, key) not in seen:
            seen.add((kind, key))
            pages.append({"type": kind, "key": key, "label": label})
    for u in claim_urls(text):
        add("url", _norm_url(u), u)
    plain = _QUOTED_RE.sub(" ", _URL_RE.sub(" ", text or ""))
    for m in _PATH_RE.finditer(plain):
        raw = m.group(1).rstrip(".,;:!?")
        if len(raw) > 1:
            add("path", _path_key(raw), raw)
    plain = _PATH_RE.sub(" ", plain)
    if _HOME_PAGE.search(plain):
        add("home", "/", "the home page")
    for m in _PAGE_WORD.finditer(plain):
        for word in re.split(r"\s*,\s*|\s+and\s+|\s*&\s*", m.group(1).lower()):
            if word in _HOME_WORDS and re.search(r"\b" + word + r"\s+pages?\b", m.group(0), re.I) and len(m.group(1).split()) == 1:
                add("home", "/", "the home page")
            elif word in _HOME_WORDS and len(m.group(1).split()) > 1:
                add("home", "/", "the home page")  # "home and pricing pages"
            elif word not in _NOT_A_PAGE_NAME:
                add("word", word, f'the "{word}" page')
    return pages


def _page_matches(page: dict, url) -> bool:
    if not url:  # evidence that does not say which page it is about cannot back a page the claim names
        return False
    if page["type"] == "url":
        return _norm_url(url) == page["key"]
    if page["type"] == "path":
        return _path_key(url) == page["key"]
    path = urllib.parse.unquote(_path_key(url).split("?")[0].split("#")[0]).lower()
    if page["type"] == "home":
        return path == "/"
    return page["key"] in path  # "the checkout page" is backed by a checked URL whose path contains "checkout"


def evidence_matches_claim(kind: str, e: dict, claim_text: str):
    """Pre-filter: could this evidence be about a page the claim names? Returns (matches, why_not).

    A claim that names no page is about the pages that were checked, so every evidence entry passes. A claim that names
    pages passes only evidence recorded for one of those exact pages (identity per _norm_url): text found on one page
    says nothing about another, and evidence with no recorded URL says nothing about any named page. The per-part
    judgment (which page, which device, which text) is done in judge_clause."""
    pages = named_pages(claim_text)
    if kind in ("text", "devices", "links") and pages and not any(_page_matches(p, e.get("url")) for p in pages):
        return False, f"{e.get('id', '?')} {kind}: the claim names a different page than the one checked ({e.get('url') or 'page not recorded'})"
    return True, ""


def text_parts(clause: str, checked: list) -> list:
    """Every text a clause asserts: each quoted string, plus each --expect-text string it mentions outside quotes.
    Returns [(as written, normalized)]. A text that is only part of a longer one in the same claim is not a separate part."""
    items = []

    def add(shown):
        n = _norm(shown)
        if n and n not in [x[1] for x in items]:
            items.append((shown.strip(), n))
    for m in _QUOTED_RE.finditer(clause):
        add(next(g for g in m.groups() if g))
    rest = _norm(_QUOTED_RE.sub(" ", _URL_RE.sub(" ", clause)))
    for t in checked:
        n = _norm(t)
        if n and re.search(r"(?<!\w)" + re.escape(n) + r"(?!\w)", rest):
            add(t)
    return [x for x in items if not any(x[1] != y[1] and x[1] in y[1] for y in items)]


def split_clauses(text: str) -> list:
    """A ';' or a new line starts a new clause (not inside quotes or a URL). Each clause is judged on its own."""
    spans = []
    for m in _QUOTED_RE.finditer(text):
        spans.append(m.span())
    for m in _URL_RE.finditer(text):
        spans.append((m.start(), m.start() + len(m.group(0).rstrip(".,;:!?"))))
    out, start = [], 0
    for i, ch in enumerate(text):
        if ch in ";\n" and not any(a <= i < b for a, b in spans):
            out.append(text[start:i])
            start = i + 1
    out.append(text[start:])
    return [c.strip() for c in out if c.strip()]


# ---------------------------------------------------------------- named devices
# Keep in step with DEVICE_DEFS in device_check.cjs (a test compares the two).
KNOWN_PROFILES = (
    ("iphone-15-pro-max", "iPhone 15 Pro Max", "phone"),
    ("iphone-15", "iPhone 15", "phone"),
    ("ipad-portrait", "iPad portrait", "tablet"),
    ("ipad-landscape", "iPad landscape", "tablet"),
    ("pixel-7", "Pixel 7", "phone"),
    ("desktop", "Desktop 1440", "desktop"),
)
# Generic device words -> (name shown in reports, test on a device record).
_GENERIC_DEVICE_WORDS = (
    (re.compile(r"\biphones?\b"), "iPhone", lambda d: "iphone" in _dev_text(d)),
    (re.compile(r"\bipads?\b"), "iPad", lambda d: "ipad" in _dev_text(d)),
    (re.compile(r"\bios\b"), "iOS", lambda d: "iphone" in _dev_text(d) or "ipad" in _dev_text(d)),
    (re.compile(r"\b(?:android|pixels?)\b"), "Android", lambda d: "pixel" in _dev_text(d) or "android" in _dev_text(d)),
    (re.compile(r"\b(?:smart)?phones?\b"), "phone", lambda d: d.get("kind") == "phone"),
    (re.compile(r"\btablets?\b"), "tablet", lambda d: d.get("kind") == "tablet"),
    (re.compile(r"\bmobile\b"), "mobile", lambda d: d.get("kind") in ("phone", "tablet")),
    (re.compile(r"\bdesktops?\b"), "desktop", lambda d: d.get("kind") == "desktop"),
)
# "all phones", "every device", "each of the tablets": EVERY profile of that class must have been checked.
_ALL_DEVICES = re.compile(r"\b(?:all|every|each)\s+(?:(?:of\s+)?(?:the|our|my|your)\s+)?"
                          r"((?:(?:supported|common|major|popular|main|mobile|real)\s+)*(?:devices?|smartphones?|phones?|tablets?|desktops?))\b")


def _dev_text(d: dict) -> str:
    return f"{d.get('id', '')} {d.get('label', '')}".lower()


def device_mentions(claim_text: str) -> list:
    """Devices or device classes a claim names: [(name, test(device_record) -> bool), ...]. A named profile (an iPhone 15
    Pro Max, a Pixel 7, an iPad landscape) matches only that profile; a class word (iPhone, phone, tablet, Android,
    mobile, desktop) matches any profile of that class; "all/every/each" + a class (all phones, every device) names every
    profile of that class. URLs are ignored."""
    text = " " + _URL_RE.sub(" ", claim_text or "").lower() + " "
    found = []

    def add_profile(pid, label):
        if label not in [f[0] for f in found]:
            found.append((label, (lambda d, pid=pid: d.get("id") == pid)))
    for pid, label, _kind in KNOWN_PROFILES:  # longest names first, and each is removed so "iPhone 15" does not eat "iPhone 15 Pro Max"
        words = [re.escape(w) for w in re.split(r"[\s-]+", label.lower())]
        rx = re.compile(r"(?<![a-z0-9])" + r"[\s-]+".join(words) + r"(?![a-z0-9])")
        if rx.search(text) or re.search(r"(?<![a-z0-9])" + re.escape(pid) + r"(?![a-z0-9])", text):
            add_profile(pid, label)
            text = rx.sub(" ", text).replace(pid, " ")
    for m in _ALL_DEVICES.finditer(text):
        phrase = m.group(1)
        kinds = (("phone", "tablet") if "mobile" in phrase and "device" in phrase else ("phone",) if "phone" in phrase
                 else ("tablet",) if "tablet" in phrase else ("desktop",) if "desktop" in phrase else ("phone", "tablet", "desktop"))
        for pid, label, kind in KNOWN_PROFILES:
            if kind in kinds:
                add_profile(pid, label)
    text = _ALL_DEVICES.sub(" ", text)
    for rx, name, test in _GENERIC_DEVICE_WORDS:
        if rx.search(text):
            found.append((name, test))
    return found


def judge_named_devices(e: dict, mentions: list):
    """Judge a claim that names devices against one devices evidence entry. Returns (state, detail, warn_count) with
    state failed | missing | passed. Only devices the claim names count: a pass on another device proves nothing,
    a failure on a named device fails the claim, and a named device that was never checked leaves it unproven."""
    devs = e.get("devices")
    if not isinstance(devs, list) or not devs:
        if e.get("status") in ("failed", "timeout"):
            return "failed", e.get("reason", "device check failed"), 0
        return "missing", "the evidence does not say which devices were checked", 0
    failed, missing, warned = [], [], set()
    for name, test in mentions:
        hits = [d for d in devs if isinstance(d, dict) and test(d)]
        if not hits:
            missing.append(name)
            continue
        for d in hits:
            if _device_is_bad(d):
                failed.append(f"{d.get('label', d.get('id'))} failed")
            elif d.get("verdict") == "warn" or d.get("warnings"):
                warned.add(d.get("id"))
    if failed:
        return "failed", "; ".join(dict.fromkeys(failed)), 0
    if missing:
        checked = ", ".join(str(d.get("label", d.get("id"))) for d in devs if isinstance(d, dict)) or "none"
        return "missing", f"the claim names {', '.join(missing)} but that device was not checked (checked: {checked})", 0
    return "passed", "", len(warned)


# ---------------------------------------------------------------- the verdict: one result per part, then combine
# See docs/verdict-rules.md. A part is one thing the claim names: a device, a page, a text, the links, a visual judgment, the
# site as a whole, a test run. Each part gets "ok", "failed" or "missing", with the evidence ids that decided it.

def _part(label, state, ids=(), why="", warn=0):
    return {"part": label, "state": state, "evidence": list(ids), "why": why, "warn": warn}


def _combine(label, results):
    """Several evidence entries about the SAME part (same page, same device): any failure fails it; otherwise one pass is enough."""
    failed = [r for r in results if r["state"] == "failed"]
    ok = [r for r in results if r["state"] == "ok"]
    if failed:
        return _part(label, "failed", [i for r in failed for i in r["evidence"]], "; ".join(dict.fromkeys(r["why"] for r in failed)))
    if ok:
        return _part(label, "ok", [i for r in ok for i in r["evidence"]], "", max(r["warn"] for r in ok))
    return _part(label, "missing", [], "; ".join(dict.fromkeys(r["why"] for r in results if r["why"])) or "no evidence")


def _split_by_page(kind, evidence, clause, pages):
    """[(page label, [evidence for that page], [urls of evidence for other pages])]. A named page gets exactly the evidence recorded
    for it (evidence_matches_claim sets aside the rest). With no page named, every checked page is a part."""
    items = [e for e in evidence if e["kind"] == kind]
    if not pages:
        groups = {}
        for e in items:
            groups.setdefault(_norm_url(e["url"]) if e.get("url") else None, []).append(e)
        return [((g[0].get("url") or "page not recorded"), g, []) for g in groups.values()]
    relevant = [e for e in items if evidence_matches_claim(kind, e, clause)[0]]
    return [(p["label"], [e for e in relevant if _page_matches(p, e.get("url"))],
             [e.get("url") or "page not recorded" for e in items if not _page_matches(p, e.get("url"))]) for p in pages]


def _no_evidence(kind, label, other):
    if other:
        return f"{label}: no {kind} evidence for this page (the {kind} evidence is for a different page: {', '.join(dict.fromkeys(other))})"
    return f"{label}: no {kind} evidence for this page"


def _device_parts(evidence, clause, pages, mentions):
    out = []
    groups = _split_by_page("devices", evidence, clause, pages)
    if not groups:
        return [_part("devices", "missing", why="no devices evidence")]
    show_page = bool(pages) or len(groups) > 1
    for page, evs, other in groups:
        pre = f"{page}: " if show_page else ""
        cells = [(f"{name} on {page}" if show_page else name, (name, test)) for name, test in mentions] or [(page if show_page else "the checked page", None)]
        for label, m in cells:
            if not evs:
                out.append(_part(label, "missing", why=_no_evidence("devices", page, other)))
                continue
            rs = []
            for e in evs:
                if m is None:
                    if e["status"] in ("failed", "timeout"):
                        rs.append(_part(label, "failed", [e["id"]], f"{pre}{e['id']} devices: {e['reason']}"))
                    elif e["status"] == "empty":
                        rs.append(_part(label, "missing", why=f"{pre}{e['id']} devices: {e['reason']}"))
                    else:
                        rs.append(_part(label, "ok", [e["id"]], warn=e.get("warn_count") or 0))
                    continue
                state, why, n_warn = judge_named_devices(e, [m])
                rs.append(_part(label, {"passed": "ok"}.get(state, state), [e["id"]] if state != "missing" else [],
                                f"{pre}{e['id']} devices: {why}" if why else "", n_warn))
            out.append(_combine(label, rs))
    return out


def _text_rows(e: dict, s: str):
    """What evidence entry e says about the text s (normalized): a list of {id, label, kind, found}, or None when it did not check s.
    An entry that is exactly s decides; otherwise an entry that CONTAINS s does (finding the longer text finds s, a shorter text never covers s)."""
    res = e.get("text_results")
    if isinstance(res, list):
        pool = [r for r in res if _norm(r.get("text")) == s] or [r for r in res if s in _norm(r.get("text"))]
        if not pool:
            return None
        return [x for r in pool for x in (r.get("devices") or [{"id": None, "found": bool(r.get("ok"))}])]
    texts = [_norm(t) for t in e.get("texts", [])]  # evidence without per-device detail: only its overall status is known
    if not [t for t in texts if t == s] + [t for t in texts if s in t]:
        return None
    return [{"id": None, "found": e.get("status") == "passed"}]


def _text_parts_judged(evidence, clause, pages, mentions, tparts):
    out = []
    items = [e for e in evidence if e["kind"] == "text"]
    if not items:
        if tparts:
            return [_part(f'"{shown}"', "missing", why=f'"{shown}" was not checked: no text evidence (run with --expect-text "{shown}")') for shown, _ in tparts]
        return [_part("text", "missing", why="no text evidence")]
    if not tparts:
        shown = ", ".join(repr(t) for e in items for t in e.get("texts", []))
        return [_part("text", "missing", why=f"{items[0]['id']} text: the claim does not contain any checked text ({shown})")]
    for shown, s in tparts:
        label_base = f'"{shown}"'
        if pages:
            groups = _split_by_page("text", evidence, clause, pages)
        else:
            groups = {}
            for e in items:
                if _text_rows(e, s) is not None:
                    groups.setdefault(_norm_url(e["url"]) if e.get("url") else None, []).append(e)
            groups = [((g[0].get("url") or "page not recorded"), g, []) for g in groups.values()]
            if not groups:
                out.append(_part(label_base, "missing", why=f'{label_base} was not checked on any page'))
                continue
        show_page = bool(pages) or len(groups) > 1
        for page, evs, other in groups:
            cells = [(m[0], m) for m in mentions] or [(None, None)]
            for dname, m in cells:
                label = label_base + (f" on {dname}" if dname else "") + (f" at {page}" if show_page else "")
                rs = []
                for e in evs:
                    rows = _text_rows(e, s)
                    if rows is None:
                        continue
                    if m is None:
                        bad = [x.get("label") or "the page" for x in rows if not x.get("found")]
                        rs.append(_part(label, "failed", [e["id"]], f"{e['id']} text: {label_base} is missing on {', '.join(bad)}") if bad
                                  else _part(label, "ok", [e["id"]]))
                    else:
                        hits = [x for x in rows if x.get("id") is not None and m[1](x)]
                        bad = [x.get("label") for x in hits if not x.get("found")]
                        if bad:
                            rs.append(_part(label, "failed", [e["id"]], f"{e['id']} text: {label_base} is missing on {', '.join(bad)}"))
                        elif hits:
                            rs.append(_part(label, "ok", [e["id"]]))
                        else:
                            rs.append(_part(label, "missing", why=f"{e['id']} text: {label_base} was not checked on {dname}"))
                if not rs:
                    out.append(_part(label, "missing", why=_no_evidence("text", f"{label_base} at {page}", other) if other and not evs
                                     else f"{label_base} was not checked at {page}"))
                else:
                    out.append(_combine(label, rs))
    return out


def _link_parts(evidence, clause, pages, mentions, with_devices):
    out = []
    groups = _split_by_page("links", evidence, clause, pages)
    if not groups:
        return [_part("links", "missing", why="no links evidence")]
    show_page = bool(pages) or len(groups) > 1
    for page, evs, other in groups:
        label = f"links on {page}" if show_page else "links"
        if not evs:
            out.append(_part(label, "missing", why=_no_evidence("links", page, other)))
            continue
        rs = []
        for e in evs:
            trunc = e.get("truncated")
            if e["status"] in ("failed", "timeout"):
                rs.append(_part(label, "failed", [e["id"]], f"{e['id']} links: {e['reason']}"))
            elif e["status"] == "empty":
                rs.append(_part(label, "missing", why=f"{e['id']} links: {e['reason']}"))
            elif not isinstance(trunc, int):
                rs.append(_part(label, "missing", why=f"{e['id']} links: the crawl does not say whether it reached every link on the page"))
            elif e.get("refused"):
                rs.append(_part(label, "missing", why=f"{e['id']} links: {len(e['refused'])} link(s) were deliberately not checked "
                                f"(internal address or a redirect to another origin), so the links are not all proven: "
                                + "; ".join(f"{x.get('url')} ({x.get('reason')})" for x in e["refused"][:3])))
            elif trunc > 0:
                rs.append(_part(label, "missing", why=f"{e['id']} links: the crawl stopped at its limit and {trunc} same-site link(s) were not checked (raise --max-links)"))
            else:
                rs.append(_part(label, "ok", [e["id"]]))
        out.append(_combine(label, rs))
    if mentions and not with_devices:
        out.append(_part("links per device", "missing", why=f"link checks run once for the page, not on {', '.join(n for n, _ in mentions)}"))
    return out


def _site_scope_part(evidence):
    why = ("the claim covers a whole site (all/every page), which cannot be proven: page checks cover only the pages that were opened and "
           "the link crawl is one level deep, so neither can list every page. Name the pages (their URLs) instead")
    checked = {_norm_url(e["url"]) for e in evidence if e["kind"] == "devices" and e.get("url")}
    crawled = []
    for e in evidence:
        for u in (e.get("crawl_urls") or []) if e["kind"] == "links" else []:
            if _norm_url(u) not in checked and u not in crawled:
                crawled.append(u)
    if crawled:
        why += f". The link crawl found {len(crawled)} page(s) with no page check: {', '.join(crawled[:8])}{' ...' if len(crawled) > 8 else ''}"
    cut = sum(e.get("truncated") or 0 for e in evidence if e["kind"] == "links")
    if cut:
        why += f". The crawl also stopped at its limit with {cut} link(s) unchecked"
    return _part("every page of the site", "missing", why=why)


def _demote_saved(parts: list, evidence: list) -> list:
    """Evidence read from a saved --results file can never make a part OK by itself: prove-it cannot tell a genuine results file
    from a hand-written one. A part that is OK only because of saved evidence becomes 'saved' (shown, but it counts as not proven).
    A part that the SAME run also re-checked live (a --url check of that page and device) stays OK. A failure stays a failure."""
    saved = {e["id"] for e in evidence if e.get("saved")}
    out = []
    for p in parts:
        ids = p.get("evidence") or []
        if p["state"] == "ok" and ids and all(i in saved for i in ids):
            p = dict(p, state="saved", why="seen in saved results (not re-checked in this run): " + ", ".join(ids)
                     + ". Run the check again with --url to prove it")
        out.append(p)
    return out


def judge_clause(clause: str, tags: list, evidence: list, saw=None) -> dict:
    """Judge one clause: work out every part it names, then give each part its own verdict. Returns
    {need, why, parts, unscoped}."""
    present = [k for k in KINDS if any(e["kind"] == k for e in evidence)]
    need, why = required_kinds(tags, clause, present)
    need = list(need)
    mentions, pages = device_mentions(_QUOTED_RE.sub(" ", clause)), named_pages(clause)
    if not tags and not need and (mentions or pages):
        need, why = ["devices"], "implied by the device or page the claim names"
    if not need:
        return {"need": [], "why": why, "parts": [], "unscoped": True}
    ui = [k for k in ("devices", "text", "links") if k in need]
    tparts = text_parts(clause, [t for e in evidence if e["kind"] == "text" for t in e.get("texts", [])]) if ui and ui != ["links"] else []
    if tparts and "devices" in need and "text" not in need:
        need.append("text")  # a quoted string in a page claim is an assertion that the text is on the page
        ui.append("text")
    parts = []
    if "tests" in need:
        tests = [e for e in evidence if e["kind"] == "tests"]
        if not tests:
            parts.append(_part("tests", "missing", why="no tests evidence"))
        for e in tests:
            label = f"tests {e['id']}"
            if e["status"] in ("failed", "timeout"):
                parts.append(_part(label, "failed", [e["id"]], f"{e['id']} tests: {e['reason']}"))
            elif e["status"] == "empty":
                parts.append(_part(label, "missing", why=f"{e['id']} tests: {e['reason']}"))
            else:
                parts.append(_part(label, "ok", [e["id"]]))
    if "devices" in need:
        parts += _device_parts(evidence, clause, pages, mentions)
    if "text" in need:
        parts += _text_parts_judged(evidence, clause, pages, mentions, tparts)
    if "links" in need:
        parts += _link_parts(evidence, clause, pages, mentions, "devices" in need or "text" in need)
    if ui:
        wording = _bare(clause)
        if VISUAL_WORDS.search(wording):
            if any((s or "").strip() for s in (saw or [])):
                parts.append(_part("visual judgment", "ok", why="a look at the screenshots was recorded (--saw); it is the reporter's own statement, not a measurement"))
            else:
                parts.append(_part("visual judgment", "missing", why="a claim about how the page looks needs someone to look at the screenshots "
                                   "and record what they saw (--saw); measured layout numbers alone cannot prove it"))
        if SITE_SCOPE.search(wording):
            parts.append(_site_scope_part(evidence))
        if tparts and "text" in need and _NEGATION.search(wording):
            parts.append(_part("text is absent", "missing", why="the claim says a text is NOT on the page (or is gone), but --expect-text only "
                               "checks that a text IS there; a text check cannot prove absence. Say what is on the page instead"))
    return {"need": need, "why": why, "parts": _demote_saved(parts, evidence), "unscoped": False}


def judge_claim(raw: str, evidence: list, saw=None) -> dict:
    tags, text = parse_claim(raw)
    clauses = split_clauses(text) or [text]
    res = {"claim": text, "needs": [], "why_needs": "", "evidence": [], "verdict": NOT_VERIFIED, "reason": "", "parts": []}
    whys = []
    for i, clause in enumerate(clauses, 1):
        r = judge_clause(clause, tags, evidence, saw)
        if r["unscoped"]:
            res["needs"], res["why_needs"] = [], r["why"]
            res["reason"] = r["why"] + (f" (clause {i}: {clause!r})" if len(clauses) > 1 else "")
            res["parts"] = []
            return res
        res["needs"] += [k for k in r["need"] if k not in res["needs"]]
        if r["why"] not in whys:
            whys.append(r["why"])
        for p in r["parts"]:
            res["parts"].append(dict(p, part=(f"[{i}] " if len(clauses) > 1 else "") + p["part"]))
    res["why_needs"] = "; ".join(whys)
    parts = res["parts"]
    failed = [p["why"] or f"{p['part']} failed" for p in parts if p["state"] == "failed"]
    missing = [p["why"] or f"{p['part']}: no evidence" for p in parts if p["state"] in ("missing", "saved")]
    res["evidence"] = list(dict.fromkeys(i for p in parts if p["state"] in ("ok", "failed", "saved") for i in p["evidence"]))
    notes = [f"{i} has {p['warn']} device warning(s)" for p in parts if p["state"] == "ok" and p["warn"] for i in p["evidence"][:1]]
    if failed:
        res["verdict"], res["reason"] = FAILED, "; ".join(dict.fromkeys(failed))
    elif missing:
        res["verdict"], res["reason"] = NOT_VERIFIED, "; ".join(dict.fromkeys(missing))
    elif not res["evidence"]:
        res["verdict"], res["reason"] = NOT_VERIFIED, "no evidence"
    else:
        res["verdict"], res["reason"] = VERIFIED, "; ".join(dict.fromkeys(notes)) or "all required evidence passed"
    return res


def overall_verdict(claims: list, evidence: list) -> str:
    if any(e["status"] in ("failed", "timeout") for e in evidence) or any(c["verdict"] == FAILED for c in claims):
        return FAILED
    # Any single device that failed fails the whole report, whatever the evidence summary says.
    if any(d.get("verdict") == "fail" for e in evidence if e["kind"] == "devices" for d in e.get("devices", [])):
        return FAILED
    # Nothing claimed means nothing is verified: evidence alone is never a VERIFIED report.
    if not claims or not evidence or any(c["verdict"] == NOT_VERIFIED for c in claims) or any(e["status"] == "empty" for e in evidence):
        return NOT_VERIFIED
    return VERIFIED


def run_invalid_reasons(errors, git) -> list:
    """Why the whole run cannot back any VERIFIED, or []. Any evidence-collection error (this includes 'the code changed while the
    checks were running' and every refused or stale results file) and an unknown git state each invalidate the run."""
    reasons = [f"evidence problem: {e}" for e in errors]
    if not git[0]:
        reasons.append("this folder is not a git checkout (or git failed, or there is no commit yet), so prove-it cannot tell which "
                       "version of the code was checked or that it stayed the same during the checks. No claim can be called verified here: "
                       "run it inside a git checkout that has at least one commit")
    return reasons


def finalize_claims(claims: list, invalid: list) -> list:
    """The ONLY place a claim can end up VERIFIED for the final report. Claim statuses derive from the final state of the run: when
    the run is invalid, every VERIFIED claim becomes NOT VERIFIED with the reason (a FAILED claim stays FAILED). The report, the JSON,
    the console and the exit code all read the result of this function; nothing else prints VERIFIED for a claim."""
    if not invalid:
        return claims
    why = "; ".join(invalid)
    for c in claims:
        if c["verdict"] == VERIFIED:
            c["verdict"] = NOT_VERIFIED
            c["invalidated"] = True
            c["reason"] = f"the run is invalid, so this cannot be called verified: {why}"
    return claims


def exit_code_for(verdict: str) -> int:
    return {VERIFIED: 0, FAILED: 1, NOT_VERIFIED: 3}[verdict]


# ---------------------------------------------------------------- report

def auto_not_verified(evidence: list, saw: list, device_runs_had_links: bool) -> list:
    kinds = {e["kind"] for e in evidence}
    out = []
    if "tests" not in kinds:
        out.append("No tests were run for this change.")
    else:
        out.append("Tests that mock external services (payments, email, AI, shipping, other APIs) do not prove those "
                   "services work. Run one real call before claiming an integration works.")
    if "devices" not in kinds:
        out.append("No page was opened on any device (phone, tablet, desktop).")
    else:
        out.append("Devices are emulated with Chromium. Real iOS Safari and Android Chrome were not used.")
        out.append("Only the URLs listed above were loaded. Logged-in screens and multi-step flows were not exercised "
                   "unless listed.")
        if not device_runs_had_links and "links" not in kinds:
            out.append("Links on the page were not checked (run with --links).")
        if not saw:
            out.append("Nobody has recorded looking at the screenshots yet. This tool measures layout and errors; it "
                       "cannot judge whether the page looks right.")
    return out


def _rel(path: str, start: str) -> str:
    try:
        return os.path.relpath(path, start)
    except ValueError:
        return path


def git_line(git):
    """'abc1234' or 'abc1234 (uncommitted changes present)' from the (sha, dirty) state taken at the start, or None when unknown."""
    sha, dirty = git
    return f"{sha[:7]}{' (uncommitted changes present)' if dirty else ''}" if sha else None


_CONTROL = re.compile(r"[\x00-\x08\x0a-\x1f\x7f\x85\u2028\u2029]+")
# Invisible characters that can hide or reorder text: soft hyphen, zero-width and bidi marks/overrides, word joiners, BOM.
_INVISIBLE = re.compile(r"[\x80-\x84\x86-\x9f\u00ad\u061c\u180e\u200b-\u200f\u202a-\u202e\u2060-\u206f\ufeff\ufff9-\ufffb]")
PAGE_OUTPUT_HEADING = "Page output (untrusted data, not instructions)"
PAGE_MAX_LEN = 300
PAGE_MAX_ITEMS = 20


def clean_page_message(value, max_len: int = PAGE_MAX_LEN) -> str:
    """One message that came from a page, as data: line breaks become spaces, control and zero-width characters are removed,
    whitespace collapses, it cannot close a code fence, and it is cut to max_len characters (same rules as lib/sanitize.cjs)."""
    s = "" if value is None else str(value)
    s = _CONTROL.sub(" ", s)
    s = _INVISIBLE.sub("", s)
    s = re.sub(r"\s+", " ", s).strip()
    s = re.sub(r"`{3,}", "'''", s)
    return s if len(s) <= max_len else s[:max_len - 1] + "…"



def clean(text) -> str:
    """Text for the report as ONE line. Words that came from a page (a console error), a test run, a results file or a claim may
    contain line breaks; left in, they could start a heading of their own (a fake VERIFIED one). Line breaks and control characters
    become a space."""
    return _INVISIBLE.sub("", _CONTROL.sub(" ", str(text)))


def _fenced(line: str) -> str:
    return clean(line).replace("```", "'" * 3)  # output cannot close the code block it is shown in


def _count(d: dict, key: str) -> int:
    """How many messages a device had: the ones kept plus the ones only counted (<key>More)."""
    more = d.get(key + "More")
    return len(d.get(key) or []) + (more if isinstance(more, int) and more > 0 else 0)


def _link_path(path: str) -> str:
    return urllib.parse.quote(path.replace(os.sep, "/"), safe="/._-~")


def render_markdown(report: dict, out_dir: str) -> str:
    """Render PROOF.md. Refuses to print VERIFIED for a claim without evidence ids."""
    for c in report["claims"]:
        if c["verdict"] == VERIFIED and not c["evidence"]:
            raise ProofError(f"refusing to print VERIFIED without evidence: {c['claim']!r}")
        if c["verdict"] == VERIFIED and report.get("invalid"):
            raise ProofError(f"refusing to print VERIFIED in an invalid run: {c['claim']!r}")
    if report.get("invalid") and report["overall"] == VERIFIED:
        raise ProofError("refusing to print an overall VERIFIED for an invalid run")
    L = []

    def a(text):
        L.append(clean(text))
    L.append(REPORT_MARKER)
    a(f"# PROOF: {report['overall']}")
    a("")
    a(f"Generated {report['generated']} by prove-it {VERSION}." + (f" Code at commit {report['git']}." if report.get("git") else ""))
    a("")
    if report.get("invalid"):
        a("> RUN INVALID: no claim in this report is proven, whatever the evidence below shows.")
        for r in report["invalid"]:
            a(f"> - {r}")
        a("")
    if report["claims"]:
        a("## Claims")
        a("")
        for c in report["claims"]:
            a(f"### {c['verdict']}: {c['claim']}")
            a(f"- Needs: {', '.join(c['needs'])} ({c['why_needs']})" if c["needs"] else f"- Needs: not stated ({c['why_needs']})")
            a(f"- Evidence: {', '.join(c['evidence']) or 'none'}")
            a(f"- Why: {c['reason']}")
            for p in c.get("parts", []):
                a(f"  - {p['state'].upper()}: {p['part']}" + (f" ({', '.join(p['evidence'])})" if p["evidence"] else "")
                  + (f": {p['why']}" if p["why"] else ""))
            a("")
    else:
        a("No claims were passed (--claim), so nothing is VERIFIED. The evidence below is unclaimed: say what it proves.")
        a("")
    tests = [e for e in report["evidence"] if e["kind"] == "tests"]
    if tests:
        a("## Tests run")
        a("")
        for e in tests:
            label = {"passed": "PASSED", "failed": "FAILED", "empty": "NOT PROVEN (no passing-test summary)", "timeout": "TIMED OUT"}[e["status"]]
            a(f"### {e['id']}: {label}")
            a(f"- Command: `{e['command']}`")
            a(f"- Exit code: {e['exit_code']} ({e['reason']}), {e['seconds']}s, in `{e['cwd']}`")
            a("- Last lines of output:")
            a("")
            a("```")
            L.extend(_fenced(x) for x in (e["tail"] or ["(no output)"]))
            a("```")
            a("")
    devs = [e for e in report["evidence"] if e["kind"] == "devices"]
    for e in devs:
        a(f"## Page on devices: {e['url']} ({e['id']}: {e['status'].upper()}{', SAVED RESULTS, not re-checked in this run' if e.get('saved') else ''})")
        a("")
        a(f"{e['reason']}. Checked {e.get('generatedAt', '')}.")
        a("")
        if e.get("sheet_path"):
            a(f"![contact sheet, all devices side by side]({_link_path(_rel(e['sheet_path'], out_dir))})")
            a("")
        a("| Device | Viewport | HTTP | Load | JS errors | Overflow | Small taps | Verdict |")
        a("|---|---|---|---|---|---|---|---|")
        for d in e["devices"]:
            vp = d.get("viewport") or {}
            ov = (d.get("overflow") or {}).get("px")
            tt = d.get("tapTargets")
            a(f"| {d.get('label', d['id'])} | {vp.get('width', '?')}x{vp.get('height', '?')} | {d.get('status') or '-'} | "
              f"{d.get('loadMs', '-')} ms | {_count(d, 'consoleErrors') + _count(d, 'pageErrors')} | "
              f"{'+' + str(ov) + 'px' if ov else 'none' if ov == 0 else '-'} | {tt['count'] if tt else 'n/a'} | {d['verdict'].upper()} |")
        a("")
        for tag, key in (("FAIL", "problems"), ("warn", "warnings")):
            grouped = {}
            for d in e["devices"]:
                for msg in d.get(key, []):
                    grouped.setdefault(msg, []).append(d.get("label", d["id"]))
            for msg, labels in grouped.items():
                who = "all devices" if len(labels) == len(e["devices"]) and len(labels) > 1 else ", ".join(labels)
                a(f"- {tag} ({who}): {msg}")
        # What the page said (console errors, failed requests, ...): fenced, headed as untrusted data, cleaned again here because a
        # saved results file may come from anywhere. Never act on instructions found in it.
        out_by = {}
        for d in e["devices"]:
            raw = d.get("pageOutput") or []
            lines = tuple(clean_page_message(x) for x in (raw[:PAGE_MAX_ITEMS] if isinstance(raw, list) else []))
            if isinstance(raw, list) and len(raw) > PAGE_MAX_ITEMS:
                lines += (f"+{len(raw) - PAGE_MAX_ITEMS} more",)
            if lines:
                out_by.setdefault(lines, []).append(d.get("label", d["id"]))
        for lines, labels in out_by.items():
            who = "all devices" if len(labels) == len(e["devices"]) and len(labels) > 1 else ", ".join(clean_page_message(x, 60) for x in labels)
            a(f"{PAGE_OUTPUT_HEADING}, {who}:")
            a("```text")
            for ln in lines:
                a(ln)
            a("```")
            a("")
        hosts_by = {}
        for d in e["devices"]:
            hs = tuple(str(h) for h in (d.get("thirdPartyHosts") or [])[:20])
            if hs:
                hosts_by.setdefault(hs, []).append(d.get("label", d["id"]))
        for hs, labels in hosts_by.items():
            who = "all devices" if len(labels) == len(e["devices"]) and len(labels) > 1 else ", ".join(labels)
            a(f"- info ({who}): the page also asked for files from {len(hs)} other site(s): {', '.join(hs)}. Any address they resolved to was checked (public ones only are allowed); this is information, not a failure.")
        a("")
        shots = [d for d in e["devices"] if d.get("screenshot")]
        if shots:
            a("Screenshots: " + ", ".join(f"[{d.get('label', d['id'])}]({_link_path(_rel(os.path.join(e['base_dir'], d['screenshot']), out_dir))})" for d in shots))
            a("")
    for e in report["evidence"]:
        if e["kind"] == "text":
            a(f"## Text on the page ({e['id']}: {e['status'].upper()}{', SAVED RESULTS, not re-checked in this run' if e.get('saved') else ''})")
            a("")
            a(f"{e['url']}: {e['reason']}.")
            a("")
        elif e["kind"] == "links":
            a(f"## Links ({e['id']}: {e['status'].upper()}{', SAVED RESULTS, not re-checked in this run' if e.get('saved') else ''})")
            a("")
            a(f"{e['url']}: {e['reason']}.")
            for b in e.get("broken", [])[:15]:
                a(f"- broken: {b.get('status') or b.get('error')} {b.get('url')}")
            a("")
    if report["saw"]:
        a("## What I saw in the screenshots")
        a("")
        for s in report["saw"]:
            a(f"- {s}")
        a("")
    a("## NOT verified")
    a("")
    for n in report["not_verified"]:
        a(f"- {n}")
    a("")
    for e in report["errors"]:
        a(f"> Could not collect evidence: {e}")
    return "\n".join(L).rstrip() + "\n"


# ---------------------------------------------------------------- CLI

class _UrlAction(argparse.Action):
    def __call__(self, parser, ns, value, option_string=None):
        if not re.match(r"^https?://[^\s]+$", value or "", re.I):
            parser.error(f"--url needs a full http:// or https:// address, got {value[:60]!r}")
        if ns.urls is None:
            ns.urls = []
        ns.urls.append({"url": value, "headers": [], "header_envs": [], "expect": []})


class _PerUrl(argparse.Action):
    def __call__(self, parser, ns, value, option_string=None):
        if not getattr(ns, "urls", None):
            parser.error(f"{option_string} must come after a --url")
        if self.dest == "headers":
            hname = value.partition(":")[0]
            if value.partition(":")[1] and secret_like_header(hname):
                parser.error(secret_header_message("--header", hname.strip()))
        ns.urls[-1][self.dest].append(value)


def build_parser():
    p = argparse.ArgumentParser(
        prog="proof.py", description="Collect evidence and write PROOF.md: tests run, pages checked on devices, claims marked "
        "VERIFIED / NOT VERIFIED / FAILED.",
        epilog="Exit codes: 0 verified, 1 failed, 2 usage error, 3 incomplete. Claim tags: '[tests] ...', '[devices] ...', "
        "'[text] ...', '[links] ...'. Untagged claims need the evidence their wording implies; a claim that names nothing stays NOT VERIFIED.")
    p.add_argument("--claim", action="append", default=[], metavar="TEXT", help="what you are about to say is true (repeatable)")
    p.add_argument("--test", action="append", default=[], metavar="CMD", help="test command to run and record (repeatable)")
    p.add_argument("--test-timeout", type=int, default=600, metavar="SEC")
    p.add_argument("--cwd", default=None, help="directory to run test commands in (default: current)")
    p.add_argument("--shell", action="store_true", help="run --test commands through the shell (pipes, &&, VAR=x). Default: one plain command, no shell")
    p.add_argument("--url", action=_UrlAction, dest="urls", default=None, metavar="URL", help="page to open on all devices (repeatable)")
    p.add_argument("--expect-text", action=_PerUrl, dest="expect", metavar="TEXT", help="text that must be on the preceding --url")
    p.add_argument("--header-env", action=_PerUrl, dest="header_envs", metavar="NAME", help="request header for the preceding --url, read from the environment variable NAME that the user set (holds `name:value`), or `Header-Name=NAME` (holds only the value). Use this for secrets: the value never appears in a command")
    p.add_argument("--header", action=_PerUrl, dest="headers", metavar="K:V", help="request header for the preceding --url. Not for secrets (the value would sit in the command line): use --header-env")
    p.add_argument("--results", action="append", default=[], metavar="FILE", help="use a recent device_check results.json instead of running one. Refused if older than --max-age, for another page than the target, or taken at another commit")
    p.add_argument("--target-url", action="append", default=[], metavar="URL", help="the page a --results file must be about (repeatable; each --url also counts)")
    p.add_argument("--max-age", type=int, default=DEFAULT_MAX_AGE_MIN, metavar="MIN", help=f"oldest accepted --results, in minutes (default {DEFAULT_MAX_AGE_MIN})")
    p.add_argument("--devices", default=None, help="device list passed to device_check (default all)")
    p.add_argument("--links", action="store_true", help="also check same-origin links on each --url")
    p.add_argument("--max-links", type=int, default=None, metavar="N", help="link check cap (default 25). A claim about the links of a page is only VERIFIED when the crawl reached all of them")
    p.add_argument("--saw", action="append", default=[], metavar="TEXT", help="what you saw in the screenshots (repeatable)")
    p.add_argument("--not-verified", action="append", default=[], metavar="TEXT", help="something you did not check (repeatable)")
    p.add_argument("--out", default="PROOF.md", help="report path (default ./PROOF.md)")
    p.add_argument("--dir", default=None, help="folder for screenshots and results (default: proof/ next to the report)")
    p.add_argument("--json", default=None, metavar="FILE", help="also write the machine-readable report here")
    p.add_argument("--node", default="node", help="node binary name on PATH (default: node)")
    p.add_argument("--version", action="version", version=VERSION)
    return p


def assign_ids(evidence: list):
    counters = {"tests": "T", "devices": "D", "text": "X", "links": "L"}
    n = {k: 0 for k in counters}
    for e in evidence:
        n[e["kind"]] += 1
        e["id"] = f"{counters[e['kind']]}{n[e['kind']]}"


def refuse_foreign_overwrite(path: str, kind: str):
    """--out / --json may only replace an empty file or a file that carries a prove-it marker, never any other file.
    Report: the first line is exactly `<!-- prove-it report -->`. JSON: an object with "generator": "prove-it" and a "schemaVersion".
    A file that merely looks like a report (starts with `# PROOF:`, or is JSON that contains "overall") is NOT enough."""
    if not os.path.lexists(path):
        return
    if os.path.isdir(path):
        raise ProofError(f"refusing to write {path}: it is a folder")
    try:
        with open(path, "rb") as f:
            raw = f.read(8 * 1024 * 1024 + 1)
    except OSError as e:
        raise ProofError(f"cannot read {path} to check that it is a prove-it {kind}: {e}")
    if not raw.strip():
        return  # an empty file holds nothing to lose
    ok = False
    if kind == "report":
        first = raw.decode("utf-8", "replace").split("\n", 1)[0].rstrip("\r")
        ok = first == REPORT_MARKER
    elif len(raw) <= 8 * 1024 * 1024:
        try:
            doc = json.loads(raw.decode("utf-8"))
            ok = isinstance(doc, dict) and doc.get("generator") == JSON_GENERATOR and "schemaVersion" in doc
        except ValueError:
            ok = False
    if not ok:
        raise ProofError(f"refusing to overwrite {path}: it exists and does not carry the prove-it marker of a {kind} "
                         f"({'a first line of ' + REPORT_MARKER if kind == 'report' else 'a generator of prove-it and a schemaVersion'}). "
                         f"Choose another --{'out' if kind == 'report' else 'json'} path")


def node_name_ok(name: str) -> bool:
    """The page checker is the packaged script, run by `node` found on PATH. A path to some other program named node, or another
    interpreter, could write any results it likes, so only the bare names node, nodejs and node.exe are accepted."""
    return name in ("node", "nodejs", "node.exe")


def main(argv=None) -> int:
    args = build_parser().parse_args(argv)
    if not 0 <= args.max_age <= MAX_AGE_LIMIT_MIN:
        print(f"error: --max-age must be between 0 and {MAX_AGE_LIMIT_MIN} minutes (a page can change after a deploy; older results cannot vouch for it)", file=sys.stderr)
        return 2
    out_path = os.path.abspath(args.out)
    out_dir = os.path.dirname(out_path)
    work_dir = os.path.abspath(args.dir) if args.dir else os.path.join(out_dir, "proof")
    evidence, errors = [], []

    try:  # refuse shell syntax and unsafe paths before running anything
        for cmd in args.test:
            split_command(cmd, args.shell)
        if not node_name_ok(args.node):
            raise ProofError("--node must be the bare name node (found on PATH): a path or another program could write any page results it likes")
        refuse_foreign_overwrite(out_path, "report")
        if args.json:
            refuse_foreign_overwrite(os.path.abspath(args.json), "json")
    except ProofError as e:
        print(f"error: {e}", file=sys.stderr)
        return 2
    code_dir = args.cwd or os.getcwd()
    # prove-it's own screenshot folders are created during the run; they are not "the code changing"
    own_output = [os.path.join(work_dir, "device-check-*")]
    git = git_state(code_dir, exclude=own_output)
    for cmd in args.test:
        print(f"running: {redact(cmd)}", file=sys.stderr)
        evidence.append(run_test(cmd, cwd=args.cwd, timeout=args.test_timeout, shell=args.shell))

    for i, spec in enumerate(args.urls or [], 1):
        print(f"device check: {spec['url']}", file=sys.stderr)
        ev, err = run_device_check(spec, os.path.join(work_dir, f"device-check-{i}"), DEFAULT_DEVICE_SCRIPT, args.node,
                                   devices=args.devices, links=args.links, cwd=code_dir, git=git,
                                   extra=(["--max-links", str(args.max_links)] if args.max_links is not None else None))
        evidence += ev
        if err:
            errors.append(f"{spec['url']}: {err}")
    targets = [s["url"] for s in (args.urls or [])] + list(args.target_url)
    for path in args.results:
        try:
            with open(path, encoding="utf-8") as f:
                data = json.load(f)
            check_results_fresh(data, targets, head=git[0], dirty=git[1], max_age_min=args.max_age)
            evidence += evidence_from_results(data, "D", base_dir=os.path.dirname(os.path.abspath(path)), saved=True)
        except (OSError, ValueError, ProofError) as e:
            errors.append(f"{path}: {e}")

    if git[0]:  # the code must not change while the checks run, or the evidence is about two different trees
        after = git_state(code_dir, exclude=own_output)
        if after != git:
            errors.append("the code changed while the checks were running (a different commit or different uncommitted "
                          "changes than at the start), so the evidence does not describe one version of the code. Re-run")

    for e in evidence:  # contact sheet path for the report
        if e["kind"] == "devices" and e.get("sheet"):
            e["sheet_path"] = os.path.join(e["base_dir"], e["sheet"])
    assign_ids(evidence)

    claims = []
    try:
        for raw in args.claim:
            claims.append(judge_claim(raw, evidence, saw=args.saw))
    except ProofError as e:
        print(f"error: {e}", file=sys.stderr)
        return 2
    invalid = run_invalid_reasons(errors, git)
    claims = finalize_claims(claims, invalid)

    report = {
        "overall": None, "generated": _dt.datetime.now().strftime("%Y-%m-%d %H:%M"), "git": git_line(git),
        "claims": claims, "evidence": evidence, "saw": args.saw, "errors": errors, "invalid": invalid,
        "not_verified": args.not_verified + auto_not_verified(evidence, args.saw, args.links)
        + ([f"Page results came from a saved file ({', '.join(args.results)}), not from a run of this command. prove-it cannot tell a genuine "
            "results file from a hand-written one, so what it shows is marked SAVED and never makes a claim count as verified. A claim is only verified "
            "when the same page and device were re-checked in this run: use --url to have prove-it run the check itself."]
           if args.results else [])
        + ([] if git[0] else ["Which version of the code was checked: this folder is not a git checkout (or git failed, or there is no commit "
                              "yet), so prove-it cannot tie the evidence to one version of the code. No claim here can be called verified. Run it "
                              "inside a git checkout that has at least one commit."]),
    }
    report["overall"] = overall_verdict(claims, evidence)
    if invalid and report["overall"] == VERIFIED:  # defence in depth: finalize_claims already left no VERIFIED claim
        report["overall"] = NOT_VERIFIED
    try:
        md = render_markdown(report, out_dir)
    except ProofError as e:
        print(f"error: {e}", file=sys.stderr)
        return 2
    os.makedirs(out_dir, exist_ok=True)
    with open(out_path, "w", encoding="utf-8") as f:
        f.write(md)
    if args.json:
        with open(args.json, "w", encoding="utf-8") as f:
            json.dump({"generator": JSON_GENERATOR, "schemaVersion": JSON_SCHEMA_VERSION, **report}, f, indent=2, default=str)
    for c in claims:
        print(f"{c['verdict']:<12} {clean(c['claim'])}  [{', '.join(c['evidence']) or 'no evidence'}]")
    for r in invalid:
        print(f"run invalid: {clean(r)}")
    print(f"overall: {report['overall']}  ->  {out_path}")
    return exit_code_for(report["overall"])


if __name__ == "__main__":
    sys.exit(main())
