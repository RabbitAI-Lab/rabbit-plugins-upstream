# OAuth — Detailed Architecture Guide (TypeScript / OAuth 2.1 Authorization Code + PKCE (S256) & OIDC)

## 1. Mandatory PKCE (S256), Exact Redirect Matching & Mix-Up Defense

- Use only the OAuth 2.1 Authorization Code grant with `code_challenge_method=S256` and at least 32 bytes of CSPRNG verifier entropy; never enable deprecated Implicit (`response_type=token`) or Resource Owner Password grants.
- Bind cryptographically random `state`, `nonce`, and `code_verifier` values to short-lived `HttpOnly; Secure; SameSite=Lax` cookies (or server session store) and verify `state` with constant-time comparison (`timingSafeEqual`).
- Enforce exact byte-for-byte `redirect_uri` allowlists with no wildcard subdomains or open-redirect query parameters, and validate the RFC 9207 `iss` callback parameter when using multiple identity providers.
- Consume authorization codes strictly once on the backend token endpoint over TLS with explicit request timeouts, and never place access tokens, refresh tokens, or authorization codes in URL fragments or browser `localStorage`.
- Reject `alg: none` and asymmetric/symmetric confusion when verifying OIDC ID tokens by pinning expected JWS algorithms (`RS256`, `ES256`, `EdDSA`) against the issuer's discovered `jwks_uri`.

## 2. Short-Lived Access Tokens, Refresh Rotation & Revocation Hygiene

- Keep JWT access tokens short-lived (5-15 minutes), scoped to minimal least-privilege permissions, and bound to a single intended audience (`aud`) checked on every API gateway boundary.
- Implement refresh-token rotation on every renewal and revoke the entire token family immediately if a previously rotated refresh token is replayed.
- Strip `Authorization` headers, `code_verifier`, and raw token payloads from application logs, traces, and error telemetry before serialization.
- Cache issuer JWKS responses with bounded TTLs and support single-flight key refresh on unknown `kid` headers so key rotations succeed without thundering-herd spikes.
- Invoke the provider's RFC 7009 revocation endpoint and clear server session state atomically on logout, password reset, or privilege downgrade.
