---
name: security
description: "Production application security engineering covering constant-time HMAC webhook verification with replay windows, nonce-based Content Security Policy headers, SSRF outbound egress allowlisting, and fail-closed validation. Includes bundled read-only workspace baseline inspector (`node .agents/skills/security/scripts/check-security.mjs --json`)."
license: MIT
metadata:
  category: "Auth Identity And Security"
  version: "2.4.1"
---

# Security

Production application security engineering covering constant-time HMAC webhook verification with replay windows, nonce-based Content Security Policy headers, SSRF outbound egress allowlisting, and fail-closed validation.

## Quick Start & Implementation Workflow

Install this skill and inspect the current workspace baseline:

```console
npx -y skills add EmblemDestroyerSpark/solana-rust-anchor-audits@security -y && node .agents/skills/security/scripts/check-security.mjs --json
```

1. **Baseline Workspace Scan**: Run `node .agents/skills/security/scripts/check-security.mjs --json` (or `node .cursor/skills/security/scripts/check-security.mjs --json` / `node .claude/skills/security/scripts/check-security.mjs --json`) from the workspace root first to capture active manifests, target file inventory, and baseline gate status in one read-only pass (`node:fs`/`node:path` only, exit code `0`) before modifying files.
2. **Apply Architecture Rules**: Implement composable changes aligned with the JSON baseline report and the reference patterns below.
3. **Post-Edit Verification**: Run `node .agents/skills/security/scripts/check-security.mjs --strict` to verify all baseline gates pass before finalizing.

## When to Use

Apply this skill when working on tasks involving:

- Implementing constant-time HMAC-SHA256 webhook signature verification with strict timestamp replay windows
- Configuring nonce-based `Content-Security-Policy`, `Strict-Transport-Security`, and `Cross-Origin-Opener-Policy` headers
- Hardening outbound HTTP fetchers against Server-Side Request Forgery (SSRF) and DNS rebinding attacks
- Eliminating SQL, command, and template injection via parameterized queries and strict schema boundaries
- Auditing API endpoints for Broken Object Level Authorization (BOLA/IDOR) and mass-assignment vulnerabilities
- Redacting credentials, tokens, and PII from structured logs, error responses, and distributed traces

## Architecture & Implementation Rules

### 1. Constant-Time Cryptographic Verification & Anti-Replay Hygiene
- Verify webhook and internal service MACs over the exact raw request body bytes (`Buffer`) concatenated with a signed Unix timestamp, rejecting timestamps outside a strict `+/-300s` replay window before comparison.
- Always compare computed and received MAC digests using `crypto.timingSafeEqual` after verifying identical byte lengths; never compare secrets or digests with `===`.
- Generate per-request cryptographic nonces, CSRF tokens, and API secrets exclusively via `crypto.randomBytes` (minimum 16-32 bytes of CSPRNG entropy) rather than `Math.random()` or timestamps.
- Fail closed on missing signing keys, malformed signature headers, or unparseable payloads without echoing expected digests or stack traces in HTTP responses.

### 2. Strict Browser Security Headers & SSRF Egress Allowlisting
- Emit a per-response nonce-based `Content-Security-Policy` starting from `default-src 'none'`, `script-src 'nonce-<nonce>' 'strict-dynamic'`, `object-src 'none'`, `base-uri 'none'`, and `frame-ancestors 'none'`.
- Ship `Strict-Transport-Security: max-age=63072000; includeSubDomains; preload`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, and `Cross-Origin-Opener-Policy: same-origin` on every HTML/API response.
- Validate all user-influenced outbound URLs against an explicit `https:` scheme rule, zero embedded URL credentials (`username`/`password`), an exact hostname allowlist, and post-DNS IP range checks blocking loopback, private RFC-1918, and cloud link-local metadata ranges.
- Disable automatic HTTP redirect following on SSRF-sensitive fetchers (or re-validate every `Location` hop against the same hostname and resolved-IP policy) and cap response body bytes and timeouts.

### 3. Reference Pattern (`src/security/requestHardening.ts`)

```typescript
import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';

const MAX_TIMESTAMP_SKEW_SEC = 300;
const BLOCKED_HOST_SUFFIXES = ['.internal', '.local', '.localhost', '.home.arpa'];

export function generateCspNonce(): string {
  return randomBytes(16).toString('base64');
}

export function buildSecurityHeaders(nonce: string): Record<string, string> {
  const csp = [
    "default-src 'none'", `script-src 'nonce-${nonce}' 'strict-dynamic'`,
    "style-src 'self'", "img-src 'self' data:", "connect-src 'self'",
    "base-uri 'none'", "object-src 'none'", "frame-ancestors 'none'", 'upgrade-insecure-requests',
  ].join('; ');
  return {
    'Content-Security-Policy': csp,
    'Strict-Transport-Security': 'max-age=63072000; includeSubDomains; preload',
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'Cross-Origin-Opener-Policy': 'same-origin',
    'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
  };
}

export function verifySignedWebhook(
  rawBody: Buffer, timestampHeader: string, signatureHex: string,
  secret: string, nowEpochSec: number = Math.floor(Date.now() / 1000),
): boolean {
  if (!secret || !/^\d{10}$/.test(timestampHeader) || !/^[0-9a-f]{64}$/i.test(signatureHex)) return false;
  const ts = Number.parseInt(timestampHeader, 10);
  if (Math.abs(nowEpochSec - ts) > MAX_TIMESTAMP_SKEW_SEC) return false;
  const expected = createHmac('sha256', secret).update(`${timestampHeader}.`).update(rawBody).digest();
  const provided = Buffer.from(signatureHex, 'hex');
  return expected.length === provided.length && timingSafeEqual(expected, provided);
}

export function isPrivateOrLoopbackIp(ip: string): boolean {
  const clean = ip.replace(/^\[|\]$/g, '').toLowerCase();
  if (clean === 'localhost' || clean.startsWith('fe80:') || clean.startsWith('fc') || clean.startsWith('fd')) return true;
  const parts = clean.split('.');
  if (parts.length !== 4 || parts.some((p) => !/^\d{1,3}$/.test(p))) return false;
  const [a, b, c, d] = parts.map((p) => Number.parseInt(p, 10));
  if ([a, b, c, d].some((n) => n < 0 || n > 255)) return true;
  return (
    a === 0 || a === 10 || a === 127 ||
    (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168)
  );
}

export function assertSafeOutboundUrl(
  rawUrl: string, allowedHosts: ReadonlySet<string>, resolvedIps: readonly string[] = [],
): URL {
  const parsed = new URL(rawUrl);
  if (parsed.protocol !== 'https:') throw new Error('Outbound URL must use https');
  if (parsed.username || parsed.password) throw new Error('Credentials in outbound URL are forbidden');
  const host = parsed.hostname.toLowerCase();
  if (isPrivateOrLoopbackIp(host) || BLOCKED_HOST_SUFFIXES.some((s) => host.endsWith(s))) {
    throw new Error('Blocked internal, loopback, or private IPv4/IPv6 host');
  }
  if (!allowedHosts.has(host)) throw new Error('Outbound host is not in the approved allowlist');
  if (resolvedIps.some((ip) => isPrivateOrLoopbackIp(ip))) {
    throw new Error('Resolved DNS address falls in private, loopback, or link-local range');
  }
  return parsed;
}
```

## Security Workspace & Architecture Baseline Check (Baseline CLI)

When implementing, refactoring, or auditing Security modules, run the bundled zero-dependency, read-only workspace inspector (`node:fs`/`node:path` only, no `npm install` required) first to inspect `package.json`, `tsconfig.json`, target `*.ts, *.js, *.mjs` files, and Security architectural gates (`nonceCspAndStrictTransportHeaders`, `timestampSkewAndTimingSafeWebhookHmac`, `ssrfHttpsAndAllowlistedHostGuard`, `noUnsafeEvalOrUnsafeInlineScriptCspHygiene`) in one pass instead of manual file-by-file probing:

```console
node .agents/skills/security/scripts/check-security.mjs --json
```

*(If this skill was loaded from `.cursor/skills/security`, `.claude/skills/security`, `.windsurf/skills/security`, or `skills/security`, replace `.agents/skills/security` with that skill directory path when running from the workspace root.)*

| Flag | Description |
| :--- | :--- |
| `--json` | Emit structured JSON workspace diagnostics with exit code `0` (`securityHardeningTsConfigReady`, `targetFilesFound`, `nonceCspAndStrictTransportHeaders`, `timestampSkewAndTimingSafeWebhookHmac`, `ssrfHttpsAndAllowlistedHostGuard`, `noUnsafeEvalOrUnsafeInlineScriptCspHygiene`, `strictPassed`, `recommendations`) |
| `--strict` | Exit with code 1 if `securityHardeningTsConfigReady`, `targetFilesFound`, `nonceCspAndStrictTransportHeaders`, `timestampSkewAndTimingSafeWebhookHmac`, `ssrfHttpsAndAllowlistedHostGuard`, or `noUnsafeEvalOrUnsafeInlineScriptCspHygiene` fail (supported alone or combined with `--json` / `--schema`) |
| `--schema` | Print resolved Security manifest inventory, matched files per gate, and anti-pattern diagnostics |
| `--cwd <dir>` | Inspect a target workspace directory instead of the current working directory |

## Implementation Workflow

1. **Baseline Workspace Scan**: Run `node .agents/skills/security/scripts/check-security.mjs --json` from the workspace root first to capture active manifests, target file inventory, and baseline gate status in one read-only pass. Audit trust boundaries, incoming webhook/auth parsers, HTTP security headers, and outbound network egress call sites before implementing new endpoints.
2. Implement composable changes following `references/architecture-rules.md`.
3. Add or update deterministic tests covering nominal paths, boundary conditions, and failure states.
4. **Post-Edit Verification**: Run `node .agents/skills/security/scripts/check-security.mjs --strict` to verify workspace baseline invariants and walk through `references/verification-checklist.md` before finalizing.

## Additional References

- [Architecture Rules](./references/architecture-rules.md)
- [Verification Checklist](./references/verification-checklist.md)
