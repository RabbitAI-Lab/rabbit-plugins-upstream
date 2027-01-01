# Kotlin — Pre-Release Verification Checklist

## 1. Configuration & Baseline Gates

- [ ] Zero usages of `GlobalScope`; every dispatcher is constructor-injected for deterministic `StandardTestDispatcher` testing.
- [ ] Every `catch` block explicitly distinguishes `TimeoutCancellationException` and rethrows non-timeout `CancellationException`.
- [ ] Parallel fan-out enforces `Semaphore(maxConcurrent)` and explicit `withTimeout(perItemTimeoutMs)` ceilings.

## 2. Runtime & Reliability Verification

- [ ] `runTest` virtual-time suites verify timeout classification, concurrency ceiling enforcement, and parent scope cancellation propagation.
- [ ] Cancelling the collector of `streamBatch` stops all in-flight child coroutines without leaking permits or background jobs.
- [ ] Exhaustive `when (outcome)` branches compile cleanly with zero wildcard `else` fallbacks.
