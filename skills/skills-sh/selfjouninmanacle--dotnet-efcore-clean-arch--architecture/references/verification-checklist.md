# Architecture — Pre-Release Verification Checklist

## 1. Configuration & Baseline Gates

- [ ] Domain core modules contain zero imports from HTTP frameworks, database drivers, or cloud SDK adapters.
- [ ] Static import-boundary checks confirm an acyclic dependency graph across bounded contexts.
- [ ] State-mutating use cases specify explicit typed `Result` failure unions, idempotency key semantics, and outbox event schemas.

## 2. Runtime & Reliability Verification

- [ ] Replaying an identical `idempotencyKey` returns the cached receipt without debiting twice; mutating payload under the same key returns `IDEMPOTENCY_CONFLICT`.
- [ ] Simulated transaction rollbacks verify neither account balances nor outbox events persist partially.
- [ ] Contract tests prove in-memory and production persistence adapters honor optimistic version checks and failure variants identically.
