---
name: no-card-cloud-stack
description: Free hosting with no credit card and free database setup — deploy static sites, APIs, full-stack apps and bots for $0 on Cloudflare Pages/Workers/D1/KV, Railway Free, Neon Postgres, Turso SQLite, Supabase Free and GitHub Pages/Codespaces. Use when a user wants free deployment, free-tier cloud, no-card signup, or asks where to host without paying. Agent Skill for Claude Code, Cursor, Codex, OpenClaw and other SKILL.md-compatible AI agents.
---

# No-Card Cloud Stack — Free Hosting & Free Database, No Credit Card

Help the user ship a real app for **$0 with no credit card**: pick a free-tier
stack, scaffold it, and walk the no-card signup/deploy order. Providers covered:
Cloudflare Pages / Workers / D1 / KV, Railway Free, Neon Postgres, Turso,
Supabase Free, GitHub Pages, GitHub Codespaces (Render Free as bonus).

Data compiled **2026-12-30** in `stacks.json`. Free tiers change often —
**verify current pricing, limits, and card requirements on the provider's
official page** before promising anything.

## Agent workflow

1. **Clarify the shape** (ask only what's missing): app type
   (`static | api | fullstack | bot`), database (`none | sqlite | postgres | auth`),
   traffic (`low | medium`), must it be always-on (no sleep/pause)?
2. **Recommend** with the bundled CLI (zero dependencies, Python 3.9+):
   ```bash
   python3 no_card_cloud.py recommend --app fullstack --db sqlite --traffic low --always-on yes
   python3 no_card_cloud.py list            # full provider table with catches
   ```
   Present the recommended stack, the runner-up, and every warning verbatim —
   especially sleep/pause limits.
3. **Scaffold**:
   ```bash
   python3 no_card_cloud.py init my-app --stack cloudflare-d1
   python3 no_card_cloud.py check my-app    # required files + no obvious secrets
   ```
   Stacks: `cloudflare-d1`, `cloudflare-neon`, `railway-neon`,
   `pages-supabase`, `github-pages`.
4. **Deploy guide**: follow the generated `DEPLOY.md` — it lists the exact
   no-card signup order. The user creates accounts themselves; never ask for
   their password, card, or tokens. Secrets go in `.env` locally (git-ignored)
   and the provider's secret store (`wrangler secret put`, Railway Variables,
   Pages env vars) in production.
5. **Verify**: hit the deployed `/api/health` (or homepage), confirm limits
   headroom, and note the upgrade path when a cap is hit.

## Decision tree

- Static site, low traffic → **GitHub Pages** (simplest); medium traffic or
  future backend → **Cloudflare Pages** (unlimited bandwidth, 500 builds/mo).
- API / full-stack + SQLite (or no DB) → **Cloudflare Workers + D1 + KV**
  (100k req/day, no sleep, 5GB D1). Default recommendation.
- Need real Postgres → **Workers + Neon** (1GB, 100 CU-hr/mo, branching,
  scale-to-zero cold start). Long-running process instead → Railway + Neon.
- Need auth/storage/realtime bundled → **Pages + Supabase** (500MB, 2 projects)
  — warn: **pauses after ~1 week idle**.
- Bot needing a persistent process/polling → **Railway + Neon** — warn:
  **$5/mo usage, services sleep**. Prefer webhook bots on Workers if possible.
- Many small SQLite DBs / per-tenant → **Turso** (100 DBs, 5GB, 500M reads/mo).
- Just need a dev box in the browser → **GitHub Codespaces** (free hours vary;
  not production hosting).

## Red lines

- **Never ask the user for a credit card**, and never steer them into a paid
  plan, trial-that-requires-card, or "just add a card to unlock" flow. If a
  signup flow demands a card, stop, re-verify the current free plan on the
  official page, and switch providers if needed.
- **Never request, print, or commit real secrets** (API keys, tokens,
  passwords, connection strings with real credentials). Use `.env.example`
  placeholders; run `check` before any commit/push.
- **Always warn about sleep/pause/cold-start limits**: Railway sleeps,
  Supabase pauses after ~1 week idle, Render spins down, Neon scales to zero,
  Workers free CPU is 10ms/request, KV free writes are 1k/day.
- **Verify current pricing/limits** at decision time; `stacks.json` is a
  2026-12-30 snapshot, not a guarantee. Say so when quoting numbers.
- Don't promise production SLAs on free tiers. State the cap that will bite
  first and the cheapest upgrade path.
