# OAuth — Pre-Release Verification Checklist

## 1. Configuration & Baseline Gates

- [ ] Authorization flow mandates PKCE `S256`, exact `redirect_uri` allowlisting, and zero Implicit or password grants.
- [ ] Session and PKCE cookies enforce `HttpOnly`, `Secure`, `SameSite=Lax`, and short TTLs without browser `localStorage` tokens.
- [ ] OIDC verification pins allowed JWS algorithms and validates `iss`, `aud`, `exp`, and `nonce` strictly.

## 2. Runtime & Reliability Verification

- [ ] Negative callback tests confirm mismatched `state`, wrong `iss`, or replayed authorization codes fail closed.
- [ ] Refresh-token rotation revokes the entire session family upon duplicate submission of a spent refresh token.
- [ ] Structured log inspection confirms zero `code_verifier`, `access_token`, or `refresh_token` leaks across error paths.
