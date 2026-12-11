# Deploying ChatGPT Ads Static Landing Pages

Every page builds into a self-contained static directory at `dist/<slug>/` (`index.html`, `robots.txt`, `sitemap.xml`, `assets/*`). It has zero runtime server dependencies and deploys cleanly to any static host.

## Recommended Hosting Options

### 1. Cloudflare Pages (recommended, free global CDN)
1. First deploy (if you do not yet know the assigned public URL):
   ```bash
   node scripts/build.js
   npx wrangler pages deploy dist/<slug> --project-name <project-name>
   ```
2. Copy the assigned HTTPS root URL (for example `https://<project-name>.pages.dev/` or your custom domain, with a trailing slash) into `pages/<slug>/page.json` under `"url"`.
3. Rebuild, verify all 26 offline checks pass with no placeholders, and redeploy:
   ```bash
   node scripts/build.js && node scripts/check.js <slug>
   npx wrangler pages deploy dist/<slug> --project-name <project-name>
   ```
4. **WAF check**: If using a custom domain behind Cloudflare Proxy, ensure Bot Fight Mode / Managed Rules do not challenge `OAI-AdsBot` (see `https://chatgpt-ads-checker.pages.dev/guides/cloudflare-waf-oai-adsbot?ref=clawhub`).

### 2. Vercel
```bash
node scripts/build.js
npx vercel deploy dist/<slug> --prod
```
Backfill `"url"` in `pages/<slug>/page.json`, run `node scripts/build.js && node scripts/check.js <slug>`, and run `npx vercel deploy dist/<slug> --prod` once more.

### 3. Netlify
```bash
node scripts/build.js
npx netlify deploy --prod --dir=dist/<slug>
```
Backfill `"url"`, run `node scripts/build.js && node scripts/check.js <slug>`, and deploy final production assets.

### 4. Static ZIP Upload (`scripts/package.js`)
Use this for any drag-and-drop static hosting panel or CDN bucket:
- `package.js` zips the *contents* of `dist/<slug>/` directly (never wrapping an outer folder) and strips `__MACOSX/` and dotfiles.
- Output path: `out/<slug>-<yyyymmdd-hhmm>.zip` (UTC timestamp).
- First deploy (before `"url"` is known): `node scripts/package.js <slug> --force` → upload zip with `index.html` as entry and public access enabled (no password gate, or `OAI-AdsBot` fails review) → backfill `"url"` in `page.json` → run `node scripts/package.js <slug>` (must pass without `--force`) → upload the newest zip.

**Why URL backfill matters:** `"url"` populates `<link rel="canonical">`, `og:image`, `robots.txt` (`Sitemap:`), and `sitemap.xml`. Always re-run `build.js` + `check.js` after setting `"url"`, and always verify live files match `dist/<slug>` with `verify.mjs <url> --dist dist/<slug>`.

## Post-Deploy Verification Checklist
1. **Zero-setup cloud crawler check**: `https://chatgpt-ads-checker.pages.dev/?url=<encoded-url>&ref=clawhub`
2. **Full Chrome check (live == build, Pixel 202, Geo, Consent)**:
   ```bash
   node <skill>/scripts/verify.mjs https://<your-live-url>/ --dist dist/<slug>
   ```

---

## Optional: Custom Open-API Hosting (`scripts/publish.mjs`)

For teams operating a compatible private site-hosting API, `scripts/publish.mjs` supports device-code authentication, direct upload, and async landing-page audits when `BV_API_BASE` and `BV_APP_ID` (or `--api-base` / `--app-id`) are explicitly configured:

- `publish.mjs login` — device-code login saving an API key to `~/.config/chatgpt-ads-landing/credentials.json` (`0600`).
- `publish.mjs ship <repo> <slug>` — creates/updates a site, backfills `"url"` and `"deploy.siteId"`, redeploys, and runs the platform audit.
- `publish.mjs deploy <repo> <slug> --remark "..."` — deploys a new version (`--dry-run` previews first).
- `publish.mjs audit <url> --countries US,GB` — runs the remote 6-dimension audit (note: remote audits do not test live Pixel delivery, Geo routing, or consent ordering — always run `verify.mjs`).

No API endpoint or app ID is configured by default. Everything else in this skill works completely independently of `publish.mjs`.
