# Netlify — Pre-Release Verification Checklist

## 1. Configuration & Baseline Gates

- [ ] Build command, Node version, publish directory, redirects, and security headers live in version-controlled `netlify.toml`.
- [ ] API proxy redirects sit ahead of SPA fallback rules and never mask missing `/api/*` routes with HTML documents.
- [ ] Immutable long-lived caching applies solely to content-hashed `/assets/*` files while HTML documents revalidate.

## 2. Runtime & Reliability Verification

- [ ] `netlify build` and local `netlify dev` serve Edge Functions, proxy rewrites, and security headers without warning.
- [ ] Production response headers verify HSTS, `X-Content-Type-Options: nosniff`, and exact `Cache-Control` separation.
- [ ] Deploy Previews isolate staging API origins cleanly without leaking production credentials or search indexing.
