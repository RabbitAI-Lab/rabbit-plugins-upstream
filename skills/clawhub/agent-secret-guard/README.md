# Agent Secret Guard — Secret Scanning Skill for AI Coding Agents

![agent-secret-guard-skill hero](assets/hero.svg)

```bash
npx skills add ruslaimob/agent-secret-guard-skill
```

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
[![Python 3.9+](https://img.shields.io/badge/python-3.9%2B-blue.svg)](pyproject.toml)
[![Zero dependencies](https://img.shields.io/badge/dependencies-zero-brightgreen.svg)](agent_secret_guard.py)
[![Agent Skill](https://img.shields.io/badge/Agent%20Skill-SKILL.md-purple.svg)](SKILL.md)
[中文说明](README_CN.md)

**Stop your AI coding agent from leaking API keys.** Agent Secret Guard is a
lightweight, skill-first secret scanner for **Claude Code, Cursor, Codex, and
OpenClaw** (any agent that reads `SKILL.md`): a zero-dependency Python CLI that
scans staged files and the working tree before every commit, push, or publish —
and reports findings **redacted only** (`path:line: [rule] abcd***`), never the
full secret value.

> Keywords: secret scanning · API key leak prevention · agent skills ·
> Claude Code · Cursor · Codex · OpenClaw · pre-commit hook · .env security ·
> credential scanner · gitleaks alternative

## Why agents leak keys

AI coding agents read whole repos, paste file contents into context, generate
config examples, and commit fast. The classic leaks:

- A real `.env` gets staged because `.gitignore` / `.claudeignore` /
  `.cursorignore` never covered it.
- A working token is copied into a README, test fixture, or CI example
  "just to make it run".
- A debug log or error dump containing a credential is committed.
- The agent echoes a key the user pasted into chat back into a file or commit.

Agent Secret Guard gives the agent a hard checkpoint in its workflow:
**scan before commit/publish → report redacted → rotate if leaked.**

```mermaid
flowchart LR
    A[Agent edits code] --> B[scan --staged]
    B -->|clean, exit 0| C[commit / push / publish]
    B -->|findings, exit 1| D[Redacted report<br/>rule + file:line + abcd***]
    D --> E[Rotate the credential<br/>at the provider first]
    E --> F[Remove from code<br/>use env var + placeholder]
    F --> B
```

## Install

One line — no dependencies, Python 3.9+ standard library only:

```bash
curl -O https://raw.githubusercontent.com/ruslaimob/agent-secret-guard-skill/main/agent_secret_guard.py
```

Or clone the repo:

```bash
git clone https://github.com/ruslaimob/agent-secret-guard-skill.git
cd agent-secret-guard-skill
python3 agent_secret_guard.py scan .
```

### Install as an Agent Skill

| Agent | Install |
|---|---|
| Claude Code | Copy `skills/agent-secret-guard/` into `.claude/skills/` (project) or `~/.claude/skills/` (global), and keep `agent_secret_guard.py` in the project root. |
| Cursor | Copy `skills/agent-secret-guard/SKILL.md` into `.cursor/skills/agent-secret-guard/`, keep the CLI in the project root. |
| Codex | Copy `skills/agent-secret-guard/` into `.codex/skills/` (or your Codex skills directory). |
| OpenClaw | Copy `skills/agent-secret-guard/` into your OpenClaw skills directory. |

The skill instructs the agent to run `init` once, `scan --staged` before every
commit/publish, report findings redacted, and tell you to rotate anything real.

## Usage

```bash
# One-time project setup: .gitignore + .claudeignore + .cursorignore + hook
python3 agent_secret_guard.py init .
python3 agent_secret_guard.py install-hook .

# Scan before committing (staged files only) — also runs as the pre-commit hook
python3 agent_secret_guard.py scan . --staged

# Scan the whole working tree
python3 agent_secret_guard.py scan .

# Machine-readable output for agents and CI
python3 agent_secret_guard.py scan . --json

# Health check: ignore files, tracked .env, hook installed?
python3 agent_secret_guard.py doctor .
```

Exit codes: `0` clean · `1` findings (block the commit) · `2` error.

Example output (always redacted — the full value is never printed):

```text
$ python3 agent_secret_guard.py scan .
config/settings.py:14: [openai-api-key] sk-A***
deploy/notes.md:3: [github-token] ghp_***

2 potential secret(s) found in 42 file(s) scanned. Values are redacted; rotate anything real before committing.
```

## What it detects

| Rule | Detects |
|---|---|
| `openai-api-key` / `anthropic-api-key` | OpenAI- and Anthropic-style `sk-` keys |
| `github-token` / `github-fine-grained-pat` | GitHub classic tokens and fine-grained PATs |
| `aws-access-key-id` | AWS access key IDs |
| `google-api-key` | Google API keys |
| `slack-token` | Slack bot/user/app tokens |
| `stripe-live-key` | Stripe live secret/restricted keys |
| `jwt` | JSON Web Tokens |
| `pem-private-key` | PEM private-key headers |
| `database-url-password` | Postgres/MySQL/MongoDB/Redis/AMQP URLs with embedded passwords |
| `generic-credential-assignment` | High-entropy `SOME_API_KEY=...` / `token: ...` assignments |

It skips `.git`, `node_modules`, binary files, and files over 2 MiB.
Placeholders are allowlisted automatically: `your-api-key-here`,
`<your-key>`, `${SOME_TOKEN}`, `changeme`, and `.env.example` files using
placeholder values will not be flagged. Confirmed false positives can be
allowlisted narrowly in `.secret-guard-allow` (`rule:path-glob` per line).

## How it compares

| | Agent Secret Guard | gitleaks | trufflehog |
|---|---|---|---|
| Primary audience | AI coding agents (skill-first) | CI / repos | CI / security teams |
| Install | One Python file, zero dependencies | Binary / Go toolchain | Binary |
| Agent workflow | Built-in `SKILL.md`: scan → redact → rotate | — | — |
| Ignore-file setup | `init` writes `.gitignore` + `.claudeignore` + `.cursorignore` | — | — |
| History / verified scanning | Working tree + staged only | Full git history | Verified live credentials |
| Output | Always redacted | Redact option | Redacted |

Use Agent Secret Guard as the agent's pre-commit checkpoint, and keep a
dedicated scanner plus provider secret scanning (e.g. GitHub secret scanning)
in CI. This tool complements them; it does not replace them.

## FAQ

**It found a real key. What now?**
Rotate first. Revoke/reissue the credential at the provider immediately —
anything committed, pushed, or pasted into chat is compromised. Then remove
it from the code, reference an environment variable instead, re-scan, and
purge git history if it was ever committed. Deleting the line alone is not
enough.

**Will it print my secret into logs?**
No. Findings show only the rule, `file:line`, and the first four characters
plus `***`. The full value never reaches stdout, JSON output, or the hook.

**My `.env.example` got flagged.**
Use obvious placeholders (`your-api-key-here`, `<your-key>`, `${VAR}`,
`changeme`). If a value looks like a real high-entropy credential, the
scanner is right to flag it.

**How do I allowlist a test fixture?**
Add a narrow line to `.secret-guard-allow`, e.g.
`openai-api-key:tests/fixtures/*.txt`. Never allowlist a real credential.
Better still, assemble fake secrets at runtime in tests (as this repo's own
test suite does) so no real-looking literal exists at all.

**Can I use it in CI?**
Yes: `python3 agent_secret_guard.py scan . --json` and fail the job on
exit code `1`. Pair it with gitleaks/trufflehog for history scanning.

## Disclaimer

Agent Secret Guard is a lightweight guardrail, not a guarantee. Pattern-based
scanning can miss novel credential formats and can produce false positives.
It is **not a replacement for provider secret scanning** (GitHub secret
scanning, cloud-provider leak detection) or dedicated tools such as gitleaks
and trufflehog. If a secret may have leaked, rotate it — do not rely on any
scanner saying "clean".

## License

[MIT](LICENSE)
