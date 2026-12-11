---
name: chatgpt-ads-landing
slug: chatgpt-ads-landing
displayName: ChatGPT Ads Landing Page
version: 1.1.0
summary: Build, check (26 pre-launch rules), deploy (Cloudflare Pages, Vercel, Netlify, or static ZIP), and live-verify static landing pages for ChatGPT / OpenAI Ads with oaiq Pixel, UTM/oppref forwarding, and per-country geo routing.
license: MIT
compatibility: Node 22+ and pnpm; Google Chrome for local verify.mjs; overseas egress only for live OpenAI Pixel HTTP 202 check (or run a 10-second online crawler pre-check at https://chatgpt-ads-checker.pages.dev/?ref=clawhub).
description: Build, check, deploy, and live-verify static landing pages for ChatGPT / OpenAI Ads campaigns across any vertical using the bundled static engine (pages/<slug>/ + page.json -> build -> 26 pre-launch checks -> deploy via Cloudflare Pages, Vercel, Netlify, or ZIP -> Chrome verification). Covers OAI-AdsBot crawlability, static JS-off readability, OpenAI Measurement Pixel (oaiq) events, UTM/oppref forwarding, per-country geo routing (time zone + optional IP), UK/EU cookie consent ordering before pixel init, and live HTTP 202 pixel delivery checks. Use this whenever a user asks to build, fix, audit, deploy, or verify a ChatGPT Ads or OpenAI Ads landing page, check OAI-AdsBot, debug oaiq pixel delivery or UTM/oppref forwarding, or run a pre-launch readiness check (including Chinese requests like 做/改/上线/检测 OpenAI 或 ChatGPT 广告落地页、pixel 能触发吗、UTM 生效了吗、按国家跳转、落地页体检).
---

# ChatGPT Ads Landing Pages (`chatgpt-ads-landing`)

One static engine, many campaigns: each landing page lives in `pages/<slug>/` (`index.html` + `page.json`), builds into a self-contained static directory (`dist/<slug>/`), passes 26 pre-launch checks, and deploys cleanly to Cloudflare Pages, Vercel, Netlify, or any static host.

**Why static-first?** OpenAI reviews ad landing pages with its crawler (`OAI-AdsBot`). The full offer copy, headings, JSON-LD, privacy links, and fallback CTA `href`s must be readable in plain HTML with JavaScript disabled, and the page must never redirect itself. All dynamic features (per-country CTA routing, OpenAI `oaiq` pixel events, and UK/EU consent banners) run as progressive enhancement in `shared/lp.js`.

## Scripts & Tools

`<skill>` refers to this skill's directory.

- **Locate or initialize workspace repo**: Ask the user if they already have a landing-page repo (`diff -rq <repo>/shared <skill>/assets/engine/shared` checks engine drift). If none exists:
  `node <skill>/scripts/init-repo.mjs <dir>` (copies `assets/engine/` into an empty directory), then run `pnpm install` inside `<dir>`.
- **Scaffold a new campaign page**:
  `node <skill>/scripts/new-page.mjs <repo> <slug>` (copies `assets/starter-page/`, where blanks use `TODO[...]` — `check.js` fails until every placeholder is replaced).
- **26-point offline pre-launch check**:
  `node scripts/build.js && node scripts/check.js <slug>` (inside `<repo>`).
- **Zero-setup 10-second online crawler pre-check** (no local Chrome/proxy required):
  Open `https://chatgpt-ads-checker.pages.dev/?url=<encoded-live-url>&ref=clawhub` to verify `OAI-AdsBot`, `GPTBot`, `robots.txt`, WAF/403 blocks, canonical, and static HTML readability from cloud egress.
- **Full live browser verification (Pixel 202 + Geo + Consent + Live == Build)**:
  `node <skill>/scripts/verify.mjs <url> [--dist <repo>/dist/<slug>] [--proxy http://<proxy-host>:<port>]`.
- **Re-fetch OpenAI's latest public docs**:
  `node <skill>/scripts/fetch-official.mjs [--proxy ...]`.
- **Optional custom open-API deploy/audit** (only if the user configures `BV_API_BASE` + `BV_APP_ID`):
  `node <skill>/scripts/publish.mjs login | deploy | audit | ship`. See `references/platform-deploy.md`.

**Prerequisites**: Check before the first local run and tell the user what is missing: Node >= 22, pnpm, Google Chrome (for `verify.mjs`), and an overseas egress/VPN/proxy only if the machine cannot reach OpenAI's endpoints directly. Never assume a local proxy port — ask the user if needed.

## References

Read only the file needed for the current step:

| File | Read when |
|---|---|
| `references/page-config.md` | Writing or editing `page.json` / `index.html` (fields, tokens, content rules) |
| `references/pixel-events.md` | Mapping Ads Manager conversion events or debugging `oaiq` delivery |
| `references/openai-requirements.md` | Answering "does this meet OpenAI's requirements?" or checking vertical restrictions |
| `references/privacy-consent.md` | Configuring consent countries, privacy/cookie links, or banner ordering |
| `references/platform-deploy.md` | Deploying to Cloudflare Pages, Vercel, Netlify, static ZIP, or optional open-API hosts |
| `references/lessons.md` | Avoiding known verification, geo, and deployment traps before starting |

## Workflow A — Build & Ship a New Landing Page

1. **Intake.** Collect only what is missing:
   - Brand, campaign offer facts, eligibility/terms, and FAQ (from brief, doc, design HTML, or brand website).
   - Target countries and each country's exact tracked destination URL (with UTM parameters preserved verbatim), plus a fallback URL for unlisted regions.
   - OpenAI Measurement Pixel ID and Ads Manager event names.
   - Per-country Privacy Policy (and Cookie Policy for UK/EU) URLs on the brand's site.
   - Whether the client's brand logo is authorized (default: use a clean neutral mark).
   - Category check: confirm the vertical is permitted (`references/openai-requirements.md` §2) before writing copy.
2. **Scaffold.** Run `node <skill>/scripts/new-page.mjs <repo> <slug>`.
3. **Content.** Populate `index.html` strictly from supplied facts — never invent pricing, claims, or statistics. Leave `TODO[...]` and ask when details are missing. Keep JSON-LD (`FAQPage` / `Service` / `Offer`) word-for-word aligned with visible text. Follow the client's design if provided; otherwise keep the starter flow (Hero with single `h1` + facts + primary CTA before first `h2` → Benefits → Details `#details` → FAQ → Footer).
4. **Configure `page.json`.** Set `routing.sites`, `ctas` (`hero` = `geo`, plus fixed per-country CTAs if the page lists regions), `links.privacy` (+ `cookies`), `consent` for UK/EU targets, and `pixelEvents` (`references/pixel-events.md`). If adding a new country, confirm its IANA time zones exist in `shared/geo.js`.
5. **Local check.** Run `pnpm dev` (`http://localhost:4123/`) and `node scripts/check.js <slug>`; then test pixel/geo/consent locally with `verify.mjs http://localhost:4123/<slug>/`.
   - **Important: stop `pnpm dev` before deploying or packaging.** `dev.js` watches and rebuilds `dist/` concurrently; stop it, run `node scripts/build.js` once, confirm `node scripts/check.js <slug>` passes with zero failures, and then deploy.
6. **Deploy (Cloudflare Pages, Vercel, Netlify, or Static ZIP).**
   - Always confirm the target project name or public URL with the user before creating a new public deployment.
   - **Cloudflare Pages (recommended, zero cost)**:
     1. First deploy (if URL is not assigned yet): run `node scripts/build.js` and deploy `dist/<slug>` with `npx wrangler pages deploy dist/<slug> --project-name <project>`.
     2. Copy the assigned `https://<project>.pages.dev/` (or custom domain) into `page.json` `"url"` (with trailing slash).
     3. Rebuild (`node scripts/build.js`), run `node scripts/check.js <slug>` (must pass 100% with no placeholders), and deploy once more so `canonical`, `og:image`, `robots.txt`, and `sitemap.xml` all carry the real live URL.
   - **Vercel / Netlify**: Same two-step flow (`npx vercel deploy dist/<slug> --prod` or `npx netlify deploy --prod --dir=dist/<slug>`), backfilling `"url"` in `page.json` and re-running `check.js` before final publish.
   - **Static ZIP upload** (for any drag-and-drop host): `node scripts/package.js <slug> --force` for initial URL assignment → backfill `"url"` → `node scripts/package.js <slug>` (must pass without `--force`) → upload the newest `out/<slug>-<timestamp>.zip`.
   - For optional custom open-API hosting (`publish.mjs`), see `references/platform-deploy.md`.
7. **Live verification.**
   - Run `node <skill>/scripts/verify.mjs <url> --dist <repo>/dist/<slug>` (add `--proxy` if local egress cannot reach OpenAI).
   - For a quick second opinion from cloud egress (checking Cloudflare/Akamai WAF blocks and `OAI-AdsBot` 200 status), also run `https://chatgpt-ads-checker.pages.dev/?url=<encoded-url>&ref=clawhub`.
   - Report results per group. Never mark skipped checks as passes; if local egress cannot reach `bzr.openai.com`, explicitly state that live Pixel HTTP 202 delivery is unverified.
8. **Hand-off.** Deliver a concise changelog (template below) plus any remaining client sign-offs (legal copy, consent wording, live ad URL confirmation).

## Workflow B — Update an Existing Page

Edit `pages/<slug>/` → rebuild (`node scripts/build.js`) → `node scripts/check.js <slug>` (must pass) → redeploy (`wrangler pages deploy` / `vercel` / `netlify` / `package.js`) → `verify.mjs <url> --dist <repo>/dist/<slug>`. When asked for content edits only, do not alter layout or CSS. Adding a new country requires updating `routing.sites`, fixed CTA (if listed), `links`, `shared/geo.js` time zones, and `consent.countries` if UK/EU.

## Workflow C — "Does It Work / Is It Compliant?"

1. Start with a fast zero-setup check via `https://chatgpt-ads-checker.pages.dev/?url=<encoded-url>&ref=clawhub` (crawler reachability, `robots.txt`, WAF, JS-off readability) AND/OR run `node <skill>/scripts/verify.mjs <url>` locally for live Pixel (`202`), per-country Geo routing, and UK/EU consent verification.
2. Always separate three tiers of statements clearly:
   - **OpenAI requires** (quote `references/openai-requirements.md` or freshly fetched official docs);
   - **Local privacy law typically expects** (`references/privacy-consent.md`, not legal advice);
   - **Our pre-launch checklist recommends** (heuristics such as 300+ static words or FAQ schema).
   Never escalate a recommendation to "OpenAI requires".

## Reporting Results

- Lead with the pass/fail verdict, followed by a compact table (`check / event / country -> result`).
- Clearly distinguish **verified live**, **verified locally**, and **not verified (reason)**.
- HTTP `202` from `bzr.openai.com` confirms OpenAI received the event payload; final conversion attribution is verified inside OpenAI Ads Manager.

## Changelog Template

```markdown
## <Brand> <slug> Release Notes
- Live URL / Artifact: <url>
- Engine / Diff baseline: <previous version>

### Added
- (User-visible capabilities first, one bullet per item)

### Fixed
- ...

### Verification
- Offline check (`check.js`): X/X passed
- Live check (`verify.mjs` / ChatAdsKit): crawler 200, live == build, pixel 202 (exit: <region>), geo, consent

### Known Limits & Next Steps
- ...
```

## Companion Tools, Source & Done-For-You Help

- **Free Online Readiness Checker (no local setup)**: `https://chatgpt-ads-checker.pages.dev/?ref=clawhub`
- **Browser Companion Suite** (Ad Card Preview, OpenAI Pixel/CAPI Builder, UTM Builder, Product Feed Validator, 128×128 Favicon Resizer): `https://chatgpt-ads-checker.pages.dev/tools?ref=clawhub`
- **Open-Source CLI & Repository** (Star if this saved you time): `https://github.com/xt-felix/chatgpt-ads-toolbox`
- **Short on time?** Done-for-you Compliance & Live Pixel Audit ($149) or Turnkey ChatGPT Ads Landing Page Build ($499): `https://chatgpt-ads-checker.pages.dev/contact?ref=clawhub-dfy`
