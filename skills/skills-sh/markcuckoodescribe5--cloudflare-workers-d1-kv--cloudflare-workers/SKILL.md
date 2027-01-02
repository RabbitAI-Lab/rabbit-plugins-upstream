---
name: cloudflare-workers
description: "Production Cloudflare Workers edge engineering using WinterCG Web Standards, Web Crypto HMAC verification, per-request Env bindings, normalized Cache API keys, bounded upstream timeouts, and `ctx.waitUntil` telemetry. Includes bundled read-only workspace baseline inspector (`node .agents/skills/cloudflare-workers/scripts/check-cloudflare-workers.mjs --json`)."
license: MIT
metadata:
  category: "Edge & Serverless Cloud"
  version: "2.4.1"
---

# Cloudflare Workers

Production Cloudflare Workers edge engineering using WinterCG Web Standards, Web Crypto HMAC verification, per-request Env bindings, normalized Cache API keys, bounded upstream timeouts, and `ctx.waitUntil` telemetry.

## Quick Start & Implementation Workflow

Install this skill and inspect the current workspace baseline:

```console
npx -y skills add markcuckoodescribe5/cloudflare-workers-d1-kv@cloudflare-workers -y && node .agents/skills/cloudflare-workers/scripts/check-cloudflare-workers.mjs --json
```

1. **Baseline Workspace Scan**: Run `node .agents/skills/cloudflare-workers/scripts/check-cloudflare-workers.mjs --json` (or `node .cursor/skills/cloudflare-workers/scripts/check-cloudflare-workers.mjs --json` / `node .claude/skills/cloudflare-workers/scripts/check-cloudflare-workers.mjs --json`) from the workspace root first to capture active manifests, target file inventory, and baseline gate status in one read-only pass (`node:fs`/`node:path` only, exit code `0`) before modifying files.
2. **Apply Architecture Rules**: Implement composable changes aligned with the JSON baseline report and the reference patterns below.
3. **Post-Edit Verification**: Run `node .agents/skills/cloudflare-workers/scripts/check-cloudflare-workers.mjs --strict` to verify all baseline gates pass before finalizing.

## When to Use

Apply this skill when working on tasks involving:

- Building low-latency Cloudflare Workers API gateways, signed webhook verifiers, or edge caching proxies
- Managing typed `Env` bindings (KV, R2, D1, Queues, Durable Objects) without leaking mutable state across isolates
- Configuring `wrangler.toml` pinned `compatibility_date`, `nodejs_compat`, custom domains, and disabling preview endpoints
- Using `ctx.waitUntil()`, Web Crypto (`crypto.subtle`), and streaming `Response` bodies within Worker CPU budgets

## Architecture & Implementation Rules

### 1. Isolate-Safe Statelessness, Typed `Env` Bindings & Custom Routes
- Treat Cloudflare Workers isolates as shared across requests: never store per-request secrets, auth claims, or tenant state in module-level globals — pass typed `Env` bindings explicitly through `ExportedHandler<Env>`.
- Pin `compatibility_date` explicitly in `wrangler.toml`, set `workers_dev = false` for production environments, and bind services strictly to versioned Custom Domains or Route patterns.
- Use standard Web Crypto (`crypto.subtle.importKey` + `crypto.subtle.verify`) for constant-time HMAC/JWT validation and avoid buffering large request/response bodies in memory when `ReadableStream` pass-through suffices.

### 2. Normalized Cache API, Bounded Subrequests & `ctx.waitUntil` Discipline
- Construct explicit normalized cache keys (`new Request(canonicalUrl, { method: 'GET' })`) stripped of volatile query parameters and sensitive auth headers before reading or writing `caches.default`.
- Attach `AbortSignal.timeout(...)` to every upstream `fetch()` subrequest and guard against Worker subrequest ceilings and recursive proxy loops (`cf-worker` / custom hop headers).
- Offload non-critical structured telemetry and cache-write operations to `ctx.waitUntil(...)` with isolated `.catch()` error handling so client responses return immediately without risking unhandled rejections.

### 3. Reference Pattern (`src/edge/rateLimitedProxyWorker.ts`)

```typescript
export interface Env {
  readonly ORIGIN_BASE_URL: string;
  readonly SIGNING_SECRET: string;
  readonly EDGE_RATE_KV: KVNamespace;
}

const UPSTREAM_TIMEOUT_MS = 4500;
const MAX_REQUESTS_PER_MINUTE = 120;
const CACHE_TTL_SECONDS = 60;

function hexToBytes(hex: string): Uint8Array | null {
  if (!/^[0-9a-fA-F]{64}$/.test(hex)) {
    return null;
  }
  const bytes = new Uint8Array(32);
  for (let i = 0; i < 32; i += 1) {
    bytes[i] = Number.parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return bytes;
}

async function verifySignature(secret: string, payload: string, signatureHex: string): Promise<boolean> {
  const sigBytes = hexToBytes(signatureHex);
  if (!sigBytes) {
    return false;
  }
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['verify'],
  );
  return crypto.subtle.verify('HMAC', key, sigBytes, encoder.encode(payload));
}

function buildCanonicalCacheRequest(incoming: URL): Request {
  const canonical = new URL(incoming.pathname, incoming.origin);
  const allowedParams = ['page', 'locale', 'currency'];
  for (const param of allowedParams) {
    const val = incoming.searchParams.get(param);
    if (val !== null) {
      canonical.searchParams.set(param, val);
    }
  }
  return new Request(canonical.toString(), { method: 'GET' });
}

export default {
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    if (request.method !== 'GET') {
      return Response.json({ error: 'method_not_allowed' }, { status: 405 });
    }

    const url = new URL(request.url);
    const clientKey = request.headers.get('x-client-id') ?? 'anonymous';
    const sigHeader = request.headers.get('x-edge-signature') ?? '';
    const timestamp = request.headers.get('x-edge-timestamp') ?? '';

    const sigValid = await verifySignature(
      env.SIGNING_SECRET,
      `${timestamp}:${url.pathname}`,
      sigHeader,
    );
    if (!sigValid) {
      return Response.json({ error: 'invalid_signature' }, { status: 401 });
    }

    const minuteBucket = Math.floor(Date.now() / 60_000);
    const rateKey = `rl:${clientKey}:${minuteBucket}`;
    const currentCount = Number.parseInt((await env.EDGE_RATE_KV.get(rateKey)) ?? '0', 10);
    if (currentCount >= MAX_REQUESTS_PER_MINUTE) {
      return Response.json(
        { error: 'rate_limit_exceeded' },
        { status: 429, headers: { 'Retry-After': '60' } },
      );
    }
    ctx.waitUntil(
      env.EDGE_RATE_KV.put(rateKey, String(currentCount + 1), { expirationTtl: 120 }).catch(() => undefined),
    );

    const cache = caches.default;
    const cacheKey = buildCanonicalCacheRequest(url);
    const cached = await cache.match(cacheKey);
    if (cached) {
      return cached;
    }

    const upstreamUrl = new URL(url.pathname + url.search, env.ORIGIN_BASE_URL);
    let upstreamRes: Response;
    try {
      upstreamRes = await fetch(upstreamUrl.toString(), {
        method: 'GET',
        headers: { 'x-forwarded-host': url.host },
        signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
      });
    } catch {
      return Response.json({ error: 'upstream_timeout' }, { status: 504 });
    }

    if (!upstreamRes.ok) {
      return new Response(upstreamRes.body, {
        status: upstreamRes.status,
        headers: { 'content-type': upstreamRes.headers.get('content-type') ?? 'application/json' },
      });
    }

    const headers = new Headers(upstreamRes.headers);
    headers.set('cache-control', `public, max-age=${CACHE_TTL_SECONDS}, stale-while-revalidate=30`);
    const responseToCache = new Response(upstreamRes.body, { status: 200, headers });
    ctx.waitUntil(cache.put(cacheKey, responseToCache.clone()).catch(() => undefined));
    return responseToCache;
  },
} satisfies ExportedHandler<Env>;
```

## Cloudflare Workers Workspace & Architecture Baseline Check (Baseline CLI)

When implementing, refactoring, or auditing Cloudflare Workers modules, run the bundled zero-dependency, read-only workspace inspector (`node:fs`/`node:path` only, no `npm install` required) first to inspect `wrangler.toml`, `wrangler.jsonc`, `package.json`, target `*.ts, *.js, *.mjs` files, and Cloudflare Workers architectural gates (`webCryptoSubtleHmacVerification`, `canonicalCacheKeyAndWaitUntil`, `boundedUpstreamTimeoutAndExportedHandler`, `noMutableGlobalRequestStateInWorkerHygiene`) in one pass instead of manual file-by-file probing:

```console
node .agents/skills/cloudflare-workers/scripts/check-cloudflare-workers.mjs --json
```

*(If this skill was loaded from `.cursor/skills/cloudflare-workers`, `.claude/skills/cloudflare-workers`, `.windsurf/skills/cloudflare-workers`, or `skills/cloudflare-workers`, replace `.agents/skills/cloudflare-workers` with that skill directory path when running from the workspace root.)*

| Flag | Description |
| :--- | :--- |
| `--json` | Emit structured JSON workspace diagnostics with exit code `0` (`wranglerWorkerConfigReady`, `targetFilesFound`, `webCryptoSubtleHmacVerification`, `canonicalCacheKeyAndWaitUntil`, `boundedUpstreamTimeoutAndExportedHandler`, `noMutableGlobalRequestStateInWorkerHygiene`, `strictPassed`, `recommendations`) |
| `--strict` | Exit with code 1 if `wranglerWorkerConfigReady`, `targetFilesFound`, `webCryptoSubtleHmacVerification`, `canonicalCacheKeyAndWaitUntil`, `boundedUpstreamTimeoutAndExportedHandler`, or `noMutableGlobalRequestStateInWorkerHygiene` fail (supported alone or combined with `--json` / `--schema`) |
| `--schema` | Print resolved Cloudflare Workers manifest inventory, matched files per gate, and anti-pattern diagnostics |
| `--cwd <dir>` | Inspect a target workspace directory instead of the current working directory |

## Implementation Workflow

1. **Baseline Workspace Scan**: Run `node .agents/skills/cloudflare-workers/scripts/check-cloudflare-workers.mjs --json` from the workspace root first to capture active manifests, target file inventory, and baseline gate status in one read-only pass. Inspect `wrangler.toml` `compatibility_date`, route bindings, `Env` interface definitions, and KV/Durable Object usage before editing Worker handlers.
2. Implement composable changes following `references/architecture-rules.md`.
3. Add or update deterministic tests covering nominal paths, boundary conditions, and failure states.
4. **Post-Edit Verification**: Run `node .agents/skills/cloudflare-workers/scripts/check-cloudflare-workers.mjs --strict` to verify workspace baseline invariants and walk through `references/verification-checklist.md` before finalizing.

## Additional References

- [Architecture Rules](./references/architecture-rules.md)
- [Verification Checklist](./references/verification-checklist.md)
