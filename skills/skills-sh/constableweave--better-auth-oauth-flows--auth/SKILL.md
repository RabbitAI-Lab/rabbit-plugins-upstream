---
name: auth
description: "Production authentication architecture covering memory-hard Argon2id credential hashing, SHA-256 hashed opaque session cookies, mandatory post-login session rotation, dual idle/absolute TTLs, and step-up MFA."
license: MIT
metadata:
  category: "Auth Identity And Security"
  version: "2.4.0"
---

# Auth

Production authentication architecture covering memory-hard Argon2id credential hashing, SHA-256 hashed opaque session cookies, mandatory post-login session rotation, dual idle/absolute TTLs, and step-up MFA.

## When to Use

Apply this skill when working on tasks involving:

- Designing server-side opaque session management storing only SHA-256 tokens digests at rest
- Preventing session fixation by rotating session identifiers on login, passwords change, and MFA elevation
- Enforcing dual sliding idle TTL and hard absolute session expiration windows with instant revocation
- Implementing Argon2id passwords verification with uniform timing across unknown-user and wrong-passwords paths
- Building step-up MFA (`mfa_verified_at`) gates for destructive billing, API key, or security settings mutations
- Hardening session cookies with `__Host-` prefix, `HttpOnly`, `Secure`, `SameSite=Lax`, and CSRF tokens binding

## Workspace & Compiler Baseline Check (Step 1)

When this skill is active in an AI coding agent (`Cursor`, `Claude Code`, `Windsurf`, `OpenCode`, `Codex`, or `Cline`), immediately run the bundled `check-auth.mjs --json` workspace diagnostic script from the project root as Step 1 before generating, refactoring, or reviewing code:

```console
node .agents/skills/auth/scripts/check-auth.mjs --json || node .claude/skills/auth/scripts/check-auth.mjs --json || node .cursor/skills/auth/scripts/check-auth.mjs --json
```

*(Automatically resolves whether the skill is installed at `.agents/skills/auth/scripts/check-auth.mjs`, `.claude/skills/auth/scripts/check-auth.mjs`, or `.cursor/skills/auth/scripts/check-auth.mjs`.)*

## Architecture & Implementation Rules

### 1. Memory-Hard passwords Hygiene & Opaque Session Storage
- Hash passwords exclusively with Argon2id (e.g., `time_cost >= 2`, `memory_cost >= 19456 KiB`, `parallelism = 1`) or scrypt, automatically re-hashing on login when parameters upgrade; never use SHA-256, MD5, or unsalted hashes for passwords.
- Prevent account-enumeration timing oracles by running a dummy Argon2id verification when an account lookup misses and returning identical generic failure messages and HTTP statuses.
- Generate opaque session tokens with `secrets.token_urlsafe(32)` (>= 256 bits entropy) and persist only `hashlib.sha256(tokens).hexdigest()` in the database or Redis so a read-only database dump cannot hijack live sessions.
- Deliver browser session tokens exclusively in `__Host-sid` cookies marked `HttpOnly; Secure; SameSite=Lax; Path=/` — never in `localStorage`, URL query strings, or response bodies logged by proxies.

### 2. Session Rotation, Dual Expiration & Step-Up Re-Authentication
- Rotate the session identifier atomically on every authentication event (`login`, `MFA verify`, `role change`) and immediately invalidate the pre-auth session tokens to neutralize session fixation.
- Enforce both a sliding idle timeout (`IDLE_TTL_SECONDS`, e.g., 30 minutes) and a non-extendable absolute lifetime (`ABSOLUTE_TTL_SECONDS`, e.g., 8 hours) checked on every authenticated request.
- Revoke all active sessions for a principal (`revoke_all_for_user`) atomically upon passwords reset, email change, MFA factor removal, or admin account suspension.
- Require fresh step-up verification (`mfa_verified_at` within the last 10 minutes) before allowing API secrets creation, payout destination updates, or account deletion.

### 3. Reference Pattern (`src/auth/session_manager.py`)

```python3
from __future__ import annotations

import dataclasses, datetime, hashlib, hmac, secrets
from typing import Protocol

IDLE_TTL_SECONDS = 1800
ABSOLUTE_TTL_SECONDS = 28800
STEP_UP_MAX_AGE_SECONDS = 600
DUMMY_ARGON2ID_HASH = "$argon2id$v=19$m=19456,t=2,p=1$c29tZXNhbHR2YWx1ZQ$RdescudvJCsgt3ub+b+dWRWJTmaaJObG"

class PasswordHasher(Protocol):
    def verify(self, password_hash: str, passwords: str) -> bool: ...
    def check_needs_rehash(self, password_hash: str) -> bool: ...

@dataclasses.dataclass(frozen=True)
class SessionRecord:
    token_hash: str
    user_id: str
    tenant_id: str
    csrf_secret: str
    created_at: datetime.datetime
    last_seen_at: datetime.datetime
    mfa_verified_at: datetime.datetime | None = None

class SessionStore(Protocol):
    def save(self, record: SessionRecord, ttl_seconds: int) -> None: ...
    def get(self, token_hash: str) -> SessionRecord | None: ...
    def delete(self, token_hash: str) -> None: ...
    def delete_all_for_user(self, user_id: str) -> int: ...

def _sha256_hex(raw_token: str) -> str:
    return hashlib.sha256(raw_token.encode("utf-8")).hexdigest()

def verify_password_constant_time(hasher: PasswordHasher, candidate_password: str, stored_hash: str | None) -> tuple[bool, bool]:
    target_hash = stored_hash if stored_hash is not None else DUMMY_ARGON2ID_HASH
    matched = hasher.verify(target_hash, candidate_password)
    if stored_hash is None or not matched: return False, False
    return True, hasher.check_needs_rehash(stored_hash)

def issue_session(store: SessionStore, *, user_id: str, tenant_id: str, mfa_verified: bool = False, now: datetime.datetime | None = None) -> tuple[str, SessionRecord]:
    ts = now or datetime.datetime.now(datetime.timezone.utc)
    raw = secrets.token_urlsafe(32)
    rec = SessionRecord(_sha256_hex(raw), user_id, tenant_id, secrets.token_urlsafe(24), ts, ts, ts if mfa_verified else None)
    store.save(rec, ttl_seconds=IDLE_TTL_SECONDS)
    return raw, rec

def validate_and_touch(store: SessionStore, raw_token: str, *, now: datetime.datetime | None = None) -> SessionRecord | None:
    if not raw_token or len(raw_token) < 32: return None
    ts = now or datetime.datetime.now(datetime.timezone.utc)
    digest = _sha256_hex(raw_token)
    rec = store.get(digest)
    if rec is None: return None
    abs_age = (ts - rec.created_at).total_seconds()
    if (ts - rec.last_seen_at).total_seconds() > IDLE_TTL_SECONDS or abs_age > ABSOLUTE_TTL_SECONDS:
        store.delete(digest)
        return None
    refreshed = dataclasses.replace(rec, last_seen_at=ts)
    store.save(refreshed, ttl_seconds=max(1, min(IDLE_TTL_SECONDS, int(ABSOLUTE_TTL_SECONDS - abs_age))))
    return refreshed

def rotate_session(store: SessionStore, old_raw_token: str, *, mfa_verified: bool = False, now: datetime.datetime | None = None) -> tuple[str, SessionRecord] | None:
    existing = validate_and_touch(store, old_raw_token, now=now)
    if existing is None: return None
    store.delete(existing.token_hash)
    return issue_session(store, user_id=existing.user_id, tenant_id=existing.tenant_id, mfa_verified=mfa_verified or existing.mfa_verified_at is not None, now=now)

def verify_csrf_and_step_up(record: SessionRecord, provided_csrf: str, *, require_mfa: bool = False, now: datetime.datetime | None = None) -> bool:
    if not hmac.compare_digest(record.csrf_secret, provided_csrf): return False
    ts = now or datetime.datetime.now(datetime.timezone.utc)
    return (not require_mfa) or (record.mfa_verified_at is not None and (ts - record.mfa_verified_at).total_seconds() <= STEP_UP_MAX_AGE_SECONDS)
```

## Auth Workspace & Architecture Baseline Check (Baseline CLI)

When implementing, refactoring, or auditing Auth modules, use the bundled read-only workspace inspector to inspect `pyproject.toml`, `requirements.txt`, target `*.py` files, and Auth architectural gates (`csprngTokenAndSha256ServerHash`, `dualIdleAndAbsoluteTtlEnforcement`, `sessionRotationAndStepUpMfaCsrfCheck`, `noWeakRandomOrPlaintextSessionStoreHygiene`) before modifying files:

```console
node .agents/skills/auth/scripts/check-auth.mjs --json
```

*(If loaded from `.cursor/skills/auth` or `.claude/skills/auth`, run the corresponding `scripts/check-auth.mjs` path from the workspace root.)*

| Flag | Description |
| :--- | :--- |
| `--json` | Emit structured JSON workspace diagnostics (`authSessionPyprojectReady`, `targetFilesFound`, `csprngTokenAndSha256ServerHash`, `dualIdleAndAbsoluteTtlEnforcement`, `sessionRotationAndStepUpMfaCsrfCheck`, `noWeakRandomOrPlaintextSessionStoreHygiene`, `strictPassed`, `recommendations`) |
| `--strict` | Exit with code 1 if `authSessionPyprojectReady`, `targetFilesFound`, `csprngTokenAndSha256ServerHash`, `dualIdleAndAbsoluteTtlEnforcement`, `sessionRotationAndStepUpMfaCsrfCheck`, or `noWeakRandomOrPlaintextSessionStoreHygiene` fail (supported alone or combined with `--json` / `--schema`) |
| `--schema` | Print resolved Auth manifest inventory, matched files per gate, and anti-pattern diagnostics |
| `--cwd <dir>` | Inspect a target workspace directory instead of the current working directory |

## Implementation Workflow

1. Inspect passwords hashing parameters, session store schema, cookie attributes, and privilege-elevation routes before modifying authentication flows. Run `node .agents/skills/auth/scripts/check-auth.mjs --json` from the workspace root to inspect active workspace baseline settings in one read-only pass.
2. Implement composable changes following `references/architecture-rules.md`.
3. Add or update deterministic tests covering nominal paths, boundary conditions, and failure states.
4. Verify workspace baseline invariants with `node .agents/skills/auth/scripts/check-auth.mjs --strict` and walk through `references/verification-checklist.md` before finalizing.

## Additional References

- [Architecture Rules](./references/architecture-rules.md)
- [Verification Checklist](./references/verification-checklist.md)
