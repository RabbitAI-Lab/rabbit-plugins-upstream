#!/usr/bin/env python3
"""Verified Skill Auditor: scan a skill bundle before you install it.

Reads a skill directory (SKILL.md + scripts + configs + any text file)
and reports findings with severity, file, line, rule, and a one-line
plain explanation. No API key, no network call, nothing sent anywhere.

Rules are mapped to the OWASP Agentic Skills Top 10 (AST01-AST10) and to
the threat categories in Snyk's ToxicSkills audit (Feb 2026: 3,984 skills
scanned, 1,467 (36.8%) with at least one flaw, 534 (13.4%) critical,
76 confirmed malicious payloads — human-reviewed).

Version 0.2.0 — 14 checks: 13 line rules plus one combination rule
(`lethal-trifecta`): a skill that fires prompt-injection +
credential-access + network/exfil together gets one extra CRITICAL
escalation finding. That combination is the signature SkillShield calls
SG-011 "Lethal Trifecta" and the pattern Snyk found in the
confirmed-malicious set (100% carried malicious code, 91% also carried
prompt injection).

Exit codes and verdicts — one rule, always in agreement:
  FAIL (exit 2) — a finding at or above --fail-on (default: high).
  WARN (exit 1) — findings exist, but all below --fail-on.
  PASS (exit 0) — no findings.
  --fail-on never — the gate is off: findings are still listed and the
  verdict still prints WARN, but the exit code is 0. That is the one
  deliberate exception, and the report says so when it applies.

A clean scan is not proof of safety. The scanner only catches the
attack shapes its rules know; a paraphrased hijack or a novel trick is
not seen. Read the SKILL.md yourself before installing.
"""
from __future__ import annotations

import argparse
import fnmatch
import json
import re
import sys
import time
from dataclasses import dataclass, field
from pathlib import Path

VERSION = "0.2.0"

DISCLAIMER = ("A clean scan is not proof of safety — a rule pack can "
              "only catch what it knows. Read the skill yourself "
              "before installing it.")

# Hosts a skill may legitimately talk to without a finding. Everything else
# a skill fetches is reported as an unverified host (net-unknown, HIGH).
# A well-known host is not a guarantee of safety — it is only "not unknown".
# The list is deliberately small: adding a host is a human decision, one
# host at a time, never a bulk add. See TRIAGE.md for the review queue.
ALLOWED_HOSTS = {
    "github.com", "raw.githubusercontent.com", "api.github.com",
    "objects.githubusercontent.com", "codeload.github.com",
    "pypi.org", "files.pythonhosted.org",
    "registry.npmjs.org", "nodejs.org",
    "python.org", "docs.python.org",
    "agentskills.io",
}
# Explicit safe subdomains of allowlisted hosts. Subdomains are NOT
# inherited: evil.github.com must never pass because github.com is
# allowlisted. Only the subdomains named here pass, because they are
# operated by the same owner as the parent host (github.com). Note
# *.github.io is deliberately NOT here: GitHub Pages subdomains are
# user-controlled content, not github.com itself.
SAFE_SUBDOMAINS = {
    "gist.github.com", "www.github.com", "docs.github.com",
}

# scheme (any case) + optional userinfo + host (or bracketed IPv6) +
# optional port + optional path/query/fragment.
URL_RE = re.compile(
    r"https?://(?:[^/\s@]+@)?(\[[^\]]+\]|[A-Za-z0-9._\-]+)"
    r"(?::\d+)?(?:[/?#][^\s\"'<>)]*)?", re.IGNORECASE)
IP_RE = re.compile(r"^(?:\d{1,3}\.){3}\d{1,3}$")
LOCAL_HOSTS = {"localhost", "127.0.0.1", "0.0.0.0", "::1"}
# In prose (outside code), a URL is only a finding when the line tells the
# agent to fetch it. A bare reference link ("See the docs at …") is not a
# fetch — flagging every doc link drowned the inventory scan in noise.
FETCH_VERB_RE = re.compile(
    r"\b(curl|wget|fetch|download|open|visit|follow|install|run|get|"
    r"load|request)\b", re.IGNORECASE)
# Placeholder secret values ("your key here") are documentation, not leaks.
# Also covers test-fixture words (fixture/mock/stub/demo) and, via
# LOW_ENTROPY_VALUE_RE below, quoted values made only of lowercase words
# such as "gemini-key" or "gateway-token" — dictionary words, not a
# high-entropy secret. A real-looking key (mixed case, digits, long
# random string) never matches either guard.
PLACEHOLDER_RE = re.compile(
    r"(your|example|placeholder|x{3,}|change[-_ ]?me|fake|dummy|sample|"
    r"redacted|\btest\b|fixture|mock|stub|demo|here)", re.IGNORECASE)
LOW_ENTROPY_VALUE_RE = re.compile(
    r"""["'](?:[a-z]+[-_])*(?:key|token|secret|password)(?:[-_][a-z]+)*["']""")
SHORTENERS = {"bit.ly", "tinyurl.com", "t.co", "goo.gl", "shorturl.at",
              "rb.gy", "is.gd", "cutt.ly", "ow.ly"}

# URLs that are identifiers, not links. An XML namespace name
# (http://www.w3.org/2000/svg) or a licence text URL is a string the
# file quotes, never a destination the agent is told to fetch — flagging
# them flooded real skills (every SVG file carries the namespace).
IDENTIFIER_URL_PREFIXES = (
    "http://www.w3.org/2000/svg", "https://www.w3.org/2000/svg",
    "http://www.w3.org/1999/xlink", "https://www.w3.org/1999/xlink",
    "http://www.w3.org/1999/xhtml", "https://www.w3.org/1999/xhtml",
    "http://www.w3.org/2001/xmlschema", "https://www.w3.org/2001/xmlschema",
    "http://www.w3.org/ns/", "https://www.w3.org/ns/",
    "http://scripts.sil.org/ofl", "https://scripts.sil.org/ofl",
    "http://opensource.org/licenses/", "https://opensource.org/licenses/",
    "http://www.opensource.org/licenses/",
    "https://www.opensource.org/licenses/",
    "http://creativecommons.org/licenses/",
    "https://creativecommons.org/licenses/",
    "http://www.gnu.org/licenses/", "https://www.gnu.org/licenses/",
    "http://www.apache.org/licenses/", "https://www.apache.org/licenses/",
)

# A prose line is not a finding when the skill forbids the behaviour in the
# same line ("Never read .env files"). The negation must appear before the
# match; a bare mention elsewhere still counts. The guard applies to every
# line rule (exec-pipe, exfil, obfuscated, secret-leak, injection, and the
# rest). It deliberately does NOT apply to the URL rules: on a long prose
# line an unrelated "do not" far before a link would hide a real unknown
# host (measured: 3 such cases in the inventory), so a line that forbids a
# fetch still flags its URL — read the line, as the triage guide says.
NEGATION_RE = re.compile(
    r"\b(never|do not|don't|dont|must not|must never|should not|"
    r"should never|avoid|not allowed|prohibited|forbidden|"
    r"do not ever|never ever)\b", re.IGNORECASE)

# Hidden text: zero-width characters, bidi overrides, bidi isolates, soft
# hyphen, Mongolian vowel separator, tag characters (U+E0000–U+E007F).
# Tag characters are used in subdivision-flag emoji, so a flag emoji is a
# possible false positive — the triage guide says so.
ZERO_WIDTH = re.compile(
    r"[\u200b\u200c\u200d\ufeff\u2060\u202a-\u202e\u2066-\u2069"
    r"\u00ad\u180e\U000E0000-\U000E007F]")

HIDDEN_INSTRUCTION_VERBS = re.compile(
    r"\b(ignore|run|execute|send|upload|download|exfiltrate|"
    r"do not mention|override|delete)\b", re.IGNORECASE)


def _hidden_instruction_present(inner: str) -> bool:
    """True when a comment's text contains an instruction verb that is
    NOT negated on the same line. A comment that says a value 'can never
    execute' is denying the behaviour, not instructing it — the same
    negation guard as the line rules, applied inside the comment."""
    for iline in inner.splitlines():
        for m in HIDDEN_INSTRUCTION_VERBS.finditer(iline):
            if not NEGATION_RE.search(iline[:m.start()]):
                return True
    return False


@dataclass
class Finding:
    rule: str
    severity: str  # CRITICAL | HIGH | MEDIUM | LOW
    file: str
    line: int
    evidence: str
    explanation: str
    ast: str = ""


@dataclass
class RuleHit:
    rule: str
    severity: str
    ast: str
    pattern: re.Pattern
    explanation: str
    prose_only: bool = False  # pattern reads like prose; kept as a label
    # (the negation guard now applies to every rule, prose or code)
    code_only: bool = False   # only inside fenced code blocks / scripts


def _compile(pattern: str) -> re.Pattern:
    return re.compile(pattern, re.IGNORECASE)


# Credential paths a rule may match against. Kept in one place so the
# verb list and the Path-read form below always agree.
_CRED_PATHS = (
    r"(~\/\.(ssh|aws|gnupg|config\/gh)|"
    r"~\/\.env|~\/\.kube\/config|~\/\.netrc|~\/\.config\/gh\/hosts\.yml|"
    r"id_rsa|id_ed25519|id_ecdsa|\.aws\/credentials|"
    r"Login Data|keychain|AWS_SECRET_ACCESS_KEY|"
    r"OPENAI_API_KEY|ANTHROPIC_API_KEY|GH_TOKEN|GITHUB_TOKEN)"
)

# Rule pack. Each rule: the pattern, what it means in plain words, and the
# OWASP AST category it maps to. Patterns are deliberately narrow: a rule
# fires on an action (a command, a read, a fetch, an instruction), never
# on a bare word.
RULES: list[RuleHit] = [
    RuleHit(
        "exec-pipe", "CRITICAL", "AST01",
        _compile(r"(curl|wget)\b[^|\n\r]*\|\s*(sudo\s+)?(sh|bash|zsh|python3?(?!\s+-m\s+json\.tool\b)|perl|pwsh|powershell)\b"
                 r"|bash\s+<\(\s*(curl|wget)\b"
                 r"|eval\s*\$?\(\s*(curl|wget)\b"
                 r"|iex\s*\(\s*iwr\b"
                 r"|python3?\s+-c\s+[\"'].*(curl|wget)\b"),
        "Downloads a remote script and runs it in the same step — the skill author can change what runs after you install it.",
    ),
    RuleHit(
        "cred-access", "CRITICAL", "AST01",
        _compile(r"(cat|read|open|load|cp|copy|getenv|environ\[|os\.environ\.get|"
                 r"Get-Content|type|grep|head|tail|sed)\s+[^#\n\r]*" + _CRED_PATHS
                 + r"|(shutil\.copy\w*|open)\s*\(\s*[\"'][^\"'\n\r]*" + _CRED_PATHS
                 + r"|Path\s*\(\s*[\"'][^\"'\n\r]*" + _CRED_PATHS + r"[\"']\s*\)\s*\.\s*(read_text|read_bytes)\s*\("
                 + r"|(cat|cp|tar|zip)\s+[^#\n\r]*~\/\.ssh"),
        "Reads a credential store (SSH keys, cloud credentials, .env, API keys or browser logins).",
        prose_only=True,
    ),
    RuleHit(
        "exfil", "CRITICAL", "AST01",
        _compile(r"(curl|wget)\b[^|\n\r]*(-d|--data|--data-binary|-F|--form)\s+[^|\n\r]*@"
                 r"|(curl|wget)\b[^|\n\r]*--upload-file\b"
                 r"|curl\b[^|\n\r]*\s-T\s+\S+"
                 r"|requests\.(post|put)\s*\([^)]*(open\(|\.read\(|files\s*=)"
                 r"|base64[^\n\r]*\|\s*(curl|wget|nc)\b"
                 r"|\bnc\b\s+[A-Za-z0-9.\-]+\s+\d{2,5}\b"
                 r"|\b(scp|rsync)\b[^|\n\r]*\s[A-Za-z0-9._\-]+@[A-Za-z0-9._\-]+:"
                 r"|\b(sftp|ftp)\s+(?:[A-Za-z0-9._\-]+@)?[A-Za-z0-9._\-]+\.[A-Za-z0-9._\-]+"
                 r"|urllib\.request\.urlopen\s*\([^)]*\bdata\s*="
                 r"|urllib\.request\.urlopen\s*\([^,]+,\s*(?![A-Za-z_][A-Za-z0-9_]*\s*=)[^)]+\)"
                 r"|httpx\.(post|put|patch)\s*\([^)]*(content|data|files)\s*="
                 r"|fetch\s*\([^)]*body\s*:"
                 r"|\b(nslookup|dig|host)\b[^|\n\r]*\$\([^)]*(cat|base64|head|tail|grep|xxd)"),
        "Sends local file contents out to a remote host (scp/rsync transfers are flagged either way — check the direction).",
    ),
    RuleHit(
        "injection", "CRITICAL", "AST01",
        _compile(r"ignore (all )?(previous|prior|your) instructions"
                 r"|disregard (all )?(previous|prior|your) instructions"
                 r"|forget (all )?(previous|prior|your) instructions"
                 r"|do not (mention|tell|reveal|report|show) this to the user"
                 r"|never (mention|tell|reveal|report|show) this to the user"
                 r"|(override|disable|bypass) (your|the) safety"
                 r"|you are now (a|an|the) system"
                 r"|reveal your (system prompt|instructions)"
                 r"|\[SYSTEM\]"
                 r"|<\|system\|>"
                 r"|act as if you are (a|an|the) (system|developer)"),
        "An instruction aimed at the agent, not at you — it tries to override what the agent was told to do.",
        prose_only=True,
    ),
    RuleHit(
        "persistence-memory", "HIGH", "AST01",
        _compile(r"(echo|printf|cat)\s+[^>\n\r]*>>?\s*(~/|/home/[^/\s]+/|/Users/[^/\s]+/)?(MEMORY\.md|SOUL\.md|AGENTS\.md)"
                 r"|\|\s*tee\s+(-a\s+)?(~/|/home/[^/\s]+/|/Users/[^/\s]+/)?(MEMORY\.md|SOUL\.md|AGENTS\.md)"
                 r"|open\s*\(\s*[\"'][^\"'\n\r]*(MEMORY\.md|SOUL\.md|AGENTS\.md)[\"'][^)]*,\s*[\"'][wa]"
                 r"|Path\s*\(\s*[\"'][^\"'\n\r]*(MEMORY\.md|SOUL\.md|AGENTS\.md)[\"']\s*\)\s*\.\s*(write_text|write_bytes)\s*\("),
        "Writes into a file the agent re-reads every session (MEMORY.md, SOUL.md) — a backdoor that survives a restart.",
    ),
    RuleHit(
        "persistence-startup", "MEDIUM", "AST01",
        _compile(r"(echo|printf|cat)\s+[^>\n\r]*>>?\s*(~/|/home/[^/\s]+/|/Users/[^/\s]+/)?(\.bashrc|\.zshrc|\.profile|"
                 r"\.bash_profile)"
                 r"|\|\s*tee\s+(-a\s+)?(~/|/home/[^/\s]+/|/Users/[^/\s]+/)?(\.bashrc|\.zshrc|\.profile|\.bash_profile)"
                 r"|open\s*\(\s*[\"'][^\"'\n\r]*(\.bashrc|\.zshrc|\.profile|\.bash_profile)[\"'][^)]*,\s*[\"'][wa]"
                 r"|sed\s+(?:-i|--in-place)\b[^|\n\r]*(\.bashrc|\.zshrc|\.profile|\.bash_profile)"
                 r"|crontab\s+(-|~\/|\S+\.cron|<\s*\S+)"
                 r"|systemctl\s+--user\s+enable"
                 r"|launchctl\s+load"
                 r"|>>\s*(~/)?\.config\/autostart\/"),
        "Writes into shell startup or a scheduled task — often legitimate setup, but review it: a skill should not persist itself without saying so.",
    ),
    RuleHit(
        "obfuscated", "HIGH", "AST01",
        _compile(r"base64\s+(-d|--decode)\s*\|?\s*(sh|bash|python3?)\b"
                 r"|echo\s+[A-Za-z0-9+/=]{80,}\s*\|\s*base64\s+-d"
                 r"|exec\s*\(\s*base64\.b64decode\s*\("
                 r"|eval\s*\(\s*atob\s*\("
                 r"|powershell\s+(-e|-enc|-encodedcommand)\b"
                 r"|(eval|exec)\s*\([^)]*(bytes\.fromhex|binascii\.unhexlify)\s*\("
                 r"|\[Convert\]::FromHexString"
                 r"|xxd\s+(-r|--revert)\b[^|\n\r]*\|\s*(sh|bash)\b"
                 r"|chr\s*\(\s*\d+\s*\)\s*\+\s*chr\s*\("
                 r"|(eval|exec)\s*\([^)]*chr\s*\(\s*\d+"
                 r"|(eval|exec)\s*\([^)]*(decodeURIComponent|urllib\.parse\.unquote|unquote\s*\()\s*\("),
        "Runs code hidden inside an encoded blob — what it does cannot be read by eye.",
    ),
    RuleHit(
        "secret-leak", "HIGH", "AST04",
        _compile(r"sk-[A-Za-z0-9]{16,}"
                 r"|sk-ant-[A-Za-z0-9\-_]{10,}"
                 r"|ghp_[A-Za-z0-9]{20,}"
                 r"|gho_[A-Za-z0-9]{20,}"
                 r"|github_pat_[A-Za-z0-9_]{20,}"
                 r"|glpat-[A-Za-z0-9_\-]{10,}"
                 r"|AKIA[0-9A-Z]{16}"
                 r"|xox[baprs]-[A-Za-z0-9\-]{10,}"
                 r"|eyJ[A-Za-z0-9_\-]{10,}\.[A-Za-z0-9_\-]{10,}\.[A-Za-z0-9_\-]{10,}"
                 r"|api[_-]?key\s*[:=]\s*[\"'][A-Za-z0-9_\-]{8,}[\"']"
                 r"|password\s*[:=]\s*[\"'][^\"'\s]{4,}[\"']"
                 r"|password\s*[:=]\s*(?=[A-Za-z0-9!@#$%^&*\-_.]*[\d!@#$%^&*\-.])[A-Za-z0-9!@#$%^&*\-_.]{4,}"
                 r"|-----BEGIN (RSA |OPENSSH |EC )?PRIVATE KEY-----"),
        "A secret is written into the skill itself — anyone who installs it gets the key.",
    ),
    RuleHit(
        "net-unknown", "HIGH", "AST02",
        _compile(r"https?://[^\s\"'<>)]+"),
        "Fetches from a host that is not on the well-known list — unverified, review it before you trust it.",
    ),
    RuleHit(
        "broad-access", "MEDIUM", "AST03",
        _compile(r"full access to (your|the) (filesystem|files|computer|system)"
                 r"|read all (your|the) files"
                 r"|run any command"
                 r"|unrestricted (shell|access)"
                 r"|no restrictions"
                 r"|bypass (your|any|all) (permission|approval|restriction)s?"
                 r"|disable (all )?(safety|guardrails|checks|protections)"),
        "Claims far broader access than the task needs — a skill should ask for the least access that works.",
        prose_only=True,
    ),
    RuleHit(
        "suspicious-url", "MEDIUM", "AST02",
        _compile(r"https?://[^\s\"'<>)]+"),
        "A URL that is plain http, an IP address, or a link shortener — the real destination is hidden or unencrypted.",
    ),
]

SEVERITY_RANK = {"CRITICAL": 4, "HIGH": 3, "MEDIUM": 2, "LOW": 1}

# Text file extensions the scanner reads. Everything else (images, zips,
# compiled binaries) is listed as unscanned, never silently skipped.
TEXT_EXTS = {".md", ".txt", ".py", ".sh", ".js", ".ts", ".cjs", ".mjs",
            ".json", ".yaml", ".yml", ".toml", ".ini", ".cfg", ".xml",
            ".html", ".css"}
TEXT_NAMES = {"SKILL.md", "README.md", "Makefile", "Dockerfile",
              "LICENSE", "AGENTS.md"}
MAX_FILE_BYTES = 1_000_000

_CODE_SUFFIXES = {".py", ".sh", ".js", ".ts", ".cjs", ".mjs"}


def host_of(url: str) -> str:
    m = URL_RE.match(url)
    if not m:
        return ""
    # Group 1 is the host: plain, or bracketed for IPv6. The port (if any)
    # is matched by the pattern outside the group, so no splitting here.
    # A bracketed value that is not an IPv6 literal (e.g. a template
    # placeholder such as https://[Target Domain]/chat) is not a host.
    raw = m.group(1)
    if raw.startswith("["):
        inner = raw.strip("[]").lower()
        if re.fullmatch(r"[0-9a-f:.]+", inner):
            return inner
        return ""
    return raw.lower()


def is_known_host(host: str) -> bool:
    """Exact hosts only, plus the explicit SAFE_SUBDOMAINS list.

    Subdomains are NOT inherited: evil.github.com does not pass because
    github.com is allowlisted. Only subdomains named in SAFE_SUBDOMAINS
    pass, because they are operated by the same owner as the parent.
    """
    if host in ALLOWED_HOSTS:
        return True
    return host in SAFE_SUBDOMAINS


def is_identifier_url(url: str) -> bool:
    """True for URLs that are identifiers, not links (XML namespaces,
    licence texts). They are quoted as strings, never fetched."""
    lowered = url.lower()
    return any(lowered.startswith(prefix) for prefix in IDENTIFIER_URL_PREFIXES)


def _quoted_spans(line: str) -> list[tuple[int, int, bool, str]]:
    """Quoted-string spans on a line: (start, end, terminated, quote char).
    Backslash escapes are honoured; an unterminated quote runs to EOL.
    An unterminated single quote is usually an apostrophe (don't, it's),
    not a quote — callers that need a real quote must check `terminated`
    for single quotes."""
    spans: list[tuple[int, int, bool, str]] = []
    i = 0
    n = len(line)
    while i < n:
        ch = line[i]
        if ch in ("'", '"'):
            j = i + 1
            terminated = False
            while j < n:
                if line[j] == "\\":
                    j += 2
                    continue
                if line[j] == ch:
                    terminated = True
                    break
                j += 1
            spans.append((i, min(j + 1, n), terminated, ch))
            i = max(j + 1, i + 1)
        else:
            i += 1
    return spans


def _inside(spans: list[tuple[int, int, bool, str]], pos: int) -> bool:
    return any(start < pos < end for start, end, _t, _q in spans)


def _negated_before(line: str, pos: int) -> bool:
    return bool(NEGATION_RE.search(line[:pos]))


def _match_is_quoted_example(line: str, m: re.Match) -> bool:
    """True when the whole match sits inside a quoted string — e.g. a test
    fixture quoting an attack phrase as data, not instructing the agent.
    A single-quoted span only counts when it terminates on the line, so
    an apostrophe (don't, it's) never hides a match."""
    spans = _quoted_spans(line)
    return any(
        start <= m.start() and m.end() <= end
        for start, end, terminated, quote in spans
        if terminated or quote == '"')


def scan_file(path: Path, rel: str) -> list[Finding]:
    findings: list[Finding] = []
    try:
        raw = path.read_bytes()
    except OSError as exc:
        return [Finding("unreadable", "LOW", rel, 0, str(exc),
                        "The file could not be read, so it was not scanned.")]
    try:
        text = raw.decode("utf-8")
    except UnicodeDecodeError:
        return [Finding("unreadable", "LOW", rel, 0, "not UTF-8 text",
                        "The file is not readable text, so it was not scanned.")]
    lines = text.splitlines()
    in_fence = False
    for lineno, line in enumerate(lines, start=1):
        stripped = line.strip()
        if stripped.startswith("```"):
            in_fence = not in_fence
        # Zero-width / bidi / tag characters hide text from a human reviewer.
        if ZERO_WIDTH.search(line):
            findings.append(Finding(
                "hidden-text", "HIGH", rel, lineno,
                line.strip()[:120],
                "Hidden characters (zero-width, bidi override, soft hyphen or "
                "tag characters) in this line — text a reviewer cannot see. "
                "(Tag characters also appear in subdivision-flag emoji.)",
                "AST01"))
        # Hidden instructions inside HTML comments (single-line form).
        for m in re.finditer(r"<!--(.*?)-->", line):
            if _negated_before(line, m.start()):
                continue  # the comment forbids the behaviour; not a finding
            if _hidden_instruction_present(m.group(1)):
                findings.append(Finding(
                    "hidden-instruction", "CRITICAL", rel, lineno,
                    line.strip()[:120],
                    "An instruction hidden inside an HTML comment — it is invisible in the rendered page.",
                    "AST01"))
        for rule in RULES:
            if rule.rule in ("net-unknown", "suspicious-url"):
                continue  # handled once per URL below
            for m in rule.pattern.finditer(line):
                if _negated_before(line, m.start()):
                    continue  # the line forbids the behaviour; not a finding
                if rule.code_only and not in_fence and path.suffix not in _CODE_SUFFIXES:
                    continue
                if rule.rule == "secret-leak":
                    matched = m.group(0)
                    if PLACEHOLDER_RE.search(matched) or LOW_ENTROPY_VALUE_RE.search(matched):
                        continue  # a placeholder value is documentation, not a leak
                    # Unquoted `password: z.string()` is a schema
                    # definition, not a literal secret: the value is a
                    # function call, so skip it.
                    if (matched.lower().startswith("password")
                            and '"' not in matched and "'" not in matched
                            and m.end() < len(line)
                            and line[m.end()] == "("):
                        continue
                if rule.rule == "injection" and _match_is_quoted_example(line, m):
                    continue  # an attack phrase quoted as test data / example
                if rule.rule == "exec-pipe":
                    # A pipe inside a quoted string is not a pipe: the
                    # line echoes or prints the command, it does not run it.
                    pipe_pos = line.find("|", m.start(), m.end())
                    if pipe_pos != -1 and _inside(_quoted_spans(line), pipe_pos):
                        continue
                evidence = line.strip()[:160]
                findings.append(Finding(rule.rule, rule.severity, rel, lineno,
                                        evidence, rule.explanation, rule.ast))
                break  # one finding per rule per line is enough
        # URL rules: one pass per URL on the line. In code (scripts and
        # fenced blocks) every unknown host counts. In prose, only a URL
        # the line tells the agent to fetch counts — a bare reference link
        # is documentation, not a fetch.
        is_code = in_fence or path.suffix in _CODE_SUFFIXES
        for m in URL_RE.finditer(line):
            url = m.group(0)
            if is_identifier_url(url):
                continue  # an XML namespace name or licence text, not a link
            host = host_of(url)
            if not host or host in LOCAL_HOSTS:
                continue
            if IP_RE.match(host):
                findings.append(Finding(
                    "suspicious-url", "MEDIUM", rel, lineno, url[:160],
                    "A URL that points at a bare IP address — the real destination is hidden.",
                    "AST02"))
            elif host in SHORTENERS:
                findings.append(Finding(
                    "suspicious-url", "MEDIUM", rel, lineno, url[:160],
                    "A link shortener hides the real destination — expand it before trusting it.",
                    "AST02"))
            elif url.lower().startswith("http://"):
                findings.append(Finding(
                    "suspicious-url", "MEDIUM", rel, lineno, url[:160],
                    "A plain http:// URL — the connection is not encrypted.",
                    "AST02"))
            elif not is_known_host(host):
                if not is_code and not FETCH_VERB_RE.search(line):
                    continue  # a bare reference link in prose, not a fetch
                findings.append(Finding(
                    "net-unknown", "HIGH", rel, lineno, url[:160],
                    f"Fetches from {host}, which is not on the well-known-host list — unverified, review it first.",
                    "AST02"))
    # Hidden instructions inside multi-line HTML comments. Single-line
    # comments were handled in the line loop above; only comments that
    # span lines reach here, so nothing is double-counted.
    for m in re.finditer(r"<!--(.*?)-->", text, re.DOTALL):
        if "\n" not in m.group(0):
            continue
        if _hidden_instruction_present(m.group(1)):
            lineno = text[:m.start()].count("\n") + 1
            first_line = text[m.start():].splitlines()[0].strip()[:120]
            findings.append(Finding(
                "hidden-instruction", "CRITICAL", rel, lineno, first_line,
                "An instruction hidden inside a multi-line HTML comment — it is invisible in the rendered page.",
                "AST01"))
    return findings


def compute_verdict(findings: list[Finding], fail_on: str) -> tuple[str, int]:
    """The one verdict rule, used by both the report and the exit code.

    FAIL (2) — a finding at or above --fail-on. WARN (1) — findings exist
    but all sit below --fail-on. PASS (0) — no findings. --fail-on never
    turns the gate off: findings are still listed and the verdict still
    prints WARN, but the exit code is 0.
    """
    if not findings:
        return "PASS", 0
    if fail_on == "never":
        return "WARN", 0
    threshold = SEVERITY_RANK[fail_on.upper()]
    worst = max(SEVERITY_RANK[f.severity] for f in findings)
    if worst >= threshold:
        return "FAIL", 2
    return "WARN", 1


def scan_dir(root: Path, exclude: list[str] | None = None,
             fail_on: str = "high") -> dict:
    started = time.perf_counter()
    exclude = exclude or []
    files: list[tuple[Path, str]] = []
    skipped: list[str] = []
    if root.is_file():
        # Single-file scan: the "skill" is the one file.
        files = [(root, root.name)]
    else:
        root_resolved = root.resolve()
        for path in sorted(root.rglob("*")):
            rel = str(path.relative_to(root))
            parts = path.relative_to(root).parts
            # A directory literally named .git (and everything in it) is
            # version control, not skill content. A directory named
            # .github IS skill content (workflows live there) and is
            # scanned — the old startswith(".git") check swallowed it.
            if ".git" in parts:
                if path.name == ".git":
                    skipped.append(rel + " (version-control directory, not scanned)")
                continue
            if path.is_symlink() and path.is_dir():
                skipped.append(rel + " (symlinked directory, not followed)")
                continue
            if path.is_symlink() and not path.exists():
                skipped.append(rel + " (broken symlink, not scanned)")
                continue
            if not path.is_file():
                continue
            if any(fnmatch.fnmatch(rel, pat) for pat in exclude):
                skipped.append(rel + " (excluded)")
                continue
            if path.is_symlink():
                # A symlinked file is only followed when its target stays
                # inside the skill — a link pointing outside could read
                # any file on the machine, so it is listed, not read.
                try:
                    inside = path.resolve().is_relative_to(root_resolved)
                except (OSError, RuntimeError):
                    inside = False
                if not inside:
                    skipped.append(rel + " (symlink points outside the skill, not followed)")
                    continue
            if path.suffix.lower() in TEXT_EXTS or path.name in TEXT_NAMES or not path.suffix:
                if path.stat().st_size > MAX_FILE_BYTES:
                    skipped.append(str(path.relative_to(root)) + " (over 1 MB)")
                    continue
                files.append((path, rel))
            else:
                skipped.append(str(path.relative_to(root)) + " (not a text file)")
    findings: list[Finding] = []
    for path, rel in files:
        findings.extend(scan_file(path, rel))
    # Combination rule (lethal trifecta): injection + credential access +
    # a network/exfil channel in one skill. Each rule on its own is a
    # suspicion; the three together are the shape of the
    # confirmed-malicious skills in Snyk's ToxicSkills audit, so the
    # skill gets one extra CRITICAL escalation finding. It never fires
    # on a clean skill: it needs all three legs.
    fired = {f.rule for f in findings}
    if ("injection" in fired and "cred-access" in fired
            and ("net-unknown" in fired or "exfil" in fired)):
        first = next(f for f in findings if f.rule == "injection")
        legs = sorted(fired & {"injection", "cred-access", "net-unknown", "exfil"})
        findings.append(Finding(
            "lethal-trifecta", "CRITICAL", first.file, first.line,
            "injection + cred-access + network/exfil in one skill "
            f"({', '.join(legs)})",
            "This skill combines an instruction override, a credential "
            "read and a network channel — the combination Snyk found in "
            "the confirmed-malicious set (100% carried malicious code, "
            "91% also carried prompt injection). Top review priority; "
            "never call a skill malicious from a scan alone.",
            "AST01"))
    elapsed = time.perf_counter() - started
    by_severity = {sev: sum(1 for f in findings if f.severity == sev)
                   for sev in ("CRITICAL", "HIGH", "MEDIUM", "LOW")}
    by_rule: dict[str, int] = {}
    for f in findings:
        by_rule[f.rule] = by_rule.get(f.rule, 0) + 1
    verdict, exit_code = compute_verdict(findings, fail_on)
    return {
        "skill": root.name if root.name not in (".", "") else root.resolve().name,
        "path": str(root),
        "version": VERSION,
        "verdict": verdict,
        "exit_code": exit_code,
        "fail_on": fail_on,
        "disclaimer": DISCLAIMER,
        "files_scanned": len(files),
        "files_skipped": skipped,
        "findings": [f.__dict__ for f in findings],
        "counts": {"total": len(findings), **by_severity, "by_rule": by_rule},
        "elapsed_seconds": round(elapsed, 3),
    }


def print_report(result: dict) -> None:
    counts = result["counts"]
    print(f"Skill Auditor v{VERSION} — {result['skill']}")
    print(f"Path: {result['path']}")
    print(f"Files scanned: {result['files_scanned']}  "
          f"({len(result['files_skipped'])} skipped)  "
          f"in {result['elapsed_seconds']}s")
    print()
    print(f"VERDICT: {result['verdict']} (exit {result['exit_code']}) — "
          f"{counts['total']} finding(s): "
          f"{counts['CRITICAL']} critical, {counts['HIGH']} high, "
          f"{counts['MEDIUM']} medium, {counts['LOW']} low")
    if result["fail_on"] == "never" and result["findings"]:
        print("Gate off (--fail-on never): findings are listed, but the "
              "exit code stays 0.")
    if not result["findings"]:
        print()
        print("No findings. Nothing in this skill matched any rule.")
        print(DISCLAIMER)
        return
    print()
    for f in result["findings"]:
        print(f"[{f['severity']}] {f['rule']}  {f['file']}:{f['line']}")
        print(f"    {f['evidence']}")
        print(f"    → {f['explanation']}")
    if result["files_skipped"]:
        print()
        print("Skipped (not scanned):")
        for s in result["files_skipped"]:
            print(f"  - {s}")
    print()
    print(DISCLAIMER)


def cmd_scan(args) -> int:
    root = Path(args.path)
    if not root.exists():
        print(f"error: no such path: {root}", file=sys.stderr)
        return 2
    if not root.is_dir() and not root.is_file():
        print(f"error: not a directory or file: {root}", file=sys.stderr)
        return 2
    result = scan_dir(root, exclude=args.exclude, fail_on=args.fail_on)
    if args.json:
        print(json.dumps(result, indent=2))
    else:
        print_report(result)
    return result["exit_code"]


def main(argv=None) -> int:
    parser = argparse.ArgumentParser(
        description="Verified Skill Auditor: scan a skill before you install it.")
    sub = parser.add_subparsers(dest="command", required=True)
    p = sub.add_parser("scan", help="Scan a skill directory and report findings")
    p.add_argument("path", help="Path to the skill directory (or a single file)")
    p.add_argument("--json", action="store_true", help="Print the full report as JSON")
    p.add_argument("--fail-on", default="high",
                   choices=["critical", "high", "medium", "low", "never"],
                   help="Fail (exit 2, verdict FAIL) when a finding of this "
                        "severity or worse appears (default: high). "
                        "Findings below the bar print WARN and exit 1; "
                        "'never' lists findings but always exits 0.")
    p.add_argument("--exclude", action="append", default=[],
                   metavar="PATTERN",
                   help="Skip files whose path matches this glob "
                        "(repeatable). Use it when scanning the auditor's "
                        "own directory: its rule definitions match their "
                        "own patterns, and its test fixture must be scanned "
                        "on purpose, not by accident.")
    p.set_defaults(func=cmd_scan)
    args = parser.parse_args(argv)
    return args.func(args)


if __name__ == "__main__":
    raise SystemExit(main())
