# Netlify — Detailed Architecture Guide (Netlify / `netlify.toml`, Context-Scoped Builds, Edge Functions, Rewrites & Security Headers)

## 1. Declarative `netlify.toml` Contexts & Redirect Precedence

- Keep build commands, publish directories, Node versions, redirects, and headers version-controlled inside `netlify.toml` instead of ad-hoc dashboard settings that drift across branches.
- Separate `[context.production]`, `[context.deploy-preview]`, and `[context.branch-deploy]` variables explicitly, and attach `X-Robots-Tag: noindex, nofollow` to non-production contexts.
- Order specific API proxy rules (`status = 200`, `force = true`) above catch-all SPA fallback rewrites (`from = "/*"`) so missing API paths never silently serve `index.html`.
- Use `node_bundler = "esbuild"` under `[functions]` and list only genuine native packages in `external_node_modules` to keep serverless cold starts minimal.
- Set explicit `ignore` build commands on monorepos so unrelated docs edits skip redundant site rebuilds.

## 2. Edge Caching, Security Headers & Atomic Deploy Verification

- Apply `Cache-Control: public, max-age=31536000, immutable` strictly to content-hashed `/assets/*` bundles while keeping HTML entry documents at `public, max-age=0, must-revalidate`.
- Ship hardened `[[headers]]` blocks (`Strict-Transport-Security`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy`) globally across all routes.
- Keep Edge Functions lightweight and latency-sensitive (geolocation routing, auth cookie checks, A/B bucketing) while delegating heavy compute or database pools to backend services.
- Verify custom production domains, redirect rules, and response headers against live Deploy Previews prior to atomic production publish.
- Never commit personal Netlify tokens or raw API keys into `netlify.toml`; bind secrets solely through context-scoped environment variables.
