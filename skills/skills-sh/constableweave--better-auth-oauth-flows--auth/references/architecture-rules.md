# Auth — Detailed Architecture Guide (Python / Argon2id Password Hashing, SHA-256 Opaque Sessions & Step-Up MFA)

## 1. Memory-Hard Password Hygiene & Opaque Session Storage

- Hash passwords exclusively with Argon2id (e.g., `time_cost >= 2`, `memory_cost >= 19456 KiB`, `parallelism = 1`) or scrypt, automatically re-hashing on login when parameters upgrade; never use SHA-256, MD5, or unsalted hashes for passwords.
- Prevent account-enumeration timing oracles by running a dummy Argon2id verification when an account lookup misses and returning identical generic failure messages and HTTP statuses.
- Generate opaque session tokens with `secrets.token_urlsafe(32)` (>= 256 bits entropy) and persist only `hashlib.sha256(token).hexdigest()` in the database or Redis so a read-only database dump cannot hijack live sessions.
- Deliver browser session tokens exclusively in `__Host-sid` cookies marked `HttpOnly; Secure; SameSite=Lax; Path=/` — never in `localStorage`, URL query strings, or response bodies logged by proxies.
- Normalize and length-bound password inputs (allowing full Unicode passphrases up to 128+ characters without silent truncation bugs like legacy 72-byte bcrypt limits).
- Pair cookie-authenticated state-changing endpoints with CSRF protection using `Sec-Fetch-Site` origin verification and session-bound synchronizer tokens compared via `hmac.compare_digest`.
- Apply layered rate limiting per normalized account identifier and client subnet with exponential backoff on failed logins and MFA code attempts.

## 2. Session Rotation, Dual Expiration & Step-Up Re-Authentication

- Rotate the session identifier atomically on every authentication event (`login`, `MFA verify`, `role change`) and immediately invalidate the pre-auth session token to neutralize session fixation.
- Enforce both a sliding idle timeout (`IDLE_TTL_SECONDS`, e.g., 30 minutes) and a non-extendable absolute lifetime (`ABSOLUTE_TTL_SECONDS`, e.g., 8 hours) checked on every authenticated request.
- Revoke all active sessions for a principal (`revoke_all_for_user`) atomically upon password reset, email change, MFA factor removal, or admin account suspension.
- Require fresh step-up verification (`mfa_verified_at` within the last 10 minutes) before allowing API secret creation, payout destination updates, or account deletion.
- Emit structured security audit events (`login_success`, `login_failed`, `session_rotated`, `mfa_step_up`, `sessions_revoked`) containing principal ID, session hash prefix, and reason code — never raw tokens or passwords.
- Keep authorization decisions (RBAC/ABAC) backed by freshly queried or short-TTL invalidated role state so revoked admin permissions take effect within seconds rather than waiting for token expiry.
- Design logout as a `POST` endpoint (never `GET`) that deletes the server session record and clears the `__Host-sid` cookie with `Max-Age=0`.
