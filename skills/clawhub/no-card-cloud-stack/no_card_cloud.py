#!/usr/bin/env python3
"""no-card-cloud-stack — free hosting & free database, no credit card.

Zero-dependency Python 3.9+ CLI.
  list       show providers from stacks.json
  recommend  pick a stack from app/db/traffic/always-on flags
  init       scaffold a deployable project for a chosen stack
  check      validate a scaffold (required files + no obvious secrets)

Data as of 2026-12-30. Free tiers change — verify current pricing/card
requirements on each provider's official page before relying on them.
Never paste real API keys/tokens into generated files; use .env locally
and provider secret stores in production.
"""
import argparse
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent
STACKS = ["cloudflare-d1", "cloudflare-neon", "railway-neon", "pages-supabase", "github-pages"]


def load_data():
    for cand in (ROOT / "stacks.json", Path.cwd() / "stacks.json"):
        if cand.exists():
            return json.loads(cand.read_text(encoding="utf-8"))
    raise SystemExit("stacks.json not found next to no_card_cloud.py")


# ---------------------------------------------------------------- list
def cmd_list(args):
    data = load_data()
    rows = data["providers"]
    if args.category:
        rows = [r for r in rows if args.category in r["category"]]
    if args.json:
        print(json.dumps(rows, indent=2, ensure_ascii=False))
        return 0
    print(f"Free, no-credit-card cloud providers (verified as of {data['verified_as_of']})")
    print("=" * 100)
    for r in rows:
        print(f"\n{r['name']}  [{r['category']}]  card: {r['card_required']}")
        print(f"  Free limits : {r['free_limits']}")
        print(f"  Catch       : {r['catch']}")
        print(f"  Best for    : {r['best_for']}")
        print(f"  Sign up     : {r['signup_url']}")
        print(f"  Docs        : {r['docs_url']}")
    print("\n" + data["disclaimer"])
    return 0


# ---------------------------------------------------------------- recommend
def recommend(app, db, traffic, always_on):
    """Return (stack_id, runner_up_id, reasons[], warnings[]). Pure function."""
    reasons, warnings = [], []
    always = always_on == "yes"

    if db == "auth":
        stack, runner = "pages-supabase", "cloudflare-d1"
        reasons.append("You need auth: Supabase bundles Postgres + Auth + Storage + RLS for free.")
        reasons.append("Cloudflare Pages hosts the frontend with unlimited bandwidth.")
        warnings.append("Supabase free projects PAUSE after ~1 week idle — add a keep-alive ping or accept manual unpause.")
        warnings.append("Supabase free DB is 500MB and limited to 2 projects.")
        if always:
            warnings.append("Always-on + Supabase free conflict: the pause will bite. Consider Workers+D1 with your own auth.")
        return stack, runner, reasons, warnings

    if app == "bot":
        stack, runner = "railway-neon", "cloudflare-d1"
        reasons.append("Bots often need a long-running process/polling loop — Railway runs a container.")
        reasons.append("Neon gives free Postgres that scales to zero between bot activity.")
        warnings.append("Railway free is $5/month usage and services SLEEP when idle/credit runs out — a polling bot may miss messages while asleep.")
        warnings.append("Prefer webhooks on Cloudflare Workers (runner-up) if your bot platform supports them: no sleep, 100k req/day.")
        if db == "sqlite":
            reasons.append("SQLite fits a bot, but Railway's filesystem is ephemeral — use Neon/Turso/D1 instead of a local file.")
        return stack, runner, reasons, warnings

    if app == "static" and db == "none":
        if traffic == "medium":
            stack, runner = "cloudflare-d1", "github-pages"
            reasons.append("Medium traffic static: Cloudflare Pages has unlimited bandwidth vs GitHub Pages' ~100GB/mo soft cap.")
            reasons.append("You get Workers+D1 headroom later without migrating.")
        else:
            stack, runner = "github-pages", "cloudflare-d1"
            reasons.append("Low-traffic static site: GitHub Pages is the simplest $0 deploy from your repo.")
            reasons.append("Runner-up Cloudflare Pages adds unlimited bandwidth + 500 builds/mo when you outgrow it.")
        warnings.append("Static hosting has no backend/database — add Workers/D1 or Supabase when you need dynamic data.")
        return stack, runner, reasons, warnings

    if db == "postgres":
        stack, runner = "cloudflare-neon", "railway-neon"
        reasons.append("You need Postgres: Neon free = 100 projects, 1GB, 100 CU-hr/mo, branching, scale-to-zero.")
        reasons.append("Cloudflare Workers front it with no sleep and 100k req/day.")
        warnings.append("Neon compute scales to zero — first query after idle has a cold start.")
        warnings.append("Workers free CPU is 10ms/request; heavy queries belong in Postgres, not Worker code.")
        if always:
            reasons.append("Always-on: Workers don't sleep, unlike Railway/Render free services.")
        return stack, runner, reasons, warnings

    # api / fullstack / static-with-db, sqlite or none
    stack, runner = "cloudflare-d1", "pages-supabase"
    reasons.append("Default $0 full-stack: Pages (unlimited bandwidth) + Workers (100k req/day, no sleep) + D1 (5GB SQLite) + KV.")
    if db == "sqlite":
        reasons.append("D1 is SQLite at the edge: 5M reads/day, 100k writes/day on free.")
    if traffic == "medium":
        warnings.append("Medium traffic: watch Workers 100k req/day and D1 100k writes/day caps; cache reads in KV/Pages.")
    warnings.append("Workers free CPU limit is 10ms/request — no heavy compute, image processing, or long jobs.")
    warnings.append("KV free writes are only 1k/day and eventually consistent — don't use KV as your primary DB.")
    if always:
        reasons.append("Always-on: Workers/Pages don't sleep or pause, unlike Railway/Supabase/Render free tiers.")
    return stack, runner, reasons, warnings


def cmd_recommend(args):
    data = load_data()
    stack, runner, reasons, warnings = recommend(args.app, args.db, args.traffic, args.always_on)
    meta = data["stacks"]
    print(f"Recommended stack : {stack} — {meta[stack]['name']}")
    print(f"  {meta[stack]['summary']}")
    print(f"Runner-up         : {runner} — {meta[runner]['name']}")
    print("\nWhy:")
    for r in reasons:
        print(f"  - {r}")
    print("\nWarnings / catches:")
    for w in warnings:
        print(f"  ! {w}")
    print(f"\nScaffold it:  python3 no_card_cloud.py init my-app --stack {stack}")
    print(f"\n{data['disclaimer']}")
    return 0


# ---------------------------------------------------------------- init
COMMON_GITIGNORE = """node_modules/
.env
.env.*
!.env.example
.wrangler/
dist/
__pycache__/
*.pyc
.DS_Store
"""

DEPLOY_COMMON = """
## Red lines
- Never enter a credit card for these free tiers; if a flow demands one, stop and re-check the provider's current free plan.
- Never commit real keys/tokens. Local secrets go in `.env` (git-ignored); production secrets go in the provider's secret store.
- Free limits change. Verify current pricing/limits on the official pages linked above before launching.
"""

def scaffold_files(stack):
    """Return {relative_path: content} for a stack. Pure function."""
    files = {}
    files[".gitignore"] = COMMON_GITIGNORE

    if stack == "cloudflare-d1":
        files["README.md"] = "# my-app — Cloudflare Pages + Workers + D1\n\nFree, no-credit-card full-stack: Pages (unlimited bandwidth) + Workers (100k req/day) + D1 SQLite (5GB) + KV.\n\nSee `DEPLOY.md`. Local dev: `npx wrangler dev`.\n"
        files[".env.example"] = "# Copy to .env for local dev. NEVER commit real values.\n# Production: npx wrangler secret put <NAME>\nAPP_ENV=development\n# API_KEY=your_api_key_here\n"
        files["wrangler.toml"] = 'name = "my-app"\nmain = "src/index.js"\ncompatibility_date = "2026-12-30"\n\n[[d1_databases]]\nbinding = "DB"\ndatabase_name = "my-app-db"\ndatabase_id = "REPLACE_WITH_YOUR_D1_DATABASE_ID"\n\n# [[kv_namespaces]]\n# binding = "KV"\n# id = "REPLACE_WITH_YOUR_KV_NAMESPACE_ID"\n'
        files["src/index.js"] = """export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === "/api/health") {
      return Response.json({ ok: true, stack: "cloudflare-d1" });
    }
    if (url.pathname === "/api/items" && env.DB) {
      const { results } = await env.DB.prepare("SELECT 1 AS one").all();
      return Response.json({ items: results });
    }
    return new Response("Hello from Cloudflare Workers + D1 (free, no card)", {
      headers: { "content-type": "text/plain" },
    });
  },
};
"""
        files["schema.sql"] = "CREATE TABLE IF NOT EXISTS items (\n  id INTEGER PRIMARY KEY AUTOINCREMENT,\n  title TEXT NOT NULL,\n  created_at TEXT DEFAULT CURRENT_TIMESTAMP\n);\n"
        files["DEPLOY.md"] = """# Deploy — Cloudflare Pages + Workers + D1 (no credit card)

Sign up in this order (all free, no card):
1. Cloudflare account: https://dash.cloudflare.com/sign-up
2. Install Wrangler: `npm i -g wrangler` then `wrangler login`
3. Create the database: `wrangler d1 create my-app-db` — paste the returned `database_id` into `wrangler.toml`
4. Apply schema: `wrangler d1 execute my-app-db --remote --file=schema.sql`
5. (Optional) KV: `wrangler kv namespace create KV` and uncomment the KV block in `wrangler.toml`
6. Deploy the API: `wrangler deploy`
7. Static frontend (optional): Cloudflare dashboard → Pages → connect your Git repo, or `wrangler pages deploy ./public`

Free limits to watch: Workers 100k req/day + 10ms CPU/request; D1 5GB, 5M reads/day, 100k writes/day; KV 1k writes/day; Pages 500 builds/mo, unlimited bandwidth.
""" + DEPLOY_COMMON

    elif stack == "cloudflare-neon":
        files["README.md"] = "# my-app — Cloudflare Workers + Neon Postgres\n\nFree, no-credit-card: Workers (100k req/day, no sleep) + Neon Postgres (1GB, 100 CU-hr/mo, branching).\n\nSee `DEPLOY.md`.\n"
        files[".env.example"] = "# Copy to .env for local dev. NEVER commit real values.\n# Production: npx wrangler secret put DATABASE_URL\nDATABASE_URL=postgresql://user:your-password@host/dbname?sslmode=require\n"
        files["wrangler.toml"] = 'name = "my-app"\nmain = "src/index.js"\ncompatibility_date = "2026-12-30"\n# Set DATABASE_URL as a secret, never in this file:\n#   npx wrangler secret put DATABASE_URL\n'
        files["src/index.js"] = """export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === "/api/health") {
      return Response.json({ ok: true, stack: "cloudflare-neon", dbConfigured: Boolean(env.DATABASE_URL) });
    }
    return new Response("Hello from Cloudflare Workers + Neon Postgres (free, no card)", {
      headers: { "content-type": "text/plain" },
    });
  },
};
"""
        files["DEPLOY.md"] = """# Deploy — Cloudflare Workers + Neon Postgres (no credit card)

Sign up in this order (all free, no card):
1. Neon account: https://console.neon.tech/signup → create a project → copy the connection string
2. Cloudflare account: https://dash.cloudflare.com/sign-up
3. `npm i -g wrangler && wrangler login`
4. Store the DB URL as a secret: `wrangler secret put DATABASE_URL` (paste Neon's connection string)
5. For SQL from Workers use Neon's serverless driver (`@neondatabase/serverless`) — plain TCP `pg` does not run on Workers.
6. Deploy: `wrangler deploy`

Free limits to watch: Workers 100k req/day + 10ms CPU; Neon 1GB / 100 CU-hr/mo, compute scales to zero (cold start on first query).
""" + DEPLOY_COMMON

    elif stack == "railway-neon":
        files["README.md"] = "# my-app — Railway + Neon Postgres\n\nFree, no-credit-card container/bot hosting (Railway $5/mo usage, sleeps) + Neon Postgres.\n\nSee `DEPLOY.md`. Run locally: `python3 app.py`.\n"
        files[".env.example"] = "# Copy to .env for local dev. NEVER commit real values.\n# Production: set these in Railway → service → Variables.\nDATABASE_URL=postgresql://user:your-password@host/dbname?sslmode=require\nPORT=8080\n# BOT_TOKEN=your_bot_token_here\n"
        files["railway.json"] = json.dumps({"$schema": "https://railway.com/railway.schema.json", "build": {"builder": "NIXPACKS"}, "deploy": {"startCommand": "python3 app.py", "restartPolicyType": "ON_FAILURE"}}, indent=2) + "\n"
        files["app.py"] = '''"""Minimal zero-dependency hello API / bot placeholder."""
import json
import os
from http.server import BaseHTTPRequestHandler, HTTPServer


class Handler(BaseHTTPRequestHandler):
    def do_GET(self):
        body = json.dumps({"ok": True, "stack": "railway-neon"}).encode()
        self.send_response(200)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def log_message(self, *args):
        pass


if __name__ == "__main__":
    port = int(os.environ.get("PORT", "8080"))
    HTTPServer(("0.0.0.0", port), Handler).serve_forever()
'''
        files["DEPLOY.md"] = """# Deploy — Railway + Neon Postgres (no credit card)

Sign up in this order (all free, no card):
1. Neon account: https://console.neon.tech/signup → create project → copy connection string
2. Railway account: https://railway.com/login (GitHub login works)
3. Railway → New Project → Deploy from GitHub repo (this repo)
4. Service → Variables → add `DATABASE_URL` (from Neon) and any bot token — never commit them
5. Service → Settings → Networking → Generate Domain

Free limits to watch: Railway free = $5/month usage, ~0.5GB RAM, services SLEEP when idle/credit exhausted (polling bots may miss messages). Neon 1GB / 100 CU-hr/mo, scale-to-zero cold starts.
""" + DEPLOY_COMMON

    elif stack == "pages-supabase":
        files["README.md"] = "# my-app — Cloudflare Pages + Supabase\n\nFree, no-credit-card: Pages frontend (unlimited bandwidth) + Supabase Postgres/Auth/Storage (500MB, pauses after ~1 week idle).\n\nSee `DEPLOY.md`.\n"
        files[".env.example"] = "# Copy to .env for local dev. NEVER commit real values.\n# The anon/publishable key is safe in browsers ONLY with Row Level Security enabled.\n# NEVER expose the service_role key in frontend code.\nSUPABASE_URL=https://your-project-ref.supabase.co\nSUPABASE_ANON_KEY=your_anon_key_here\n"
        files["wrangler.toml"] = 'name = "my-app"\ncompatibility_date = "2026-12-30"\npages_build_output_dir = "public"\n'
        files["public/index.html"] = """<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>my-app</title></head>
<body>
<h1>Hello from Cloudflare Pages + Supabase (free, no card)</h1>
<p>Wire up Supabase Auth/Postgres from your JS using SUPABASE_URL + anon key, with Row Level Security ON.</p>
</body></html>
"""
        files["DEPLOY.md"] = """# Deploy — Cloudflare Pages + Supabase (no credit card)

Sign up in this order (all free, no card):
1. Supabase account: https://supabase.com/dashboard/sign-up → New project (free) → Settings → API for URL + anon key
2. In Supabase SQL editor, create tables AND enable Row Level Security on every table before exposing the anon key
3. Cloudflare account: https://dash.cloudflare.com/sign-up
4. Pages → Create project → connect this Git repo (build output dir: `public`), or `wrangler pages deploy public`
5. Pages → Settings → Environment variables → add `SUPABASE_URL`, `SUPABASE_ANON_KEY`

Free limits to watch: Supabase 2 projects, 500MB DB, project PAUSES after ~1 week idle (unpause in dashboard or add a keep-alive ping). Pages 500 builds/mo, unlimited bandwidth.
""" + DEPLOY_COMMON

    elif stack == "github-pages":
        files["README.md"] = "# my-app — GitHub Pages\n\nFree static hosting straight from this repo. No backend, no database.\n\nSee `DEPLOY.md`.\n"
        files[".env.example"] = "# Static sites have no server secrets. NEVER put API keys in frontend code.\n# Public config only, e.g.:\n# PUBLIC_API_BASE=https://example.com/api\n"
        files["index.html"] = """<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>my-app</title></head>
<body><h1>Hello from GitHub Pages (free, no card)</h1></body></html>
"""
        files[".github/workflows/deploy-pages.yml"] = """name: Deploy to GitHub Pages
on:
  push:
    branches: [main]
permissions:
  contents: read
  pages: write
  id-token: write
concurrency:
  group: pages
  cancel-in-progress: false
jobs:
  deploy:
    runs-on: ubuntu-latest
    environment:
      name: github-pages
      url: ${{ steps.deployment.outputs.page_url }}
    steps:
      - uses: actions/checkout@v4
      - uses: actions/configure-pages@v5
      - uses: actions/upload-pages-artifact@v3
        with:
          path: .
      - id: deployment
        uses: actions/deploy-pages@v4
"""
        files["DEPLOY.md"] = """# Deploy — GitHub Pages (no credit card)

Sign up in this order (free, no card):
1. GitHub account: https://github.com/signup
2. Create a PUBLIC repository (free plan) and push this project to `main`
3. Repo → Settings → Pages → Source: **GitHub Actions**
4. Push again (or re-run the workflow) — the included workflow deploys `index.html`

Free limits to watch: ~1GB site, ~100GB/month soft bandwidth, static only (no backend/DB). Upgrade path: Cloudflare Pages (unlimited bandwidth) + Workers/D1.
""" + DEPLOY_COMMON
    else:
        raise ValueError(f"unknown stack: {stack}")
    return files


def cmd_init(args):
    dest = Path(args.dir)
    if dest.exists() and any(dest.iterdir()) and not args.force:
        print(f"error: {dest} exists and is not empty (use --force to overwrite)", file=sys.stderr)
        return 2
    files = scaffold_files(args.stack)
    for rel, content in files.items():
        path = dest / rel
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(content, encoding="utf-8")
    print(f"Scaffolded {args.stack} into {dest}/ ({len(files)} files)")
    for rel in sorted(files):
        print(f"  {rel}")
    print(f"\nNext: read {dest}/DEPLOY.md and sign up in the listed order (no credit card).")
    return 0


# ---------------------------------------------------------------- check
SECRET_PATTERNS = [
    (re.compile(r"sk-[A-Za-z0-9_-]{20,}"), "possible OpenAI-style secret key"),
    (re.compile(r"ghp_[A-Za-z0-9]{20,}"), "possible GitHub personal access token"),
    (re.compile(r"github_pat_[A-Za-z0-9_]{20,}"), "possible GitHub fine-grained token"),
    (re.compile(r"AKIA[0-9A-Z]{16}"), "possible AWS access key id"),
    (re.compile(r"-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----"), "private key block"),
    (re.compile(r"xox[baprs]-[A-Za-z0-9-]{10,}"), "possible Slack token"),
    (re.compile(r"(?i)(?:api[_-]?key|secret|token|password)\s*[:=]\s*['\"]?(?!(?:your_|example|placeholder|xxx|REPLACE|postgresql://user:password|https://your-))[A-Za-z0-9_\-./+]{16,}"), "possible hard-coded credential"),
]
REQUIRED = ["README.md", ".env.example", ".gitignore", "DEPLOY.md"]


def check_dir(dest):
    """Return (errors[], warnings[]). Pure-ish (reads filesystem)."""
    dest = Path(dest)
    errors, warnings = [], []
    if not dest.is_dir():
        return [f"{dest} is not a directory"], warnings
    for rel in REQUIRED:
        if not (dest / rel).exists():
            errors.append(f"missing required file: {rel}")
    if not any((dest / f).exists() for f in ("wrangler.toml", "railway.json", ".github/workflows/deploy-pages.yml")):
        warnings.append("no deploy config found (wrangler.toml / railway.json / Pages workflow)")
    if (dest / ".env").exists():
        warnings.append(".env exists — make sure it is git-ignored and never committed")
    for path in dest.rglob("*"):
        if not path.is_file() or ".git" in path.parts or "__pycache__" in path.parts or path.suffix == ".pyc" or path.stat().st_size > 1_000_000:
            continue
        try:
            text = path.read_text(encoding="utf-8", errors="ignore")
        except OSError:
            continue
        for pat, label in SECRET_PATTERNS:
            if pat.search(text):
                errors.append(f"{path.relative_to(dest)}: {label}")
    return errors, warnings


def cmd_check(args):
    errors, warnings = check_dir(args.dir)
    for w in warnings:
        print(f"warning: {w}")
    if errors:
        for e in errors:
            print(f"error: {e}", file=sys.stderr)
        print("check FAILED", file=sys.stderr)
        return 1
    print(f"check OK: {args.dir} has required files and no obvious secrets")
    return 0


# ---------------------------------------------------------------- main
def main(argv=None):
    p = argparse.ArgumentParser(prog="no-card-cloud", description="Free hosting & free database, no credit card — pick, scaffold, deploy.")
    sub = p.add_subparsers(dest="cmd", required=True)

    pl = sub.add_parser("list", help="list free no-card providers")
    pl.add_argument("--category", help="filter by category substring")
    pl.add_argument("--json", action="store_true", help="output JSON")
    pl.set_defaults(fn=cmd_list)

    pr = sub.add_parser("recommend", help="recommend a stack")
    pr.add_argument("--app", choices=["static", "api", "fullstack", "bot"], default="fullstack")
    pr.add_argument("--db", choices=["none", "sqlite", "postgres", "auth"], default="sqlite")
    pr.add_argument("--traffic", choices=["low", "medium"], default="low")
    pr.add_argument("--always-on", choices=["yes", "no"], default="no")
    pr.set_defaults(fn=cmd_recommend)

    pi = sub.add_parser("init", help="scaffold a project")
    pi.add_argument("dir")
    pi.add_argument("--stack", choices=STACKS, default="cloudflare-d1")
    pi.add_argument("--force", action="store_true", help="overwrite a non-empty directory")
    pi.set_defaults(fn=cmd_init)

    pc = sub.add_parser("check", help="validate a scaffolded directory")
    pc.add_argument("dir")
    pc.set_defaults(fn=cmd_check)

    args = p.parse_args(argv)
    return args.fn(args)


if __name__ == "__main__":
    sys.exit(main())
