---
name: agent-secret-guard
description: "Secret scanning and API key leak prevention for AI coding agents. Use before every git commit, push, publish, or share to scan staged files and the working tree for leaked API keys, tokens, private keys, JWTs, and database passwords; redact findings, block the commit, and rotate anything exposed. Works as an Agent Skill for Claude Code, Cursor, Codex, and OpenClaw; covers pre-commit hooks, .env security, .claudeignore/.cursorignore setup, and safe placeholder handling."
---

# Agent Secret Guard

AI coding agents read whole repos, paste file contents into context, and commit
fast. That is exactly how API keys leak: a real `.env` gets staged, a token is
copied into a README example, or a debug log with a credential is committed.
This skill gives the agent a hard checkpoint: **scan before commit/publish,
report redacted, rotate if leaked.**

Zero-dependency Python 3.9+ CLI: `agent_secret_guard.py` (standard library only).

## When to use

- Before `git commit`, `git push`, publishing a package, opening a PR, or
  sharing a repo/gist/log with anyone.
- After generating or editing config files, `.env` examples, CI workflows, or
  deployment scripts.
- When setting up a new project with an AI agent (run `init` + `doctor`).
- Whenever a user pastes a credential into chat or a file and asks to use it.

## Agent workflow

1. **Initialize once per project** (idempotent, safe to re-run):

   ```bash
   python3 agent_secret_guard.py init .
   python3 agent_secret_guard.py install-hook .
   python3 agent_secret_guard.py doctor .
   ```

   `init` adds `.env`, key files, and credential files to `.gitignore`,
   `.claudeignore`, and `.cursorignore` (keeping `!.env.example`), and writes
   a `hooks/pre-commit` script. `install-hook` copies it into `.git/hooks`
   and refuses to overwrite an existing hook unless `--force` is given.

2. **Scan before every commit or publish:**

   ```bash
   python3 agent_secret_guard.py scan . --staged   # what is about to be committed
   python3 agent_secret_guard.py scan .            # whole working tree
   python3 agent_secret_guard.py scan . --json     # machine-readable, for agents/CI
   ```

   Exit code `0` = clean, `1` = findings (block the commit), `2` = error.

3. **Report redacted only.** Findings print as `path:line: [rule] abcd***`.
   Never print, paste, log, or repeat a full secret value — not in chat, not
   in commit messages, not in issue reports. Refer to a finding by rule,
   file, and line only.

4. **If a real secret is found, rotate first.** Removing it from the file is
   not enough: anything committed, pushed, pasted into chat, or sent to a
   third-party service must be treated as compromised. Tell the user to
   revoke/rotate the credential at the provider, then remove it from the
   code, replace it with an environment-variable reference, and re-scan.
   For history exposure, also purge git history (e.g. `git filter-repo`) —
   but rotation comes first, history rewriting second.

5. **Use placeholders in examples.** `.env.example` and docs must contain
   obvious placeholders only (`your-api-key-here`, `<your-key>`,
   `${SOME_TOKEN}`, `changeme`). The scanner allowlists these automatically.

6. **Allowlist deliberately, never broadly.** For a confirmed false positive
   (e.g. a test fixture), add a narrow line to `.secret-guard-allow`:

   ```text
   # rule:path-glob
   openai-api-key:tests/fixtures/*.txt
   ```

   Never allowlist a real credential or a whole source tree to make a scan pass.

## What it detects

OpenAI / Anthropic-style keys, GitHub tokens (classic and fine-grained PATs),
AWS access key IDs, Google API keys, Slack tokens, Stripe live keys, JWTs,
PEM private-key headers, database URLs with embedded passwords, and generic
high-entropy credential assignments (`SOME_API_KEY=...`, `token: ...`).
It skips `.git`, `node_modules`, binary files, and files over 2 MiB.

## Safety rules for the agent

- Never write a real API key, token, password, or private key into any file,
  commit, message, or log. Reference environment variables instead.
- Never echo a secret back to the user, even if the user pasted it first.
- If the user asks you to commit or publish despite findings, stop and
  explain the rotation requirement; do not bypass the hook with
  `--no-verify` unless the user explicitly confirms after that warning.
- This is a lightweight, skill-first guardrail. It complements — does not
  replace — provider secret scanning (e.g. GitHub secret scanning) and
  dedicated scanners such as gitleaks or trufflehog in CI.
