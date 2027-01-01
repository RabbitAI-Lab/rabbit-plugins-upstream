# Swift — Pre-Release Verification Checklist

## 1. Configuration & Baseline Gates

- [ ] All DTOs crossing actor or task boundaries are immutable `Sendable` value types with zero `@unchecked Sendable` escapes.
- [ ] Actor methods deduplicate concurrent fetches via `inFlight` task maps and clear entries in `defer` blocks across both success and error paths.
- [ ] `withThrowingTaskGroup` enforces a bounded `maxConcurrent` worker ceiling and checks `Task.checkCancellation()`.

## 2. Runtime & Reliability Verification

- [ ] `swift test` compiles cleanly under Swift 6 strict concurrency with zero data-race warnings under Thread Sanitizer.
- [ ] Issuing 10 simultaneous `loadOrder(id:)` calls for the same key triggers exactly one `OrderTransport.fetchOrder` invocation.
- [ ] Cancelling the parent task mid-batch aborts remaining `TaskGroup` children within one scheduling tick without leaking `inFlight` entries.
