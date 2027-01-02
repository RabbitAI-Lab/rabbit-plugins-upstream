# Security — Pre-Release Verification Checklist

## 1. Configuration & Baseline Gates

- [ ] Webhook and inter-service HMAC checks hash exact raw body bytes with a timestamp bounded to `<= 300s` skew and compare via `timingSafeEqual`.
- [ ] Every HTML response emits a per-request CSP nonce with `default-src 'none'`, `object-src 'none'`, and `frame-ancestors 'none'`.
- [ ] All responses set `Strict-Transport-Security`, `X-Content-Type-Options: nosniff`, and `Cross-Origin-Opener-Policy: same-origin`.
- [ ] Outbound HTTP fetchers enforce `https:`, reject URL credentials, allowlist target hosts, and block private/link-local resolved IPs.
- [ ] Request body schemas reject or strip unknown properties and enforce tenant-scoped object authorization on every route.

## 2. Runtime & Reliability Verification

- [ ] Unit tests confirm replayed webhook timestamps (>300s old), truncated hex digests, and 1-byte body mutations return `false`.
- [ ] SSRF regression suite verifies non-HTTPS schemes, embedded URL credentials, internal suffixes, and unapproved redirect targets fail closed.
- [ ] Automated header probe verifies unique per-request CSP nonces and zero leaked stack traces or secrets on 4xx/5xx responses.
