# Auth — Pre-Release Verification Checklist

## 1. Configuration & Baseline Gates

- [ ] Password verification uses Argon2id with memory-hard parameters and constant-time dummy verification for unknown principals.
- [ ] Opaque session tokens have >= 256 bits CSPRNG entropy (`secrets.token_urlsafe(32)`) and only SHA-256 hashes are stored server-side.
- [ ] Session cookies enforce `__Host-` naming, `HttpOnly`, `Secure`, `SameSite=Lax`, and `Path=/`.
- [ ] Both `IDLE_TTL_SECONDS` and non-extendable `ABSOLUTE_TTL_SECONDS` bounds are enforced on every validation check.
- [ ] Sensitive account and billing routes verify CSRF tokens via `hmac.compare_digest` and recent `mfa_verified_at` step-up freshness.

## 2. Runtime & Reliability Verification

- [ ] Session-fixation test proves `rotate_session` invalidates the previous token immediately while preserving principal identity.
- [ ] Expiration test confirms sessions terminate cleanly after `IDLE_TTL_SECONDS` inactivity or `ABSOLUTE_TTL_SECONDS` total lifetime.
- [ ] Password-reset and admin-suspension flows invoke `delete_all_for_user` and reject all prior cookies on the next request.
