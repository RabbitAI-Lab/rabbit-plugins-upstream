# Rust Kit — Detailed Architecture Guide (Rust / Tokio Bounded MPSC, Semaphore Backpressure, CancellationToken & thiserror)

## 1. Bounded Backpressure, Task Ownership & Zero Panics

- Use bounded `tokio::sync::mpsc::channel(capacity)` and `Arc<Semaphore>` permits for every concurrent pipeline; never use `unbounded_channel` on externally driven workloads that can exhaust RAM under load.
- Track all spawned child tasks in a `tokio::task::JoinSet` so task panics and errors surface explicitly and every worker is joined before process exit.
- Return typed `Result<T, WorkerError>` enums derived via `thiserror::Error` across all library APIs, forbidding `.unwrap()` and `.expect()` outside deterministic tests.
- Acquire semaphore permits with `acquire_owned()` before spawning worker tasks so concurrency caps enforce backpressure at ingress rather than queueing thousands of parked futures.
- Never hold `std::sync::Mutex` guards across `.await` suspension points; keep critical sections short and synchronous or isolate shared state behind message channels.

## 2. Deterministic Graceful Shutdown & Compiler-Hardened Hygiene

- Coordinate cooperative shutdown with `CancellationToken` inside `tokio::select!`, stopping intake first and draining in-flight `JoinSet` jobs within a bounded timeout.
- Gate CI builds on `cargo clippy --all-targets -- -D warnings` and `cargo test` so unused `Result` values, lock-across-await hazards, and shadow conversions fail early.
- Offload CPU-bound compression, hashing, or synchronous filesystem scans via `tokio::task::spawn_blocking` to keep Tokio reactor threads responsive.
- Configure explicit `Drop` or structured teardown guards for external handles so canceled futures leave zero leaked file descriptors or half-written state.
- Pin workspace `Cargo.lock` for service binaries and audit transitive crates with `cargo deny` / `cargo audit` before release.
