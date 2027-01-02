# Kotlin — Detailed Architecture Guide (Kotlin 2 / Structured Coroutines, Sealed Domain Errors, Flow Backpressure & Semaphore Caps)

## 1. Structured Concurrency & CancellationException Integrity

- Never launch work on `GlobalScope`; inject an explicit `CoroutineDispatcher` and bind lifecycles to structured `coroutineScope` or `supervisorScope` blocks so failures propagate predictably.
- Always rethrow `CancellationException` inside `catch` blocks (or avoid swallowing it with bare `runCatching`) so parent coroutine cancellation terminates sibling jobs immediately.
- Enforce bounded parallelism using `kotlinx.coroutines.sync.Semaphore(permits)` or `flatMapMerge(concurrency = n)` paired with `withTimeout` per upstream call.
- Isolate blocking JDBC, legacy socket, or filesystem calls inside `withContext(Dispatchers.IO)` so CPU-bound `Dispatchers.Default` worker threads never starve.
- Test every coroutine timeout, retry, and race condition deterministically using `kotlinx-coroutines-test` (`runTest`, `StandardTestDispatcher`, `advanceTimeBy`) with zero wall-clock `Thread.sleep`.

## 2. Sealed Algebraic Outcomes & Explicit Backpressure

- Represent recoverable domain outcomes with `sealed interface` hierarchies (`Success`, `RateLimited`, `Failed`) instead of throwing control-flow exceptions across suspend boundaries.
- Use `@JvmInline value class` wrappers for IDs, currencies, and opaque tokens to prevent positional argument swaps at zero runtime allocation cost.
- Choose explicit `Flow` backpressure operators (`buffer(capacity)`, `conflate()`, `collectLatest`) matched to consumer speed so fast telemetry producers never OOM slow sinks.
- Prefer `MutableStateFlow` for conflated state snapshots and `Channel(Channel.BUFFERED)` for exactly-once work queues rather than unconfigured `SharedFlow` defaults.
- Enable `-Werror` and Kotlin 2 explicit API mode (`explicitApi()`) in shared library modules so public signatures stay minimal and binary-compatible.
