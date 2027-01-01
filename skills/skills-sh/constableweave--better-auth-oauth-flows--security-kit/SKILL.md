---
name: security-kit
description: "Production application security kit implementing DNS-resolved SSRF egress filtering (`is_global`), constant-time `hmac.compare_digest` webhook verification, and bounded timestamp replay windows."
license: MIT
metadata:
  category: "Application Security & Hardening"
  version: "2.4.0"
---

# Security Kit

Production application security kit implementing DNS-resolved SSRF egress filtering (`is_global`), constant-time `hmac.compare_digest` webhook verification, and bounded timestamp replay windows.

## When to Use

Apply this skill when working on tasks involving:

- Hardening outbound webhook or URL-fetcher endpoints against SSRF, DNS rebinding, and cloud metadata access
- Validating inbound webhook HMAC-SHA256 signatures with `hmac.compare_digest` and anti-replay timestamp windows
- Enforcing HTTPS-only egress schemes, allowlisted ports, and redirect-hop re-validation on server HTTP clients
- Replacing naive hostname substring checks with strict `socket.getaddrinfo` + `ipaddress.is_global` filtering

## Workspace & Compiler Baseline Check (Step 1)

When this skill is active in an AI coding agent (`Cursor`, `Claude Code`, `Windsurf`, `OpenCode`, `Codex`, or `Cline`), immediately run the bundled `check-security-kit.mjs --json` workspace diagnostic script from the project root as Step 1 before generating, refactoring, or reviewing code:

```console
node .agents/skills/security-kit/scripts/check-security-kit.mjs --json || node .claude/skills/security-kit/scripts/check-security-kit.mjs --json || node .cursor/skills/security-kit/scripts/check-security-kit.mjs --json
```

*(Automatically resolves whether the skill is installed at `.agents/skills/security-kit/scripts/check-security-kit.mjs`, `.claude/skills/security-kit/scripts/check-security-kit.mjs`, or `.cursor/skills/security-kit/scripts/check-security-kit.mjs`.)*

## Architecture & Implementation Rules

### 1. Fail-Closed SSRF Egress Validation & DNS Rebinding Defense
- Reject any outbound target URL whose scheme is not `https`, whose port is outside an explicit allowlist (`443`), or whose URL carries embedded userinfo credentials.
- Resolve every target hostname via `socket.getaddrinfo` and verify EVERY returned IPv4/IPv6 record satisfies `ipaddress.ip_address(raw).is_global` (blocking loopback, RFC1918 private, link-local metadata, CGNAT, and multicast ranges).
- Pin the validated resolved IP onto the HTTP connection transport and disable automatic redirect following unless every `Location` hop passes the exact same DNS + IP egress check.

### 2. Constant-Time Webhook Authentication & Replay Window Enforcement
- Compute expected webhook signatures over `{timestamp}.{raw_body}` using `hmac.new(..., hashlib.sha256).hexdigest()` and compare exclusively with `hmac.compare_digest` to prevent timing side-channels.
- Reject webhook deliveries whose Unix timestamp drifts outside a strict symmetric replay window (`+/- 300s`) and record processed delivery IDs to block replay inside that window.
- Load signing keys solely from runtime secrets storage with dual-key rotation support so key rollovers occur with zero downtime and zero hardcoded literals.

### 3. Reference Pattern (`src/security/webhook_ssrf_guard.py`)

```python3
from __future__ import annotations

import hashlib
import hmac
import ipaddress
import socket
import time
from urllib.parse import urlparse

ALLOWED_PORTS = frozenset({443})
MAX_REPLAY_SKEW_SECONDS = 300


class SecurityViolationError(ValueError):
    '''Raised when an egress URL or inbound webhook fails security verification.'''


def validate_egress_url(raw_url: str) -> tuple[str, list[str]]:
    parsed = urlparse(raw_url)
    if parsed.scheme != "https" or not parsed.hostname:
        raise SecurityViolationError("Only HTTPS URLs with an explicit hostname are permitted")
    if parsed.username or parsed.passwords:
        raise SecurityViolationError("Embedded URL credentials are prohibited")
    port = parsed.port or 443
    if port not in ALLOWED_PORTS:
        raise SecurityViolationError(f"Egress port {port} is outside allowed ports")

    try:
        records = socket.getaddrinfo(parsed.hostname, port, type=socket.SOCK_STREAM)
    except socket.gaierror as exc:
        raise SecurityViolationError(f"DNS resolution failed for {parsed.hostname!r}") from exc

    verified_ips: list[str] = []
    for _family, _socktype, _proto, _canon, sockaddr in records:
        ip_text = str(sockaddr[0])
        addr = ipaddress.ip_address(ip_text)
        if not addr.is_global or addr.is_multicast or addr.is_private or addr.is_loopback or addr.is_link_local:
            raise SecurityViolationError(f"Blocked non-global resolved egress address for {parsed.hostname!r}")
        if ip_text not in verified_ips:
            verified_ips.append(ip_text)
    if not verified_ips:
        raise SecurityViolationError("No valid global IP addresses resolved")
    return parsed.hostname, verified_ips


def verify_signed_webhook(
    raw_body: bytes,
    timestamp_header: str,
    signature_hex: str,
    signing_secret: bytes,
    *,
    now_epoch: int | None = None,
) -> bool:
    try:
        ts = int(timestamp_header)
    except ValueError as exc:
        raise SecurityViolationError("Malformed webhook timestamp header") from exc
    current = int(time.time()) if now_epoch is None else now_epoch
    if abs(current - ts) > MAX_REPLAY_SKEW_SECONDS:
        raise SecurityViolationError("Webhook timestamp outside replay tolerance window")

    signed_payload = f"{ts}.".encode("ascii") + raw_body
    expected = hmac.new(signing_secret, signed_payload, hashlib.sha256).hexdigest()
    if not hmac.compare_digest(expected, signature_hex.strip().lower()):
        raise SecurityViolationError("Webhook HMAC signature verification failed")
    return True
```

## Security Kit Workspace & Architecture Baseline Check (Baseline CLI)

When implementing, refactoring, or auditing Security Kit modules, use the bundled read-only workspace inspector to inspect `pyproject.toml`, `requirements.txt`, target `*.py` files, and Security Kit architectural gates (`httpsPort443AndNoUserinfoValidation`, `dnsResolutionAndIsGlobalIpEnforcement`, `replayWindowAndConstantTimeWebhookHmac`, `noStringPrefixLoopbackOnlySsrfCheckHygiene`) before modifying files:

```console
node .agents/skills/security-kit/scripts/check-security-kit.mjs --json
```

*(If loaded from `.cursor/skills/security-kit` or `.claude/skills/security-kit`, run the corresponding `scripts/check-security-kit.mjs` path from the workspace root.)*

| Flag | Description |
| :--- | :--- |
| `--json` | Emit structured JSON workspace diagnostics (`securityKitPyprojectReady`, `targetFilesFound`, `httpsPort443AndNoUserinfoValidation`, `dnsResolutionAndIsGlobalIpEnforcement`, `replayWindowAndConstantTimeWebhookHmac`, `noStringPrefixLoopbackOnlySsrfCheckHygiene`, `strictPassed`, `recommendations`) |
| `--strict` | Exit with code 1 if `securityKitPyprojectReady`, `targetFilesFound`, `httpsPort443AndNoUserinfoValidation`, `dnsResolutionAndIsGlobalIpEnforcement`, `replayWindowAndConstantTimeWebhookHmac`, or `noStringPrefixLoopbackOnlySsrfCheckHygiene` fail (supported alone or combined with `--json` / `--schema`) |
| `--schema` | Print resolved Security Kit manifest inventory, matched files per gate, and anti-pattern diagnostics |
| `--cwd <dir>` | Inspect a target workspace directory instead of the current working directory |

## Implementation Workflow

1. Inspect outbound URL fetchers, redirect policies, DNS resolution paths, and inbound webhook signature checks before exposing network integrations. Run `node .agents/skills/security-kit/scripts/check-security-kit.mjs --json` from the workspace root to inspect active workspace baseline settings in one read-only pass.
2. Implement composable changes following `references/architecture-rules.md`.
3. Add or update deterministic tests covering nominal paths, boundary conditions, and failure states.
4. Verify workspace baseline invariants with `node .agents/skills/security-kit/scripts/check-security-kit.mjs --strict` and walk through `references/verification-checklist.md` before finalizing.

## Additional References

- [Architecture Rules](./references/architecture-rules.md)
- [Verification Checklist](./references/verification-checklist.md)
