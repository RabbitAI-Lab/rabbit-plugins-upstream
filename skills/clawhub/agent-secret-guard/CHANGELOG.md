# Changelog

All notable changes to this project will be documented in this file.
The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [0.1.0] - 2026-12-30

### Added

- Zero-dependency Python 3.9+ CLI (`agent_secret_guard.py`) with `scan`,
  `init`, `install-hook`, and `doctor` subcommands.
- Secret detection rules: OpenAI/Anthropic-style keys, GitHub tokens and
  fine-grained PATs, AWS access key IDs, Google API keys, Slack tokens,
  Stripe live keys, JWTs, PEM private-key headers, database URLs with
  embedded passwords, and generic high-entropy credential assignments.
- Redacted-only reporting (`path:line: [rule] abcd***`), `--json` output,
  and `--staged` mode for git-staged files.
- Placeholder allowlisting (`.env.example`, `your-...`, `<...>`, `${...}`,
  `changeme`) and a `.secret-guard-allow` file (`rule:path-glob` lines).
- `init` writes `.claudeignore`, `.cursorignore`, `.gitignore` additions,
  and a `hooks/pre-commit` script (idempotent); `install-hook` refuses to
  overwrite an existing hook without `--force`.
- `doctor` checks ignore files, git-tracked `.env` files, and hook status.
- Agent Skill (`SKILL.md`, also under `skills/agent-secret-guard/`) for
  Claude Code, Cursor, Codex, and OpenClaw.
- English and Chinese READMEs; unittest suite with runtime-assembled fake
  secrets (no real-looking literals in the repo).
