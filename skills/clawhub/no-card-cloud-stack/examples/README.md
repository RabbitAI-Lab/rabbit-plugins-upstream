# Examples

```bash
# 1) Always-on full-stack (SQLite) -> Cloudflare Workers + D1
python3 ../no_card_cloud.py recommend --app fullstack --db sqlite --traffic medium --always-on yes
python3 ../no_card_cloud.py init demo-fullstack --stack cloudflare-d1
python3 ../no_card_cloud.py check demo-fullstack

# 2) Postgres API -> Workers + Neon
python3 ../no_card_cloud.py recommend --app api --db postgres --always-on yes
python3 ../no_card_cloud.py init demo-api --stack cloudflare-neon

# 3) Bot -> Railway + Neon (mind the sleep warning)
python3 ../no_card_cloud.py recommend --app bot --db postgres
python3 ../no_card_cloud.py init demo-bot --stack railway-neon

# 4) Auth app -> Pages + Supabase (mind the 1-week pause)
python3 ../no_card_cloud.py recommend --app fullstack --db auth
python3 ../no_card_cloud.py init demo-auth --stack pages-supabase

# 5) Static docs -> GitHub Pages
python3 ../no_card_cloud.py recommend --app static --db none --traffic low
python3 ../no_card_cloud.py init demo-docs --stack github-pages
```

Each generated folder contains a `DEPLOY.md` with the exact no-credit-card signup order. Free-tier data verified 2026-12-30 — re-check official pricing before deploying.
