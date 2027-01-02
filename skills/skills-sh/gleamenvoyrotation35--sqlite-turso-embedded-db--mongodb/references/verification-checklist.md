# MongoDB — Pre-Release Verification Checklist

## 1. Configuration & Baseline Gates

- [ ] Every compound index follows Equality-Sort-Range (ESR) column ordering aligned with production query predicates.
- [ ] Collections enforce `$jsonSchema` validation with `validationLevel: 'strict'` and `validationAction: 'error'`.
- [ ] Financial fields store BSON `Decimal128` values and unique idempotency indexes exist on `{ tenantId, idempotencyKey }`.
- [ ] A single shared `MongoClient` configures explicit `maxPoolSize`, `serverSelectionTimeoutMS`, and `socketTimeoutMS` bounds.
- [ ] All read queries and aggregation pipelines specify `maxTimeMS` and explicit field projections.

## 2. Runtime & Reliability Verification

- [ ] `explain('executionStats')` confirms zero `COLLSCAN` and zero blocking in-memory `SORT` stages on hot endpoints.
- [ ] Replay test verifies duplicate `idempotencyKey` submissions return `'duplicate'` without double-debiting balances.
- [ ] Simulated mid-transaction failure leaves both source and destination wallets completely unchanged under snapshot isolation.
