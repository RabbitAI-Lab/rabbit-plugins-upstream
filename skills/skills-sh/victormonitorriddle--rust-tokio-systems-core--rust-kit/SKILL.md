---
name: rust-kit
description: "Production async Rust service kit implementing backpressured `tokio::sync::mpsc` worker pools, `Semaphore` concurrency limits, `CancellationToken` graceful drain, and panic-free `thiserror` domains. Includes bundled read-only workspace baseline inspector (`node .agents/skills/rust-kit/scripts/check-rust-kit.mjs --json`)."
license: MIT
metadata:
  category: "Systems & Async Rust"
  version: "2.4.4"
---

# Rust Kit

Production async Rust service kit implementing backpressured `tokio::sync::mpsc` worker pools, `Semaphore` concurrency limits, `CancellationToken` graceful drain, and panic-free `thiserror` domains.

## Mandatory Step 1 — Run Workspace Baseline Inspector First

**CRITICAL PREREQUISITE:** Before generating, reviewing, or modifying any code with this skill, you MUST execute the bundled read-only diagnostic script (`scripts/check-rust-kit.mjs --json`) via your Shell/Bash tool to load the live workspace AST, compiler, and dependency baseline JSON:

```console
node .agents/skills/rust-kit/scripts/check-rust-kit.mjs --json
```

1. **Mandatory Baseline Scan (Do Not Skip)**: Run `node .agents/skills/rust-kit/scripts/check-rust-kit.mjs --json` from the workspace root first (or if installed globally/per-agent under `~/.agents/skills/rust-kit`, `~/.claude/skills/rust-kit`, `.cursor/skills/rust-kit/scripts/check-rust-kit.mjs`, or `.claude/skills/rust-kit/scripts/check-rust-kit.mjs`, execute `node "<skill-folder-path>/scripts/check-rust-kit.mjs" --json` relative to this `SKILL.md` file) and parse `detectedPackages`, `configsFound`, `gates`, and `recommendations` before proposing changes.
2. **Apply Architecture Rules**: Implement composable changes aligned with the JSON baseline report and the reference patterns below.
3. **Post-Edit Verification**: Run `node .agents/skills/rust-kit/scripts/check-rust-kit.mjs --strict` to verify all baseline gates pass before finalizing.

## When to Use

Apply this skill when working on tasks involving:

- Building bounded async Rust worker pools with `tokio::sync::mpsc`, `Semaphore` permits, and `JoinSet` task tracking
- Implementing clean graceful shutdown using `tokio_util::sync::CancellationToken` without orphaned background tasks
- Modeling explicit library error domains with `thiserror::Error` and zero `.unwrap()` / `.expect()` panics
- Preventing async executor starvation by isolating blocking compute inside `spawn_blocking` and bounding channel capacity

## Architecture & Implementation Rules

### 1. Bounded Backpressure, Task Ownership & Zero Panics
- Use bounded `tokio::sync::mpsc::channel(capacity)` and `Arc<Semaphore>` permits for every concurrent pipeline; never use `unbounded_channel` on externally driven workloads that can exhaust RAM under load.
- Track all spawned child tasks in a `tokio::task::JoinSet` so task panics and errors surface explicitly and every worker is joined before process exit.
- Return typed `Result<T, WorkerError>` enums derived via `thiserror::Error` across all library APIs, forbidding `.unwrap()` and `.expect()` outside deterministic tests.

### 2. Deterministic Graceful Shutdown & Compiler-Hardened Hygiene
- Coordinate cooperative shutdown with `CancellationToken` inside `tokio::select!`, stopping intake first and draining in-flight `JoinSet` jobs within a bounded timeout.
- Gate CI builds on `cargo clippy --all-targets -- -D warnings` and `cargo test` so unused `Result` values, lock-across-await hazards, and shadow conversions fail early.
- Offload CPU-bound compression, hashing, or synchronous filesystem scans via `tokio::task::spawn_blocking` to keep Tokio reactor threads responsive.

### 3. Reference Pattern (`src/runtime/bounded_worker_pool.rs`)

```rust
use std::future::Future;
use std::sync::Arc;
use thiserror::Error;
use tokio::sync::{mpsc, Semaphore};
use tokio::task::JoinSet;
use tokio_util::sync::CancellationToken;

#[derive(Debug, Error)]
pub enum PoolError {
    #[error("worker pool queue is closed")]
    QueueClosed,
    #[error("worker task failed: {0}")]
    TaskFailed(String),
    #[error("concurrency semaphore closed")]
    SemaphoreClosed,
}

pub struct BoundedWorkerPool<T: Send + 'static> {
    tx: mpsc::Sender<T>,
    cancel: CancellationToken,
    driver: tokio::task::JoinHandle<Result<(), PoolError>>,
}

impl<T: Send + 'static> BoundedWorkerPool<T> {
    pub fn spawn<F, Fut>(queue_cap: usize, max_conc: usize, handler: Arc<F>) -> Self
    where
        F: Fn(T) -> Fut + Send + Sync + 'static,
        Fut: Future<Output = Result<(), String>> + Send + 'static,
    {
        let (tx, mut rx) = mpsc::channel::<T>(queue_cap.max(1));
        let cancel = CancellationToken::new();
        let child_cancel = cancel.clone();
        let permits = Arc::new(Semaphore::new(max_conc.max(1)));

        let driver = tokio::spawn(async move {
            let mut tasks: JoinSet<Result<(), String>> = JoinSet::new();
            loop {
                tokio::select! {
                    _ = child_cancel.cancelled() => break,
                    maybe_job = rx.recv() => {
                        let Some(job) = maybe_job else { break };
                        let permit = Arc::clone(&permits).acquire_owned().await
                            .map_err(|_| PoolError::SemaphoreClosed)?;
                        let work = Arc::clone(&handler);
                        tasks.spawn(async move { let _guard = permit; work(job).await });
                    }
                }
            }
            while let Some(joined) = tasks.join_next().await {
                match joined {
                    Ok(Ok(())) => {}
                    Ok(Err(msg)) => return Err(PoolError::TaskFailed(msg)),
                    Err(err) => return Err(PoolError::TaskFailed(err.to_string())),
                }
            }
            Ok(())
        });
        Self { tx, cancel, driver }
    }

    pub async fn submit(&self, job: T) -> Result<(), PoolError> {
        self.tx.send(job).await.map_err(|_| PoolError::QueueClosed)
    }

    pub async fn shutdown(self) -> Result<(), PoolError> {
        drop(self.tx);
        self.cancel.cancel();
        self.driver.await.map_err(|e| PoolError::TaskFailed(e.to_string()))?
    }
}
```

## Rust Kit Workspace & Architecture Baseline Check (Baseline CLI)

When implementing, refactoring, or auditing Rust Kit modules, run the bundled zero-dependency, read-only workspace inspector (`node:fs`/`node:path` only, no `npm install` required) first to inspect `Cargo.toml`, `Cargo.lock`, `rust-toolchain.toml`, target `*.rs` files, and Rust Kit architectural gates (`thiserrorPoolErrorEnum`, `boundedMpscSemaphoreAndJoinSet`, `gracefulSenderDropCancelAndJoinDrain`, `noUnwrapOrUnboundedChannelInRustKitHygiene`) in one pass instead of manual file-by-file probing:

```console
node .agents/skills/rust-kit/scripts/check-rust-kit.mjs --json
```

*(If this skill was loaded from `.cursor/skills/rust-kit`, `.claude/skills/rust-kit`, `.windsurf/skills/rust-kit`, or `skills/rust-kit`, replace `.agents/skills/rust-kit` with that skill directory path when running from the workspace root.)*

| Flag | Description |
| :--- | :--- |
| `--json` | Emit structured JSON workspace diagnostics with exit code `0` (`rustKitTokioThiserrorCargoReady`, `targetFilesFound`, `thiserrorPoolErrorEnum`, `boundedMpscSemaphoreAndJoinSet`, `gracefulSenderDropCancelAndJoinDrain`, `noUnwrapOrUnboundedChannelInRustKitHygiene`, `strictPassed`, `recommendations`) |
| `--strict` | Exit with code 1 if `rustKitTokioThiserrorCargoReady`, `targetFilesFound`, `thiserrorPoolErrorEnum`, `boundedMpscSemaphoreAndJoinSet`, `gracefulSenderDropCancelAndJoinDrain`, or `noUnwrapOrUnboundedChannelInRustKitHygiene` fail (supported alone or combined with `--json` / `--schema`) |
| `--schema` | Print resolved Rust Kit manifest inventory, matched files per gate, and anti-pattern diagnostics |
| `--cwd <dir>` | Inspect a target workspace directory instead of the current working directory |

## Implementation Workflow

1. **Baseline Workspace Scan**: Run `node .agents/skills/rust-kit/scripts/check-rust-kit.mjs --json` from the workspace root first to capture active manifests, target file inventory, and baseline gate status in one read-only pass. Inspect Tokio channel capacities, `Semaphore` concurrency caps, `CancellationToken` drain logic, and `thiserror` error enums before modifying async Rust workers.
2. Implement composable changes following `references/architecture-rules.md`.
3. Add or update deterministic tests covering nominal paths, boundary conditions, and failure states.
4. **Post-Edit Verification**: Run `node .agents/skills/rust-kit/scripts/check-rust-kit.mjs --strict` to verify workspace baseline invariants and walk through `references/verification-checklist.md` before finalizing.

## Additional References

- [Architecture Rules](./references/architecture-rules.md)
- [Verification Checklist](./references/verification-checklist.md)
