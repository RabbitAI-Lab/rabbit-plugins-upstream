# REST API — Pre-Release Verification Checklist

## 1. Configuration & Baseline Gates

- [ ] List endpoints implement opaque base64url keyset cursor pagination (`nextCursor`) with a hard `limit <= 100` cap.
- [ ] Concurrent update routes enforce strong `If-Match` ETag headers and emit `428` (missing) or `412` (stale version).
- [ ] Non-idempotent `POST` routes require `Idempotency-Key`, compare payload SHA-256 hashes, and emit `409 Conflict` on mismatch.
- [ ] All error paths emit `application/problem+json` (RFC 9457) payloads with `type`, `title`, `status`, and `detail`.
- [ ] Responses set explicit `Cache-Control`, `Location` (on `201 Created`), and `ETag` headers consistently.

## 2. Runtime & Reliability Verification

- [ ] Concurrent `PATCH` requests carrying the same `If-Match` version succeed once (`200`) and fail the loser with `412 Precondition Failed`.
- [ ] Replaying `POST` with an identical `Idempotency-Key` + payload returns the original `201` result; mutating the body under the same key returns `409`.
- [ ] Stepping through multi-page `listOrders` with `nextCursor` returns zero duplicates and rejects corrupted base64url cursors with `400`.
