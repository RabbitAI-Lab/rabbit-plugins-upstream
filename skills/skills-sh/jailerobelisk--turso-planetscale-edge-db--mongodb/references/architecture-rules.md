# MongoDB — Detailed Architecture Guide (TypeScript / MongoDB Node Driver 6, ESR Compound Indexes & Multi-Document Transactions)

## 1. Document Boundaries, ESR Compound Indexes & Schema Validation

- Embed tightly coupled child data only when cardinality is strictly bounded (under ~100 elements); move unbounded event logs or comments to their own collection to avoid 16 MB BSON growth and working-set thrashing.
- Order every compound index following the Equality -> Sort -> Range (ESR) rule so queries satisfy both filter selectivity and sort direction directly from the B-tree without `SORT` memory spills.
- Attach server-side `$jsonSchema` collection validation (`validationLevel: 'strict'`, `validationAction: 'error'`) enforcing required fields, BSON types (`decimal`, `date`, `string`), and enum bounds.
- Create explicit partial or TTL indexes (`expireAfterSeconds`) on ephemeral idempotency receipts and session documents so storage does not grow without bound.
- Verify every production query with `.explain('executionStats')` and reject plans showing `COLLSCAN`, `totalDocsExamined >> nReturned`, or `SORT_KEY_GENERATOR` stages.
- Keep index keys lean and avoid indexing high-cardinality arrays across multiple fields simultaneously, which explodes multikey index RAM footprint outside WiredTiger cache.
- Use `Decimal128.fromString(...)` for currency fields and store UTC `Date` BSON timestamps rather than formatted date strings so range queries stay index-sargable.

## 2. Replica-Set Transactions, Connection Pooling & Query Timeouts

- Instantiate a single long-lived `MongoClient` per process with bounded `maxPoolSize`, `serverSelectionTimeoutMS`, and `socketTimeoutMS` instead of opening connections per request.
- Use `client.withSession` and `session.withTransaction` with `readConcern: { level: 'snapshot' }` and `writeConcern: { w: 'majority', j: true }` whenever invariants span multiple documents.
- Pass `{ session }` into every single read and write inside a transaction callback; omitting `session` silently executes that operation outside the transaction boundary.
- Bound every aggregation and find cursor with `maxTimeMS` and explicit `.project(...)` field allowlists so runaway queries abort before saturating WiredTiger tickets.
- Make transaction callbacks strictly idempotent because `withTransaction` automatically retries on `TransientTransactionError` and `UnknownTransactionCommitResult`.
- Record an idempotency receipt with a unique index on `{ tenantId, idempotencyKey }` inside the same transaction and treat MongoServerError code `11000` as a deterministic duplicate acknowledgement.
- Never pass unsanitized user JSON directly into query filters; strip or reject keys starting with `$` and `.` to neutralize NoSQL operator injection (`$ne`, `$regex`, `$where`).
