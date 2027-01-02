# Java — Pre-Release Verification Checklist

## 1. Configuration & Baseline Gates

- [ ] Compiler target and runtime are explicitly pinned to Java 21 LTS (`--release 21`) with `-Xlint:all` warnings clean.
- [ ] Blocking I/O fanout uses `Executors.newVirtualThreadPerTaskExecutor()` bounded by an explicit `Semaphore` matching downstream pool capacity.
- [ ] All critical sections wrapping I/O or lock contention use `ReentrantLock` rather than `synchronized` to avoid carrier pinning.
- [ ] Domain value objects validate invariants in compact `record` constructors and copy inbound mutable collections via `List.copyOf()`.
- [ ] Every `Future.get` and outbound HTTP/JDBC call specifies an explicit finite timeout and restores interrupt status on `InterruptedException`.

## 2. Runtime & Reliability Verification

- [ ] Load test under `-Djdk.tracePinnedThreads=short` emits zero carrier-thread pinning stack traces during peak concurrency.
- [ ] Injecting a slow gateway beyond `itemTimeout` cancels the stalled future and returns `DispatchOutcome.Failed(id, "timeout")` without leaking permits.
- [ ] Interrupting the coordinator thread halts pending virtual tasks promptly and preserves `Thread.currentThread().isInterrupted()`.
