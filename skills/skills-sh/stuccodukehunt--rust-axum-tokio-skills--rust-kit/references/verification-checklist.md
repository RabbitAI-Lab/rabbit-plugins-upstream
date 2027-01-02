# Rust Kit — Pre-Release Verification Checklist

## 1. Configuration & Baseline Gates

- [ ] Ingress queues use bounded `tokio::sync::mpsc::channel` and acquire `Semaphore::acquire_owned` before spawning tasks into a `JoinSet`.
- [ ] All library error paths propagate typed `thiserror::Error` variants with zero `.unwrap()` or `.expect()` calls.
- [ ] Shutdown drops the sender, triggers `CancellationToken::cancel()`, and awaits full `JoinSet` task drain.

## 2. Runtime & Reliability Verification

- [ ] `cargo clippy --all-targets -- -D warnings` passes with zero warnings or lint suppressions.
- [ ] Concurrency stress test verifies active task count never exceeds `max_concurrency` even under 10x burst submission.
- [ ] Graceful shutdown test confirms in-flight jobs finish and handler errors propagate cleanly via `PoolError::TaskFailed`.
