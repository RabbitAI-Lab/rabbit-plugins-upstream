# Changelog

All notable changes to this project will be documented in this file.
Format follows [Keep a Changelog](https://keepachangelog.com/); versions follow SemVer.

## [0.1.0] - 2026-12-30

### Added
- Initial release: Agent Skill (`SKILL.md` + `skills/no-card-cloud-stack/SKILL.md`) for Claude Code / Cursor / Codex / OpenClaw.
- `stacks.json`: 11 free, no-credit-card providers (Cloudflare Pages/Workers/D1/KV, Railway Free, Neon, Turso, Supabase, GitHub Pages/Codespaces, Render Free bonus) with limits, catches, best-for, signup/docs URLs — verified 2026-12-30.
- Zero-dependency Python 3.9+ CLI `no_card_cloud.py`: `list`, `recommend`, `init` (5 stacks), `check` (required files + secret scan).
- English `README.md` + Chinese `README_CN.md` with comparison table and Mermaid decision/architecture diagrams.
- Unittest suite (recommend logic, init each stack, check, overwrite refusal).
