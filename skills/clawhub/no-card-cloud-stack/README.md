# No-Card Cloud Stack Skill — Free Hosting & Free Database, No Credit Card

![no-card-cloud-stack-skill hero](assets/hero.svg)

```bash
npx skills add ruslaimob/no-card-cloud-stack-skill
```

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
[![Python 3.9+](https://img.shields.io/badge/python-3.9%2B-blue.svg)](pyproject.toml)
[![Zero dependencies](https://img.shields.io/badge/dependencies-0-brightgreen.svg)](no_card_cloud.py)
[![Agent Skill](https://img.shields.io/badge/Agent%20Skill-SKILL.md-purple.svg)](SKILL.md)
[中文说明 README_CN](README_CN.md)

**Deploy a real app for $0 — no credit card, no trial-that-bills-you, no surprise sleep you didn't know about.**

An [Agent Skill](SKILL.md) + zero-dependency Python CLI for **Claude Code, Cursor, Codex, OpenClaw** and any `SKILL.md`-compatible AI agent. It compares the free tiers that actually work **without a credit card** — Cloudflare Pages/Workers/D1/KV, Railway Free, Neon Postgres, Turso, Supabase Free, GitHub Pages/Codespaces — recommends a stack for your app shape, and scaffolds a deployable project with a step-by-step no-card signup order.

> ⭐ If this saved you a credit-card signup, a star helps other developers find it.

## Quick start (one line)

```bash
git clone https://github.com/ruslaimob/no-card-cloud-stack-skill.git && cd no-card-cloud-stack-skill && python3 no_card_cloud.py recommend --app fullstack --db sqlite --always-on yes
```

No install, no dependencies — Python 3.9+ standard library only.

```bash
python3 no_card_cloud.py list                                   # all free no-card providers + catches
python3 no_card_cloud.py recommend --app bot --db postgres      # pick a stack (with warnings)
python3 no_card_cloud.py init my-app --stack cloudflare-d1      # scaffold a deployable project
python3 no_card_cloud.py check my-app                           # validate + scan for leaked secrets
```

## Install as an Agent Skill

Copy the skill folder into your agent's skills directory (paths vary by tool/version — check your agent's docs):

```bash
# Claude Code (project or user skills dir)
cp -r skills/no-card-cloud-stack ~/.claude/skills/
# Cursor / Codex / OpenClaw: copy skills/no-card-cloud-stack/ into the
# skills directory your tool documents, or point it at this repo's SKILL.md
```

Then ask your agent: *"Deploy my app for free, no credit card"* — the skill makes it clarify app shape, recommend with warnings, scaffold, and walk the signup order, while refusing to ask for your card or secrets.

## The free no-card landscape (verified 2026-12-30)

| Provider | Category | Free limits | Card? | The catch | Best for |
|---|---|---|---|---|---|
| **Cloudflare Pages** | Static hosting | Unlimited bandwidth, 500 builds/mo | No | Build count capped | SPAs, docs, landing pages |
| **Cloudflare Workers** | Serverless API | 100k req/day, 10ms CPU/req | No | 10ms CPU is tight | Edge APIs, webhooks — **no sleep** |
| **Cloudflare D1** | SQLite DB | 5GB, 5M reads/day, 100k writes/day | No | SQLite dialect, row metering | DB co-located with Workers |
| **Cloudflare KV** | KV store | 1GB, 100k reads/day, 1k writes/day | No | Eventually consistent, low writes | Config, flags, cache |
| **Railway Free** | Containers | $5/mo usage, ~0.5GB RAM | No | **Sleeps** when idle/credit out | Docker apps, bots |
| **Neon** | Postgres | 100 projects, 1GB, 100 CU-hr/mo | No | Scale-to-zero cold start | Serverless Postgres + branching |
| **Turso** | SQLite/libSQL | 100 DBs, 5GB, 500M reads/mo | No | libSQL model | Many small / per-tenant DBs |
| **Supabase Free** | Postgres+Auth | 2 projects, 500MB, auth/storage | No | **Pauses after ~1 week idle** | Batteries-included backend |
| **GitHub Pages** | Static hosting | 1GB site, ~100GB/mo soft BW | No | Public repo, static only | Docs, portfolios |
| **GitHub Codespaces** | Dev environment | Free monthly hours (varies — check) | No | Finite quota, not hosting | Browser dev box |
| **Render Free** (bonus) | Containers | Free services, hour caps (check) | No | Spins down, slow cold start | Tolerant web services |

Full machine-readable data with signup/docs URLs: [`stacks.json`](stacks.json) · `python3 no_card_cloud.py list`

## Which stack should I pick?

```mermaid
flowchart TD
    A[What are you shipping?] --> B{Static only?}
    B -->|Low traffic| C[github-pages]
    B -->|Medium traffic / future backend| D[cloudflare-d1<br/>Pages + Workers + D1]
    B -->|No| E{Need auth/storage bundled?}
    E -->|Yes| F[pages-supabase<br/>warn: pauses after 1wk idle]
    E -->|No| G{Long-running process / polling bot?}
    G -->|Yes| H[railway-neon<br/>warn: sleeps, $5 usage]
    G -->|No| I{Need real Postgres?}
    I -->|Yes| J[cloudflare-neon<br/>Workers + Neon]
    I -->|SQLite / none| D
```

```mermaid
flowchart LR
    U[User] --> P[Cloudflare Pages<br/>unlimited bandwidth]
    P --> W[Cloudflare Workers<br/>100k req/day, no sleep]
    W --> D1[(D1 SQLite 5GB)]
    W --> KV[(KV 1GB)]
    W -.-> N[(Neon Postgres)]
    P -.-> S[(Supabase Auth/DB)]
```

## Scaffolded stacks

| Stack | You get | Watch out |
|---|---|---|
| `cloudflare-d1` | `wrangler.toml`, Worker API (`/api/health`, `/api/items`), `schema.sql`, `DEPLOY.md` | 10ms CPU/req |
| `cloudflare-neon` | Worker + Neon secret wiring, serverless-driver notes | Neon cold start |
| `railway-neon` | `railway.json`, zero-dep Python `app.py`, variables guide | Sleep + $5 usage |
| `pages-supabase` | Pages site + Supabase RLS-first guide | 1-week idle pause |
| `github-pages` | `index.html` + GitHub Actions Pages workflow | Static only |

Every scaffold includes `README.md`, `.env.example` (placeholders only), `.gitignore`, and `DEPLOY.md` with the exact **no-card signup order**. `init` refuses to overwrite a non-empty directory unless `--force`; `check` validates required files and scans for obvious leaked secrets (API keys, tokens, private keys).

## Examples

```bash
# Always-on full-stack, SQLite → Cloudflare Workers + D1 (no sleep)
python3 no_card_cloud.py recommend --app fullstack --db sqlite --traffic medium --always-on yes

# Need Postgres + auth → Pages + Supabase (with pause warning)
python3 no_card_cloud.py recommend --app fullstack --db auth

# Telegram/Discord bot → Railway + Neon (with sleep warning + webhook alternative)
python3 no_card_cloud.py recommend --app bot --db postgres
python3 no_card_cloud.py init my-bot --stack railway-neon
python3 no_card_cloud.py check my-bot
```

## FAQ

**Is it really free with no credit card?**
As of 2026-12-30, every provider above offers a free tier sign-up-able without a card. Free tiers change — the CLI and skill tell you to verify current pricing/card requirements on the official page, and to stop if a flow demands a card.

**What's the best default $0 full-stack?**
Cloudflare Pages + Workers + D1: unlimited bandwidth, 100k req/day, 5GB SQLite, and crucially **no sleep/pause**. Its limit is 10ms CPU per request.

**Supabase vs Neon vs D1 vs Turso?**
Auth/storage bundled → Supabase (pauses idle). Real Postgres features/branching → Neon. SQLite next to Workers → D1. Many small DBs → Turso.

**Can I run a bot for free?**
Webhook bots on Workers are the most reliable $0 option. Polling/long-running bots fit Railway, but it sleeps — expect missed messages while asleep.

**Does this repo contain any keys?**
No. Only `.env.example` placeholders. `check` scans scaffolds for obvious secrets before you commit.

## Disclaimer

Free-tier limits, quotas, and card requirements change frequently and vary by account/region. Data here was compiled and verified **2026-12-30** against provider documentation; always confirm current terms on the provider's official pricing page before relying on them. Free tiers carry no production SLA — know which cap bites first and your upgrade path.

## Contributing

Corrections to limits/catches are the most valuable PR — see [CONTRIBUTING.md](CONTRIBUTING.md). Changelog: [CHANGELOG.md](CHANGELOG.md).

## License

[MIT](LICENSE)
