# Swift — Detailed Architecture Guide (Swift 6 / Strict Concurrency, Actors, Sendable Contracts & TaskGroup Cancellation)

## 1. Strict Sendable Boundaries & Actor Reentrancy Guards

- Model cross-isolation payloads as immutable `struct` or `enum` values conforming to `Sendable` rather than sharing mutable reference classes across actors.
- Treat every `await` suspension point inside an `actor` as a reentrancy boundary: re-validate invariants after resuming and deduplicate concurrent loads by storing in-flight `Task` handles.
- Reserve `@MainActor` strictly for UI state presentation and push JSON decoding, cryptography, and disk I/O onto non-isolated async functions or dedicated actors.
- Never silence compiler warnings with `@unchecked Sendable` unless internal synchronization is provably guarded by an `OSAllocatedUnfairLock` or `Mutex`.
- Propagate cancellation immediately inside tight loops via `try Task.checkCancellation()` so abandoned views stop consuming CPU and cellular bandwidth.

## 2. Structured TaskGroup Concurrency & Stream Teardown

- Prefer structured `withThrowingTaskGroup` over unstructured `Task.detached` so child tasks inherit priority, task-local values, and automatic cancellation on parent exit.
- Cap fan-out concurrency inside `TaskGroup` by seeding at most `maxConcurrent` child tasks and adding the next work item only as each running task finishes.
- Always register `continuation.onTermination` inside `AsyncStream` builders to cancel timers, release observers, and close sockets when consumers stop iterating.
- Enable `-strict-concurrency=complete` and Swift 6 language mode in `Package.swift` so data-race regressions fail CI at compile time.
- Use `Duration` and `ContinuousClock` (`try await Task.sleep(for:)`) rather than nanosecond integer math or wall-clock `Date` deltas for backoff timers.
