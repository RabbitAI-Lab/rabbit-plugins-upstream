# Architecture — Detailed Architecture Guide (TypeScript / Hexagonal Ports & Adapters, Domain Result Types & Transactional Outbox)

## 1. Acyclic Module Boundaries & Framework-Free Domain Cores

- Point all source-code dependencies strictly inward: HTTP/gRPC transports, database repositories, and third-party SDK adapters depend on domain ports, never the reverse.
- Represent domain invariants, money/identifier value objects, and expected business failures as explicit discriminated unions (`Result<T, DomainError>`) rather than throwing untyped exceptions across layer boundaries.
- Enforce module boundary rules automatically in CI (dependency cruiser, import linter, or Go internal packages) so cross-context table joins and cyclic imports fail the build immediately.
- Keep application use-case orchestrators thin and explicit: validate inputs, verify idempotency, invoke pure domain state transitions, persist atomically, and return a typed outcome.
- Record high-leverage structural choices in numbered ADRs (`docs/adr/NNNN-*.md`) documenting context, rejected alternatives, operational constraints, and reversal triggers.

## 2. Atomic Consistency, Idempotency & Failure-Domain Isolation

- Pair state mutations and downstream domain events inside a single database transaction via the Transactional Outbox pattern instead of dual-writing to a database and message broker.
- Require caller-supplied `idempotencyKey` tokens on every state-mutating command with deterministic payload-hash verification so retries return the original outcome without duplicate side effects.
- Isolate external dependencies behind bounded timeouts, bulkheads, and explicit retry classification (retrying only transient transport faults, never domain validation rejections).
- Treat read models and write models separately when query fan-out diverges from transactional consistency requirements, avoiding shared mega-DTOs that couple UI projections to storage schemas.
- Define explicit data ownership per bounded context: other modules read via versioned contracts or replicated events rather than querying private internal tables.
