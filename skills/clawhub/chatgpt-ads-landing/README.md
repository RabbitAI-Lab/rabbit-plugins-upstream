# chatgpt-ads-landing

A zero-bloat AI agent skill (Markdown playbook + static engine + Node verification scripts) for building, checking, deploying, and live-verifying **static landing pages for ChatGPT / OpenAI Ads** campaigns.

Not affiliated with OpenAI. OpenAI's official documentation is always the source of truth; this skill turns those technical rules into repeatable pre-launch checks.

- **ClawHub**: `https://clawhub.ai/xt-felix/skills/chatgpt-ads-landing` (`npx clawhub install chatgpt-ads-landing`)
- **Free Online Pre-Check & Browser Companion Tools (ChatAdsKit)**: `https://chatgpt-ads-checker.pages.dev/?ref=clawhub`
- **Open-Source CLI Companion**: `https://github.com/xt-felix/chatgpt-ads-toolbox`

## What it does

- **Static-first HTML for `OAI-AdsBot`**: Builds self-contained static pages from `page.json` + `index.html` so copy, headings, JSON-LD, privacy links, and fallback CTAs remain fully readable with JavaScript off and zero auto-redirects.
- **26 automated pre-launch checks** (`scripts/check.js`): `robots.txt` (`OAI-AdsBot` / `OAI-SearchBot`), `sitemap.xml`, single `<h1>`, JSON-LD `FAQPage` alignment with visible copy, placeholder guard (`TODO[...]` / `REPLACE_WITH_*`), OpenAI Pixel (`oaiq`) + `<noscript>` fallback, UK/EU `consent` ordering before Pixel init, local asset integrity, and size limits.
- **OpenAI Measurement Pixel (`oaiq`) + UTM/`oppref` forwarding + Geo routing**: Progressive enhancement via `shared/lp.js` and `shared/geo.js`.
- **Deploy anywhere**: Ships cleanly to **Cloudflare Pages**, **Vercel**, **Netlify**, or any static ZIP host (plus optional custom open-API adapter via `scripts/publish.mjs`).
- **Live Chrome verification** (`scripts/verify.mjs`): Verifies `OAI-AdsBot` HTTP 200, byte-for-byte `live == build`, OpenAI Pixel delivery (`HTTP 202` to `bzr.openai.com`), per-country routing, and UK/EU consent behavior.

## Quick start

Prerequisites: Node 22+, pnpm, Google Chrome (for local `verify.mjs`), and an overseas egress only if testing live OpenAI Pixel `202` delivery from restricted networks.

```bash
node scripts/init-repo.mjs ./my-landing        # scaffold the engine into an empty folder
node scripts/new-page.mjs ./my-landing my-page # create pages/my-page from the starter
cd my-landing && pnpm install
# Fill pages/my-page/page.json and pages/my-page/index.html
pnpm build && pnpm check my-page               # run all 26 offline checks

# Deploy to Cloudflare Pages (or Vercel / Netlify / static ZIP via `pnpm package my-page`)
npx wrangler pages deploy dist/my-page --project-name my-campaign

# Verify live
node ../scripts/verify.mjs https://my-campaign.pages.dev/ --dist dist/my-page
```

With OpenClaw, Claude Code, or any Agent Skills client:

```bash
npx clawhub install chatgpt-ads-landing
```

Then ask in plain language: *"Build a ChatGPT Ads landing page for `<brand>` targeting US and UK, verify `OAI-AdsBot` and Pixel events, and deploy to Cloudflare Pages."*

## Online Companion & Done-For-You Services

- **10-second online crawler & readiness check** (no Chrome or proxy setup): `https://chatgpt-ads-checker.pages.dev/?ref=clawhub`
- **Ad Preview, Pixel/CAPI Builder, UTM Builder, Feed Validator**: `https://chatgpt-ads-checker.pages.dev/tools?ref=clawhub`
- **Need a done-for-you Compliance Audit ($149) or Turnkey Landing Page Build ($499)?** `https://chatgpt-ads-checker.pages.dev/contact?ref=clawhub-dfy`

## Limits

- Heuristics such as the 300-word static-copy threshold and `FAQPage` schema are pre-launch recommendations, not hard OpenAI approval guarantees.
- Default geo routing covers ~40 IANA time zones plus optional IP lookup; add entries to `assets/engine/shared/geo.js` for additional markets.

## License

MIT — see `LICENSE`.
