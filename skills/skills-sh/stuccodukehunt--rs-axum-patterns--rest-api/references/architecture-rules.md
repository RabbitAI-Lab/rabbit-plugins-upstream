# REST API — Detailed Architecture Guide (TypeScript / Resource Modeling, Cursor Pagination, If-Match ETags & RFC 9457 Problem JSON)

## 1. Optimistic Concurrency (ETag/If-Match), Idempotency & Cursor Pagination

- Require `If-Match` against a versioned `ETag` on concurrent state updates (`PATCH`/`PUT`) and return `412 Precondition Failed` (or `428 Precondition Required`) when versions diverge.
- Bind `Idempotency-Key` records to `(tenant, route, SHA-256(canonicalBody))`: replay the stored response on exact retry and return `409 Conflict` if the same key arrives with different parameters.
- Paginate list endpoints with opaque base64url keyset cursors (`nextCursor`) and enforce a hard `limit` ceiling (`1..100`) instead of deep SQL `OFFSET` pagination.
- Preserve HTTP safety and idempotency invariants strictly: `GET`/`HEAD` must never mutate server state, `PUT` replaces whole representations idempotently, and `POST` returns `201 Created` with `Location`.
- Compute strong ETags from monotonic row version + resource ID (`"v42"`) rather than hashing full JSON payloads when database optimistic locks already exist.
- Return `Retry-After` headers alongside `429 Too Many Requests` and `503 Service Unavailable` so SDK clients back off deterministically.
- Use plural noun collection URIs (`/v1/orders/{orderId}/items`) and reserve sub-resource command paths only for non-CRUD state transitions (`/v1/orders/{orderId}:cancel`).

## 2. RFC 9457 Problem Details, Strict Input Validation & Evolution Discipline

- Serialize every 4xx and 5xx error with `Content-Type: application/problem+json` containing `type`, `title`, `status`, `detail`, and correlation `instance` without exposing internal SQL or stack traces.
- Validate path parameters, query bounds, content types (`415 Unsupported Media Type`), and JSON schemas at ingress before touching repositories.
- Never break existing JSON contracts in-place: evolve responses additively with optional fields and introduce breaking structural changes under a new version namespace with `Deprecation`/`Sunset` headers.
- Set explicit `Cache-Control` and `Vary` headers (`private, no-store` on authenticated PII; `public, max-age=..., stale-while-revalidate=...` on cacheable public catalogs).
- Distinguish `400 Bad Request` (malformed syntax/cursor) from `422 Unprocessable Content` (valid JSON violating business invariants) and `409 Conflict` (state/uniqueness collision).
- Allow clients to specify field-level sparse filters only via explicit allowlists so arbitrary user queries cannot trigger unindexed table scans.
- Include deterministic sorting (`created_at DESC, id DESC`) in cursor pagination SQL so records created within the same millisecond never duplicate or vanish across pages.
