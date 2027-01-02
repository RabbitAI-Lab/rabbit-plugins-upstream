# Java — Detailed Architecture Guide (Java 21 LTS / Virtual Threads, Sealed Domain Types, Records & Bounded Concurrency)

## 1. Virtual-Thread Discipline, Pinning Avoidance & Bounded Fanout

- Spawn blocking I/O fanout inside a try-with-resources `Executors.newVirtualThreadPerTaskExecutor()` block so every child task joins before the enclosing scope returns.
- Gate downstream pools (database connections, external HTTP gateways) with a bounded `Semaphore` rather than creating fixed thread pools around virtual threads.
- Replace `synchronized` guards around blocking I/O with `ReentrantLock` to prevent pinning virtual threads onto ForkJoinPool carrier threads on JDK 21.
- Always restore thread interrupt flags via `Thread.currentThread().interrupt()` inside `catch (InterruptedException)` blocks instead of swallowing interruption signals.
- Run staging load tests with `-Djdk.tracePinnedThreads=short` and JFR `jdk.VirtualThreadPinned` events enabled so carrier-thread pinning regressions fail CI before release.
- Avoid heavy `ThreadLocal` object caches on virtual threads; prefer immutable context passing or `ScopedValue` where millions of ephemeral tasks run concurrently.
- Pass explicit `Duration` deadlines to every `Future.get` and socket client call so stalled peers cancel cleanly rather than holding virtual-thread stacks indefinitely.

## 2. Sealed Algebraic Outcomes, Immutability & JVM Resource Safety

- Represent business and operational outcomes with `sealed interface` hierarchies and compact `record` variants so exhaustive `switch` expressions fail at compile time when a state is missed.
- Validate constructor invariants inside compact record constructors (non-blank IDs, positive monetary minor units, bounded batch sizes) so invalid domain values cannot exist in memory.
- Wrap every `InputStream`, JDBC `Connection`, and HTTP client in try-with-resources and copy caller-supplied lists via `List.copyOf()` to prevent aliasing races.
- Never pool virtual threads or swallow checked exceptions into raw `RuntimeException` without preserving the root cause and structured correlation metadata.
- Configure container-aware JVM memory limits (`-XX:MaxRAMPercentage=75.0`, `-XX:+ExitOnOutOfMemoryError`) and prefer G1GC or Generational ZGC based on p99 pause budgets.
- Keep hot-path value objects free of reflection-heavy serialization annotations inside core domain packages; translate at HTTP and persistence boundaries with explicit mappers.
- Use `Clock` injection (`java.time.Clock`) instead of `Instant.now()` across ledger and expiry services so unit tests remain 100% deterministic.
