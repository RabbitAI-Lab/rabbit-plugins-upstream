---
name: rest-api
description: "Production HTTP REST API architecture covering opaque cursor pagination, optimistic concurrency via `ETag`/`If-Match`, request-hashed `Idempotency-Key` guards, and RFC 9457 Problem Details. Includes bundled read-only workspace baseline inspector (`node .agents/skills/rest-api/scripts/check-rest-api.mjs --json`)."
license: MIT
metadata:
  category: "HTTP API Architecture"
  version: "2.4.4"
---

# REST API

Production HTTP REST API architecture covering opaque cursor pagination, optimistic concurrency via `ETag`/`If-Match`, request-hashed `Idempotency-Key` guards, and RFC 9457 Problem Details.

## Mandatory Step 1 — Run Workspace Baseline Inspector First

**CRITICAL PREREQUISITE:** Before generating, reviewing, or modifying any code with this skill, you MUST execute the bundled read-only diagnostic script (`scripts/check-rest-api.mjs --json`) via your Shell/Bash tool to load the live workspace AST, compiler, and dependency baseline JSON:

```console
node .agents/skills/rest-api/scripts/check-rest-api.mjs --json
```

1. **Mandatory Baseline Scan (Do Not Skip)**: Run `node .agents/skills/rest-api/scripts/check-rest-api.mjs --json` from the workspace root first (or if installed globally/per-agent under `~/.agents/skills/rest-api`, `~/.claude/skills/rest-api`, `.cursor/skills/rest-api/scripts/check-rest-api.mjs`, or `.claude/skills/rest-api/scripts/check-rest-api.mjs`, execute `node "<skill-folder-path>/scripts/check-rest-api.mjs" --json` relative to this `SKILL.md` file) and parse `detectedPackages`, `configsFound`, `gates`, and `recommendations` before proposing changes.
2. **Apply Architecture Rules**: Implement composable changes aligned with the JSON baseline report and the reference patterns below.
3. **Post-Edit Verification**: Run `node .agents/skills/rest-api/scripts/check-rest-api.mjs --strict` to verify all baseline gates pass before finalizing.

## When to Use

Apply this skill when working on tasks involving:

- Designing HTTP REST APIs with proper method semantics (`GET`/`POST`/`PUT`/`PATCH`/`DELETE`) and accurate status codes
- Implementing stable opaque base64url cursor pagination (`nextCursor`, bounded `limit`) instead of slow `OFFSET` queries
- Preventing lost updates on concurrent `PATCH`/`PUT` mutations using strong `ETag` and `If-Match` (`412 Precondition Failed`)
- Guarding mutating `POST` endpoints with `Idempotency-Key` request-body fingerprinting (`409 Conflict` on mismatch)
- Standardizing error responses with `application/problem+json` (RFC 9457) and consistent machine-readable error codes
- Configuring explicit `Cache-Control`, `Vary`, and `Retry-After` headers for CDN-friendly REST responses

## Architecture & Implementation Rules

### 1. Optimistic Concurrency (ETag/If-Match), Idempotency & Cursor Pagination
- Require `If-Match` against a versioned `ETag` on concurrent state updates (`PATCH`/`PUT`) and return `412 Precondition Failed` (or `428 Precondition Required`) when versions diverge.
- Bind `Idempotency-Key` records to `(tenant, route, SHA-256(canonicalBody))`: replay the stored response on exact retry and return `409 Conflict` if the same key arrives with different parameters.
- Paginate list endpoints with opaque base64url keyset cursors (`nextCursor`) and enforce a hard `limit` ceiling (`1..100`) instead of deep SQL `OFFSET` pagination.
- Preserve HTTP safety and idempotency invariants strictly: `GET`/`HEAD` must never mutate server state, `PUT` replaces whole representations idempotently, and `POST` returns `201 Created` with `Location`.

### 2. RFC 9457 Problem Details, Strict Input Validation & Evolution Discipline
- Serialize every 4xx and 5xx error with `Content-Type: application/problem+json` containing `type`, `title`, `status`, `detail`, and correlation `instance` without exposing internal SQL or stack traces.
- Validate path parameters, query bounds, content types (`415 Unsupported Media Type`), and JSON schemas at ingress before touching repositories.
- Never break existing JSON contracts in-place: evolve responses additively with optional fields and introduce breaking structural changes under a new version namespace with `Deprecation`/`Sunset` headers.
- Set explicit `Cache-Control` and `Vary` headers (`private, no-store` on authenticated PII; `public, max-age=..., stale-while-revalidate=...` on cacheable public catalogs).

### 3. Reference Pattern (`src/http/restResourceController.ts`)

```typescript
import { createHash } from 'node:crypto';

export interface OrderRecord {
  readonly id: string;
  readonly version: number;
  readonly status: 'draft' | 'confirmed' | 'cancelled';
  readonly createdAt: string;
}

export interface HttpResult {
  readonly status: number;
  readonly headers: Record<string, string>;
  readonly body: unknown;
}

export interface OrderStore {
  listAfter(cursor: { createdAt: string; id: string } | null, limit: number): Promise<OrderRecord[]>;
  updateIfVersion(id: string, expectedVersion: number, status: OrderRecord['status']): Promise<OrderRecord | 'mismatch' | 'missing'>;
  getIdempotent(key: string): Promise<{ bodyHash: string; response: HttpResult } | null>;
  saveIdempotent(key: string, bodyHash: string, response: HttpResult): Promise<void>;
  createOrder(payload: Record<string, unknown>): Promise<OrderRecord>;
}

const problem = (status: number, title: string, detail: string): HttpResult => ({
  status,
  headers: { 'content-type': 'application/problem+json; charset=utf-8' },
  body: { type: `urn:problem:http-${status}`, title, status, detail },
});

export async function listOrders(store: OrderStore, rawCursor: string | undefined, rawLimit: number): Promise<HttpResult> {
  const limit = Math.min(100, Math.max(1, Math.trunc(rawLimit || 25)));
  let cursor: { createdAt: string; id: string } | null = null;
  if (rawCursor) {
    try { cursor = JSON.parse(Buffer.from(rawCursor, 'base64url').toString('utf8')); }
    catch { return problem(400, 'Invalid cursor', 'Cursor token is malformed.'); }
  }
  const rows = await store.listAfter(cursor, limit + 1);
  const hasMore = rows.length > limit;
  const page = hasMore ? rows.slice(0, limit) : rows;
  const tail = page[page.length - 1];
  const nextCursor = hasMore && tail ? Buffer.from(JSON.stringify({ createdAt: tail.createdAt, id: tail.id })).toString('base64url') : null;
  return { status: 200, headers: { 'content-type': 'application/json', 'cache-control': 'private, no-store' }, body: { items: page, nextCursor } };
}

export async function patchOrderStatus(store: OrderStore, id: string, ifMatch: string | undefined, status: OrderRecord['status']): Promise<HttpResult> {
  const match = (ifMatch ?? '').match(/^"v(\d+)"$/);
  if (!match) return problem(428, 'Precondition Required', 'Provide a strong If-Match ETag header.');
  const outcome = await store.updateIfVersion(id, Number(match[1]), status);
  if (outcome === 'missing') return problem(404, 'Not Found', `Order ${id} does not exist.`);
  if (outcome === 'mismatch') return problem(412, 'Precondition Failed', 'Order version changed concurrently.');
  return { status: 200, headers: { 'content-type': 'application/json', etag: `"v${outcome.version}"` }, body: outcome };
}

export async function createOrderIdempotent(store: OrderStore, idempotencyKey: string | undefined, payload: Record<string, unknown>): Promise<HttpResult> {
  if (!idempotencyKey || idempotencyKey.length > 128) return problem(400, 'Missing Idempotency-Key', 'Idempotency-Key header is required.');
  const bodyHash = createHash('sha256').update(JSON.stringify(payload)).digest('hex');
  const existing = await store.getIdempotent(idempotencyKey);
  if (existing) {
    return existing.bodyHash === bodyHash ? existing.response : problem(409, 'Idempotency Conflict', 'Key reused with different request body.');
  }
  const created = await store.createOrder(payload);
  const res: HttpResult = { status: 201, headers: { 'content-type': 'application/json', location: `/v1/orders/${created.id}`, etag: `"v${created.version}"` }, body: created };
  await store.saveIdempotent(idempotencyKey, bodyHash, res);
  return res;
}
```

## REST API Workspace & Architecture Baseline Check (Baseline CLI)

When implementing, refactoring, or auditing REST API modules, run the bundled zero-dependency, read-only workspace inspector (`node:fs`/`node:path` only, no `npm install` required) first to inspect `package.json`, `tsconfig.json`, target `*.ts, *.js, *.mjs` files, and REST API architectural gates (`rfc9457ProblemJsonAndKeysetCursor`, `strongIfMatchEtagOptimisticConcurrency`, `idempotencyKeyBodyHashConflictCheck`, `noUnboundedSqlOffsetPaginationInRestApiHygiene`) in one pass instead of manual file-by-file probing:

```console
node .agents/skills/rest-api/scripts/check-rest-api.mjs --json
```

*(If this skill was loaded from `.cursor/skills/rest-api`, `.claude/skills/rest-api`, `.windsurf/skills/rest-api`, or `skills/rest-api`, replace `.agents/skills/rest-api` with that skill directory path when running from the workspace root.)*

| Flag | Description |
| :--- | :--- |
| `--json` | Emit structured JSON workspace diagnostics with exit code `0` (`restApiTsConfigReady`, `targetFilesFound`, `rfc9457ProblemJsonAndKeysetCursor`, `strongIfMatchEtagOptimisticConcurrency`, `idempotencyKeyBodyHashConflictCheck`, `noUnboundedSqlOffsetPaginationInRestApiHygiene`, `strictPassed`, `recommendations`) |
| `--strict` | Exit with code 1 if `restApiTsConfigReady`, `targetFilesFound`, `rfc9457ProblemJsonAndKeysetCursor`, `strongIfMatchEtagOptimisticConcurrency`, `idempotencyKeyBodyHashConflictCheck`, or `noUnboundedSqlOffsetPaginationInRestApiHygiene` fail (supported alone or combined with `--json` / `--schema`) |
| `--schema` | Print resolved REST API manifest inventory, matched files per gate, and anti-pattern diagnostics |
| `--cwd <dir>` | Inspect a target workspace directory instead of the current working directory |

## Implementation Workflow

1. **Baseline Workspace Scan**: Run `node .agents/skills/rest-api/scripts/check-rest-api.mjs --json` from the workspace root first to capture active manifests, target file inventory, and baseline gate status in one read-only pass. Inspect route handlers, pagination query parameters, ETag headers, and error serialization middleware before changing REST endpoints.
2. Implement composable changes following `references/architecture-rules.md`.
3. Add or update deterministic tests covering nominal paths, boundary conditions, and failure states.
4. **Post-Edit Verification**: Run `node .agents/skills/rest-api/scripts/check-rest-api.mjs --strict` to verify workspace baseline invariants and walk through `references/verification-checklist.md` before finalizing.

## Additional References

- [Architecture Rules](./references/architecture-rules.md)
- [Verification Checklist](./references/verification-checklist.md)
