---
name: cloudflare-edge-kit
description: "Production Cloudflare Workers edge kit combining Web Crypto HMAC request verification, Durable Object strongly consistent rate limiting, Cache API edge caching, and non-blocking `ctx.waitUntil` telemetry. Includes bundled read-only workspace baseline inspector (`node .agents/skills/cloudflare-edge-kit/scripts/check-cloudflare-edge-kit.mjs --json`)."
license: MIT
metadata:
  category: "Edge Computing & Serverless"
  version: "2.4.1"
---

# Cloudflare Edge Kit

Production Cloudflare Workers edge kit combining Web Crypto HMAC request verification, Durable Object strongly consistent rate limiting, Cache API edge caching, and non-blocking `ctx.waitUntil` telemetry.

## Quick Start & Implementation Workflow

Install this skill and inspect the current workspace baseline:

```console
npx -y skills add markcuckoodescribe5/cloudflare-workers-d1-kv@cloudflare-edge-kit -y && node .agents/skills/cloudflare-edge-kit/scripts/check-cloudflare-edge-kit.mjs --json
```

1. **Baseline Workspace Scan**: Run `node .agents/skills/cloudflare-edge-kit/scripts/check-cloudflare-edge-kit.mjs --json` (or `node .cursor/skills/cloudflare-edge-kit/scripts/check-cloudflare-edge-kit.mjs --json` / `node .claude/skills/cloudflare-edge-kit/scripts/check-cloudflare-edge-kit.mjs --json`) from the workspace root first to capture active manifests, target file inventory, and baseline gate status in one read-only pass (`node:fs`/`node:path` only, exit code `0`) before modifying files.
2. **Apply Architecture Rules**: Implement composable changes aligned with the JSON baseline report and the reference patterns below.
3. **Post-Edit Verification**: Run `node .agents/skills/cloudflare-edge-kit/scripts/check-cloudflare-edge-kit.mjs --strict` to verify all baseline gates pass before finalizing.

## When to Use

Apply this skill when working on tasks involving:

- Building low-latency Cloudflare Workers API gateways with Web Crypto signature validation and strict edge security headers
- Implementing strongly consistent per-tenant rate limiting via Cloudflare Durable Objects instead of eventually consistent KV counters
- Serving stale-while-revalidate edge responses with `caches.default` and deterministic cache-key normalization
- Offloading audit metrics and cache refreshes to `ctx.waitUntil()` without blocking client TTFB

## Architecture & Implementation Rules

### 1. Edge Isolation, Strong Rate Limiting & Web Crypto Verification
- Use Durable Objects (`DurableObjectNamespace`) for atomic rate limits, quotas, and distributed locks; never use Workers KV as a rate-limit counter because KV writes propagate eventually across PoPs.
- Authenticate signed edge requests using native `crypto.subtle` (`HMAC` SHA-256) and constant-time comparison rather than bundling heavy Node polyfills into the Worker isolate.
- Keep zero mutable per-request state in module-level globals across `fetch()` invocations because V8 isolates are reused concurrently across distinct tenants.

### 2. Deterministic Cache Keys, WaitUntil Hygiene & Fail-Closed Proxying
- Normalize Cache API keys (`caches.default`) by stripping volatile tracking query parameters and cloning responses before invoking `ctx.waitUntil(cache.put(...))`.
- Always pass an explicit `AbortSignal.timeout(...)` on upstream `fetch()` calls from Workers so hung origins cannot exhaust edge worker CPU or subrequest limits.
- Attach baseline security headers (`Strict-Transport-Security`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`) on every edge response before returning to the eyeball.

### 3. Reference Pattern (`src/edge/rateLimitedWorker.ts`)

```typescript
export interface EdgeEnv {
  readonly RATE_LIMITER: DurableObjectNamespace;
  readonly SIGNING_SECRET: string;
  readonly UPSTREAM_ORIGIN: string;
}

interface QuotaVerdict {
  readonly allowed: boolean;
  readonly remaining: number;
  readonly retryAfterSeconds: number;
}

async function verifyHmacSignature(message: string, sigHex: string, secret: string): Promise<boolean> {
  if (!/^[0-9a-f]{64}$/i.test(sigHex)) return false;
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["verify"]);
  const sigBytes = new Uint8Array(sigHex.match(/.{2}/g)!.map((b) => parseInt(b, 16)));
  return crypto.subtle.verify("HMAC", key, sigBytes, enc.encode(message));
}

function buildCanonicalCacheRequest(incoming: Request): Request {
  const url = new URL(incoming.url);
  for (const key of ["utm_source", "utm_medium", "utm_campaign", "fbclid"]) url.searchParams.delete(key);
  url.searchParams.sort();
  return new Request(url.toString(), { method: "GET" });
}
function applySecurityHeaders(response: Response, remaining: number): Response {
  const headers = new Headers(response.headers);
  headers.set("X-Content-Type-Options", "nosniff");
  headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  headers.set("X-RateLimit-Remaining", String(remaining));
  return new Response(response.body, { status: response.status, headers });
}
const worker: ExportedHandler<EdgeEnv> = {
  async fetch(request: Request, env: EdgeEnv, ctx: ExecutionContext): Promise<Response> {
    if (request.method !== "GET" && request.method !== "HEAD") {
      return new Response("Method Not Allowed", { status: 405, headers: { Allow: "GET, HEAD" } });
    }
    const url = new URL(request.url);
    const tenantKey = request.headers.get("X-Tenant-Key")?.trim() || "";
    const sigHex = request.headers.get("X-Signature-256")?.trim() || "";
    if (!tenantKey || !(await verifyHmacSignature(`${tenantKey}:${url.pathname}`, sigHex, env.SIGNING_SECRET))) {
      return new Response(JSON.stringify({ error: "invalid_signature" }), { status: 401 });
    }
    const stub = env.RATE_LIMITER.get(env.RATE_LIMITER.idFromName(tenantKey));
    const quotaRes = await stub.fetch(new Request(new URL("/consume", request.url), { method: "POST" }));
    const verdict = (await quotaRes.json()) as QuotaVerdict;
    if (!verdict.allowed) {
      return new Response(JSON.stringify({ error: "rate_limit_exceeded" }), {
        status: 429,
        headers: { "Content-Type": "application/json", "Retry-After": String(verdict.retryAfterSeconds) },
      });
    }
    const cache = caches.default;
    const cacheKey = buildCanonicalCacheRequest(request);
    const cached = await cache.match(cacheKey);
    if (cached) return applySecurityHeaders(cached, verdict.remaining);
    const canonicalUrl = new URL(cacheKey.url);
    const upstreamUrl = new URL(canonicalUrl.pathname + canonicalUrl.search, env.UPSTREAM_ORIGIN);
    const upstream = await fetch(upstreamUrl.toString(), {
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(4500),
    });
    const secured = applySecurityHeaders(upstream, verdict.remaining);
    if (upstream.ok && !upstream.headers.has("Set-Cookie")) ctx.waitUntil(cache.put(cacheKey, secured.clone()));
    return secured;
  },
};
export default worker;
```

## Cloudflare Edge Kit Workspace & Architecture Baseline Check (Baseline CLI)

When implementing, refactoring, or auditing Cloudflare Edge Kit modules, run the bundled zero-dependency, read-only workspace inspector (`node:fs`/`node:path` only, no `npm install` required) first to inspect `wrangler.toml`, `wrangler.jsonc`, `package.json`, target `*.ts, *.js, *.mjs` files, and Cloudflare Edge Kit architectural gates (`durableObjectQuotaRateLimiter`, `trackingParamStrippedCanonicalCacheKey`, `noSetCookieCachePutAndUpstreamTimeout`, `noSetCookieResponseCachedAtEdgeHygiene`) in one pass instead of manual file-by-file probing:

```console
node .agents/skills/cloudflare-edge-kit/scripts/check-cloudflare-edge-kit.mjs --json
```

*(If this skill was loaded from `.cursor/skills/cloudflare-edge-kit`, `.claude/skills/cloudflare-edge-kit`, `.windsurf/skills/cloudflare-edge-kit`, or `skills/cloudflare-edge-kit`, replace `.agents/skills/cloudflare-edge-kit` with that skill directory path when running from the workspace root.)*

| Flag | Description |
| :--- | :--- |
| `--json` | Emit structured JSON workspace diagnostics with exit code `0` (`cloudflareEdgeKitWranglerReady`, `targetFilesFound`, `durableObjectQuotaRateLimiter`, `trackingParamStrippedCanonicalCacheKey`, `noSetCookieCachePutAndUpstreamTimeout`, `noSetCookieResponseCachedAtEdgeHygiene`, `strictPassed`, `recommendations`) |
| `--strict` | Exit with code 1 if `cloudflareEdgeKitWranglerReady`, `targetFilesFound`, `durableObjectQuotaRateLimiter`, `trackingParamStrippedCanonicalCacheKey`, `noSetCookieCachePutAndUpstreamTimeout`, or `noSetCookieResponseCachedAtEdgeHygiene` fail (supported alone or combined with `--json` / `--schema`) |
| `--schema` | Print resolved Cloudflare Edge Kit manifest inventory, matched files per gate, and anti-pattern diagnostics |
| `--cwd <dir>` | Inspect a target workspace directory instead of the current working directory |

## Implementation Workflow

1. **Baseline Workspace Scan**: Run `node .agents/skills/cloudflare-edge-kit/scripts/check-cloudflare-edge-kit.mjs --json` from the workspace root first to capture active manifests, target file inventory, and baseline gate status in one read-only pass. Review `wrangler.toml` bindings (`DurableObjectNamespace`, `compatibility_date`, encrypted secrets) and cache-key normalization rules before editing edge handlers.
2. Implement composable changes following `references/architecture-rules.md`.
3. Add or update deterministic tests covering nominal paths, boundary conditions, and failure states.
4. **Post-Edit Verification**: Run `node .agents/skills/cloudflare-edge-kit/scripts/check-cloudflare-edge-kit.mjs --strict` to verify workspace baseline invariants and walk through `references/verification-checklist.md` before finalizing.

## Additional References

- [Architecture Rules](./references/architecture-rules.md)
- [Verification Checklist](./references/verification-checklist.md)
