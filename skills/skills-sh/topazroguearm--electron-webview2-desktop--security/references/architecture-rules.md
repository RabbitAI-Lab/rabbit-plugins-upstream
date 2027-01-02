# Security — Detailed Architecture Guide (TypeScript / Node Crypto HMAC Webhook Verification, Strict CSP Nonces & SSRF Guards)

## 1. Constant-Time Cryptographic Verification & Anti-Replay Hygiene

- Verify webhook and internal service MACs over the exact raw request body bytes (`Buffer`) concatenated with a signed Unix timestamp, rejecting timestamps outside a strict `+/-300s` replay window before comparison.
- Always compare computed and received MAC digests using `crypto.timingSafeEqual` after verifying identical byte lengths; never compare secrets or digests with `===`.
- Generate per-request cryptographic nonces, CSRF tokens, and API secrets exclusively via `crypto.randomBytes` (minimum 16-32 bytes of CSPRNG entropy) rather than `Math.random()` or timestamps.
- Fail closed on missing signing keys, malformed signature headers, or unparseable payloads without echoing expected digests or stack traces in HTTP responses.
- Support dual-key rotation windows (active + previous signing key) with constant-time checks across both so webhook secrets can rotate with zero downtime.
- Never trust `X-Forwarded-For`, `Host`, or `Origin` headers unless parsed strictly behind a known reverse proxy boundary with trusted proxy hop limits.
- Enforce tenant-scoped authorization checks (`WHERE id = $1 AND tenant_id = $2`) on every object read, update, and delete regardless of whether object IDs are UUIDs.

## 2. Strict Browser Security Headers & SSRF Egress Allowlisting

- Emit a per-response nonce-based `Content-Security-Policy` starting from `default-src 'none'`, `script-src 'nonce-<nonce>' 'strict-dynamic'`, `object-src 'none'`, `base-uri 'none'`, and `frame-ancestors 'none'`.
- Ship `Strict-Transport-Security: max-age=63072000; includeSubDomains; preload`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, and `Cross-Origin-Opener-Policy: same-origin` on every HTML/API response.
- Validate all user-influenced outbound URLs against an explicit `https:` scheme rule, zero embedded URL credentials (`username`/`password`), an exact hostname allowlist, and post-DNS IP range checks blocking loopback, private RFC-1918, and cloud link-local metadata ranges.
- Disable automatic HTTP redirect following on SSRF-sensitive fetchers (or re-validate every `Location` hop against the same hostname and resolved-IP policy) and cap response body bytes and timeouts.
- Sanitize any untrusted HTML strictly with an allowlist parser before DOM insertion, and never interpolate untrusted input into `innerHTML`, `eval`, `new Function`, or shell invocations (`exec` with `shell: true`).
- Pin third-party dependencies with lockfile integrity hashes and run automated SCA/secret scanning in CI to block leaked credentials before merge.
- Validate incoming request bodies against strict schemas that strip unknown keys so attackers cannot mass-assign privileged fields like `role`, `isAdmin`, or `planTier`.
