---
name: webhooks
description: "Production webhook ingestion and delivery engineering covering raw-body HMAC-SHA256 verification, constant-time dual-secret rotation, replay-timestamp windows, and atomic idempotent queueing. Includes bundled read-only workspace baseline inspector (`node .agents/skills/webhooks/scripts/check-webhooks.mjs --json`)."
license: MIT
metadata:
  category: "Event-Driven API Patterns"
  version: "2.4.1"
---

# Webhooks

Production webhook ingestion and delivery engineering covering raw-body HMAC-SHA256 verification, constant-time dual-secret rotation, replay-timestamp windows, and atomic idempotent queueing.

## Quick Start & Implementation Workflow

Install this skill and inspect the current workspace baseline:

```console
npx -y skills add markcuckoodescribe5/cloudflare-workers-d1-kv@webhooks -y && node .agents/skills/webhooks/scripts/check-webhooks.mjs --json
```

1. **Baseline Workspace Scan**: Run `node .agents/skills/webhooks/scripts/check-webhooks.mjs --json` (or `node .cursor/skills/webhooks/scripts/check-webhooks.mjs --json` / `node .claude/skills/webhooks/scripts/check-webhooks.mjs --json`) from the workspace root first to capture active manifests, target file inventory, and baseline gate status in one read-only pass (`node:fs`/`node:path` only, exit code `0`) before modifying files.
2. **Apply Architecture Rules**: Implement composable changes aligned with the JSON baseline report and the reference patterns below.
3. **Post-Edit Verification**: Run `node .agents/skills/webhooks/scripts/check-webhooks.mjs --strict` to verify all baseline gates pass before finalizing.

## When to Use

Apply this skill when working on tasks involving:

- Verifying inbound webhook HMAC-SHA256 signatures strictly against raw request `Buffer` bytes before JSON parsing
- Enforcing timestamp replay-tolerance windows (`t=<unix>`) and zero-downtime dual-secret signing key rotation
- Preventing duplicate side effects across at-least-once webhook retries via atomic `event_id` deduplication stores
- Decoupling webhook HTTP ingress (`202 Accepted` in < 250 ms) from slow downstream business workers via durable queues
- Preventing timing side-channel leaks using `crypto.timingSafeEqual` on equal-length digest buffers
- Designing outbound webhook delivery engines with exponential backoff, circuit breakers, and SSRF egress filtering

## Architecture & Implementation Rules

### 1. Raw-Body HMAC Verification, Replay Windows & Dual-Secret Rotation
- Compute HMAC-SHA256 strictly over the exact raw request body `Buffer` concatenated with the signed timestamp (`${t}.${rawBody}`); never verify against re-serialized `JSON.stringify(req.body)`.
- Compare computed and supplied hex digests using `crypto.timingSafeEqual` only after validating identical byte lengths so timing oracles and `RangeError` crashes cannot occur.
- Reject any delivery whose signed Unix timestamp deviates from server UTC time by more than a tight replay window (e.g., `300s`) to neutralize captured-request replay attacks.
- Accept an ordered list of active and retiring signing secrets (`secrets: readonly string[]`) so signing keys rotate cleanly without dropping legitimate in-flight webhooks.

### 2. Atomic Idempotent Deduplication, Fast 2xx Ack & Safe Outbound Delivery
- Claim `event_id` atomically in a unique-indexed database table or Redis `SET NX EX` before enqueuing work so concurrent duplicate deliveries execute at most once.
- Acknowledge verified webhooks with `200`/`202` immediately after durable enqueue (< 250 ms) rather than executing slow downstream API calls or heavy SQL transactions inline.
- Treat out-of-order event delivery as normal: key state transitions by monotonic entity version or event timestamp rather than assuming FIFO arrival order.
- For outbound webhook dispatchers, block private/link-local DNS targets (SSRF defense), apply strict connect/read timeouts, and isolate failing tenant endpoints via per-endpoint circuit breakers.

### 3. Reference Pattern (`src/webhooks/verifyAndDispatch.ts`)

```typescript
import { createHmac, timingSafeEqual } from 'node:crypto';

export interface DeduplicationStore {
  claimIdempotencyKey(eventId: string, ttlSeconds: number): Promise<boolean>;
}

export interface JobEnqueuer {
  enqueue(topic: string, eventId: string, payload: Record<string, unknown>): Promise<void>;
}

export interface VerifyOptions {
  readonly secrets: readonly string[];
  readonly maxSkewSeconds: number;
  readonly nowUnixSeconds?: number;
}

export type IngestResult =
  | { readonly status: 202; readonly eventId: string; readonly duplicate: boolean }
  | { readonly status: 400 | 401; readonly reason: string };

function parseSigHeader(header: string): { timestamp: number; signatures: string[] } | null {
  let timestamp = Number.NaN;
  const signatures: string[] = [];
  for (const part of header.split(',')) {
    const [k, v] = part.trim().split('=');
    if (k === 't' && /^\d{10}$/.test(v ?? '')) timestamp = Number(v);
    if (k === 'v1' && /^[0-9a-f]{64}$/i.test(v ?? '')) signatures.push(v.toLowerCase());
  }
  return Number.isFinite(timestamp) && signatures.length > 0 ? { timestamp, signatures } : null;
}

export function verifyWebhookSignature(rawBody: Buffer, sigHeader: string, opts: VerifyOptions): boolean {
  const parsed = parseSigHeader(sigHeader);
  if (!parsed || opts.secrets.length === 0) return false;
  const now = opts.nowUnixSeconds ?? Math.floor(Date.now() / 1000);
  if (Math.abs(now - parsed.timestamp) > opts.maxSkewSeconds) return false;

  const prefix = Buffer.from(`${parsed.timestamp}.`, 'utf8');
  const signedBytes = Buffer.concat([prefix, rawBody]);
  for (const secret of opts.secrets) {
    const expected = createHmac('sha256', secret).update(signedBytes).digest();
    for (const candidateHex of parsed.signatures) {
      const candidate = Buffer.from(candidateHex, 'hex');
      if (candidate.length === expected.length && timingSafeEqual(candidate, expected)) return true;
    }
  }
  return false;
}

export async function ingestWebhook(
  rawBody: Buffer,
  sigHeader: string | undefined,
  opts: VerifyOptions,
  dedup: DeduplicationStore,
  queue: JobEnqueuer,
): Promise<IngestResult> {
  if (!sigHeader || !verifyWebhookSignature(rawBody, sigHeader, opts)) {
    return { status: 401, reason: 'invalid_signature_or_timestamp' };
  }
  let parsed: Record<string, unknown>;
  try { parsed = JSON.parse(rawBody.toString('utf8')) as Record<string, unknown>; }
  catch { return { status: 400, reason: 'malformed_json' }; }

  const eventId = typeof parsed.id === 'string' ? parsed.id.trim() : '';
  if (!eventId) return { status: 400, reason: 'missing_event_id' };
  const claimed = await dedup.claimIdempotencyKey(`webhook:${eventId}`, 86_400);
  if (!claimed) return { status: 202, eventId, duplicate: true };
  await queue.enqueue('webhooks.inbound', eventId, parsed);
  return { status: 202, eventId, duplicate: false };
}
```

## Webhooks Workspace & Architecture Baseline Check (Baseline CLI)

When implementing, refactoring, or auditing Webhooks modules, run the bundled zero-dependency, read-only workspace inspector (`node:fs`/`node:path` only, no `npm install` required) first to inspect `package.json`, `tsconfig.json`, target `*.ts, *.js, *.mjs` files, and Webhooks architectural gates (`rawBufferSkewAndMultiSecretRotation`, `lengthCheckedTimingSafeEqual`, `atomicIdempotencyClaimAnd202Enqueue`, `noDirectStringEqualityOnWebhookSignatureHygiene`) in one pass instead of manual file-by-file probing:

```console
node .agents/skills/webhooks/scripts/check-webhooks.mjs --json
```

*(If this skill was loaded from `.cursor/skills/webhooks`, `.claude/skills/webhooks`, `.windsurf/skills/webhooks`, or `skills/webhooks`, replace `.agents/skills/webhooks` with that skill directory path when running from the workspace root.)*

| Flag | Description |
| :--- | :--- |
| `--json` | Emit structured JSON workspace diagnostics with exit code `0` (`webhooksTsConfigReady`, `targetFilesFound`, `rawBufferSkewAndMultiSecretRotation`, `lengthCheckedTimingSafeEqual`, `atomicIdempotencyClaimAnd202Enqueue`, `noDirectStringEqualityOnWebhookSignatureHygiene`, `strictPassed`, `recommendations`) |
| `--strict` | Exit with code 1 if `webhooksTsConfigReady`, `targetFilesFound`, `rawBufferSkewAndMultiSecretRotation`, `lengthCheckedTimingSafeEqual`, `atomicIdempotencyClaimAnd202Enqueue`, or `noDirectStringEqualityOnWebhookSignatureHygiene` fail (supported alone or combined with `--json` / `--schema`) |
| `--schema` | Print resolved Webhooks manifest inventory, matched files per gate, and anti-pattern diagnostics |
| `--cwd <dir>` | Inspect a target workspace directory instead of the current working directory |

## Implementation Workflow

1. **Baseline Workspace Scan**: Run `node .agents/skills/webhooks/scripts/check-webhooks.mjs --json` from the workspace root first to capture active manifests, target file inventory, and baseline gate status in one read-only pass. Inspect HTTP body-parser middleware order to confirm raw `Buffer` bytes reach the webhook verifier untouched before any JSON middleware runs.
2. Implement composable changes following `references/architecture-rules.md`.
3. Add or update deterministic tests covering nominal paths, boundary conditions, and failure states.
4. **Post-Edit Verification**: Run `node .agents/skills/webhooks/scripts/check-webhooks.mjs --strict` to verify workspace baseline invariants and walk through `references/verification-checklist.md` before finalizing.

## Additional References

- [Architecture Rules](./references/architecture-rules.md)
- [Verification Checklist](./references/verification-checklist.md)
