---
name: vercel
description: "Production Vercel deployment architecture covering `@vercel/functions` background `waitUntil` tasks, explicit `Vercel-CDN-Cache-Control` policies, regional function timeouts, and signed webhook handlers. Includes bundled read-only workspace baseline inspector (`node .agents/skills/vercel/scripts/check-vercel.mjs --json`)."
license: MIT
metadata:
  category: "Frontend Hosting & Platforms"
  version: "2.4.4"
---

# Vercel

Production Vercel deployment architecture covering `@vercel/functions` background `waitUntil` tasks, explicit `Vercel-CDN-Cache-Control` policies, regional function timeouts, and signed webhook handlers.

## Mandatory Step 1 — Run Workspace Baseline Inspector First

**CRITICAL PREREQUISITE:** Before generating, reviewing, or modifying any code with this skill, you MUST execute the bundled read-only diagnostic script (`scripts/check-vercel.mjs --json`) via your Shell/Bash tool to load the live workspace AST, compiler, and dependency baseline JSON:

```console
node .agents/skills/vercel/scripts/check-vercel.mjs --json
```

1. **Mandatory Baseline Scan (Do Not Skip)**: Run `node .agents/skills/vercel/scripts/check-vercel.mjs --json` from the workspace root first (or if installed globally/per-agent under `~/.agents/skills/vercel`, `~/.claude/skills/vercel`, `.cursor/skills/vercel/scripts/check-vercel.mjs`, or `.claude/skills/vercel/scripts/check-vercel.mjs`, execute `node "<skill-folder-path>/scripts/check-vercel.mjs" --json` relative to this `SKILL.md` file) and parse `detectedPackages`, `configsFound`, `gates`, and `recommendations` before proposing changes.
2. **Apply Architecture Rules**: Implement composable changes aligned with the JSON baseline report and the reference patterns below.
3. **Post-Edit Verification**: Run `node .agents/skills/vercel/scripts/check-vercel.mjs --strict` to verify all baseline gates pass before finalizing.

## When to Use

Apply this skill when working on tasks involving:

- Configuring Vercel Functions with `maxDuration`, preferred deployment regions, and non-blocking `waitUntil` telemetry
- Separating browser caching from edge CDN caching with `Vercel-CDN-Cache-Control` and `stale-while-revalidate`
- Hardening Vercel API routes and webhooks with Web Crypto HMAC verification and `x-vercel-id` request correlation
- Structuring `vercel.json` security headers, immutable asset rules, cron schedules, and environment-scoped variables

## Architecture & Implementation Rules

### 1. Bounded Serverless Execution & Non-Blocking Background Work
- Declare explicit `maxDuration` exports and pin compute regions close to primary databases so cold starts and cross-region query latency stay tightly bounded.
- Offload post-response audit logging, cache warming, and webhook fan-out to `waitUntil()` from `@vercel/functions` so clients receive fast status acknowledgments without premature runtime termination.
- Verify webhook signatures against raw request bytes using Web Crypto `crypto.subtle` before parsing untrusted JSON payloads or mutating downstream state.

### 2. Explicit Edge Cache Partitioning & Preview Deployment Hygiene
- Use `Vercel-CDN-Cache-Control` alongside `Cache-Control` when edge CDN retention should differ from end-user browser caching, and attach `Vary` headers whenever output depends on locale or encoding.
- Force `no-store` on authenticated API responses and webhook endpoints so private tenant data is never cached at shared edge POPs.
- Configure `vercel.json` with strict security headers (`Strict-Transport-Security`, `X-Content-Type-Options`, `Referrer-Policy`) and disable search engine indexing on non-production preview hosts.

### 3. Reference Pattern (`src/app/api/webhooks/orders/route.ts`)

```typescript
import { waitUntil } from "@vercel/functions";

export const runtime = "nodejs";
export const maxDuration = 30;

const encoder = new TextEncoder();

async function verifySignature(rawBody: string, headerHex: string, secret: string): Promise<boolean> {
  if (!/^[0-9a-f]{64}$/i.test(headerHex)) return false;
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["verify"],
  );
  const sigBytes = Uint8Array.from(headerHex.match(/.{2}/g) ?? [], (hex) => parseInt(hex, 16));
  return crypto.subtle.verify("HMAC", key, sigBytes, encoder.encode(rawBody));
}

async function emitOrderAudit(orderId: string, requestId: string): Promise<void> {
  const endpoint = process.env.AUDIT_INGEST_URL;
  if (!endpoint) return;
  await fetch(endpoint, {
    method: "POST",
    headers: { "content-type": "application/json", "x-request-id": requestId },
    body: JSON.stringify({ orderId, requestId, acceptedAt: new Date().toISOString() }),
    signal: AbortSignal.timeout(4000),
  });
}

export async function POST(request: Request): Promise<Response> {
  const requestId = request.headers.get("x-vercel-id") ?? crypto.randomUUID();
  const secret = process.env.ORDER_WEBHOOK_SECRET;
  if (!secret) {
    return Response.json({ error: "webhook secret unconfigured" }, { status: 500 });
  }

  const rawBody = await request.text();
  const signature = request.headers.get("x-order-signature") ?? "";
  if (!(await verifySignature(rawBody, signature, secret))) {
    return Response.json({ error: "invalid signature", requestId }, { status: 401 });
  }

  const payload = JSON.parse(rawBody) as { orderId?: string };
  if (!payload.orderId || payload.orderId.length > 64) {
    return Response.json({ error: "invalid orderId", requestId }, { status: 400 });
  }

  waitUntil(emitOrderAudit(payload.orderId, requestId));

  return Response.json(
    { accepted: true, orderId: payload.orderId, requestId },
    {
      status: 202,
      headers: {
        "Cache-Control": "no-store",
        "Vercel-CDN-Cache-Control": "no-store",
      },
    },
  );
}
```

## Vercel Workspace & Architecture Baseline Check (Baseline CLI)

When implementing, refactoring, or auditing Vercel modules, run the bundled zero-dependency, read-only workspace inspector (`node:fs`/`node:path` only, no `npm install` required) first to inspect `vercel.json`, `package.json`, `tsconfig.json`, target `*.ts, *.js, *.mjs` files, and Vercel architectural gates (`pinnedRuntimeAndMaxDuration`, `webCryptoHmacWebhookVerification`, `waitUntilBackgroundAuditAndNoStoreHeaders`, `noPublicCachingOnWebhookRoutesHygiene`) in one pass instead of manual file-by-file probing:

```console
node .agents/skills/vercel/scripts/check-vercel.mjs --json
```

*(If this skill was loaded from `.cursor/skills/vercel`, `.claude/skills/vercel`, `.windsurf/skills/vercel`, or `skills/vercel`, replace `.agents/skills/vercel` with that skill directory path when running from the workspace root.)*

| Flag | Description |
| :--- | :--- |
| `--json` | Emit structured JSON workspace diagnostics with exit code `0` (`vercelFunctionsConfigReady`, `targetFilesFound`, `pinnedRuntimeAndMaxDuration`, `webCryptoHmacWebhookVerification`, `waitUntilBackgroundAuditAndNoStoreHeaders`, `noPublicCachingOnWebhookRoutesHygiene`, `strictPassed`, `recommendations`) |
| `--strict` | Exit with code 1 if `vercelFunctionsConfigReady`, `targetFilesFound`, `pinnedRuntimeAndMaxDuration`, `webCryptoHmacWebhookVerification`, `waitUntilBackgroundAuditAndNoStoreHeaders`, or `noPublicCachingOnWebhookRoutesHygiene` fail (supported alone or combined with `--json` / `--schema`) |
| `--schema` | Print resolved Vercel manifest inventory, matched files per gate, and anti-pattern diagnostics |
| `--cwd <dir>` | Inspect a target workspace directory instead of the current working directory |

## Implementation Workflow

1. **Baseline Workspace Scan**: Run `node .agents/skills/vercel/scripts/check-vercel.mjs --json` from the workspace root first to capture active manifests, target file inventory, and baseline gate status in one read-only pass. Review `vercel.json`, function `maxDuration`/region settings, edge cache headers, and Preview vs Production environment bindings before deploying.
2. Implement composable changes following `references/architecture-rules.md`.
3. Add or update deterministic tests covering nominal paths, boundary conditions, and failure states.
4. **Post-Edit Verification**: Run `node .agents/skills/vercel/scripts/check-vercel.mjs --strict` to verify workspace baseline invariants and walk through `references/verification-checklist.md` before finalizing.

## Additional References

- [Architecture Rules](./references/architecture-rules.md)
- [Verification Checklist](./references/verification-checklist.md)
