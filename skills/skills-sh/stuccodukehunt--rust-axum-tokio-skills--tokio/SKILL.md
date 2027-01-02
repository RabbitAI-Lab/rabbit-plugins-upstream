---
name: tokio
description: "Production Rust async backend architecture with Tokio covering `JoinSet` task ownership, `Semaphore` concurrency backpressure, cancellation-safe `select!`, and graceful shutdown drains. Includes bundled read-only workspace baseline inspector (`node .agents/skills/tokio/scripts/check-tokio.mjs --json`)."
license: MIT
metadata:
  category: "Rust Backend"
  version: "2.4.4"
---

# Tokio

Production Rust async backend architecture with Tokio covering `JoinSet` task ownership, `Semaphore` concurrency backpressure, cancellation-safe `select!`, and graceful shutdown drains.

## Mandatory Step 1 — Run Workspace Baseline Inspector First

**CRITICAL PREREQUISITE:** Before generating, reviewing, or modifying any code with this skill, you MUST execute the bundled read-only diagnostic script (`scripts/check-tokio.mjs --json`) via your Shell/Bash tool to load the live workspace AST, compiler, and dependency baseline JSON:

```console
node .agents/skills/tokio/scripts/check-tokio.mjs --json
```

1. **Mandatory Baseline Scan (Do Not Skip)**: Run `node .agents/skills/tokio/scripts/check-tokio.mjs --json` from the workspace root first (or if installed globally/per-agent under `~/.agents/skills/tokio`, `~/.claude/skills/tokio`, `.cursor/skills/tokio/scripts/check-tokio.mjs`, or `.claude/skills/tokio/scripts/check-tokio.mjs`, execute `node "<skill-folder-path>/scripts/check-tokio.mjs" --json` relative to this `SKILL.md` file) and parse `detectedPackages`, `configsFound`, `gates`, and `recommendations` before proposing changes.
2. **Apply Architecture Rules**: Implement composable changes aligned with the JSON baseline report and the reference patterns below.
3. **Post-Edit Verification**: Run `node .agents/skills/tokio/scripts/check-tokio.mjs --strict` to verify all baseline gates pass before finalizing.

## When to Use

Apply this skill when working on tasks involving:

- Designing Tokio async worker pools, bounded concurrency pipelines, and graceful shutdown supervisors
- Debugging async deadlocks, starved executor threads, or leaked detached `detached-task` tasks
- Enforcing backpressure with `tokio::sync::Semaphore`, bounded `mpsc::channel`, and per-item `timeout`
- Writing cancellation-safe `tokio::select!` loops and offloading CPU-bound work via `spawn_blocking`

## Architecture & Implementation Rules

### 1. Structured Task Ownership, Bounded Backpressure & Cancellation Safety
- Track spawned background tasks inside `tokio::task::JoinSet` (or `TaskTracker`) instead of fire-and-forget `detached-task`, so panics, cancellations, and shutdown drains remain deterministic.
- Apply explicit backpressure using bounded `tokio::sync::mpsc::channel(cap)` and `Arc<Semaphore>::acquire_owned()` permits before spawning work so memory never grows unbounded under load spikes.
- Use `CancellationToken` with `tokio::select! { biased; _ = cancel.cancelled() => ... }` and audit every `select!` arm for cancellation safety so partial reads or dropped permits never corrupt state.

### 2. Executor Hygiene, Lock Discipline & Ordered Graceful Teardown
- Never block Tokio worker threads with synchronous I/O, heavy compression, or long CPU loops; offload blocking work to `tokio::task::spawn_blocking` or a dedicated Rayon pool.
- Never hold a `std::sync::Mutex` guard across an `.await` point; prefer short synchronous critical sections with `parking_lot`/`std::sync::Mutex`, and reserve `tokio::sync::Mutex` strictly for async I/O resources.
- On `SIGTERM` / `ctrl_c`, stop accepting new work first, broadcast cancellation, drain active `JoinSet` tasks within a hard grace deadline, and call `join_set.abort_all()` only after the deadline expires.

### 3. Reference Pattern (`src/runtime/worker_supervisor.rs`)

```rust
use std::future::Future;
use std::sync::Arc;
use std::time::Duration;
use tokio::sync::{mpsc, Semaphore};
use tokio::task::{JoinError, JoinSet};
use tokio::time::{error::Elapsed, timeout};
use tokio_util::sync::CancellationToken;

#[derive(Debug, Clone, Copy)]
pub struct SupervisorConfig {
    pub max_in_flight: usize,
    pub item_timeout: Duration,
    pub drain_timeout: Duration,
}

#[derive(Debug, Default, PartialEq, Eq)]
pub struct PoolMetrics {
    pub succeeded: usize,
    pub failed: usize,
    pub timed_out: usize,
}

pub async fn run_supervised_pool<T, F, Fut, E>(
    mut rx: mpsc::Receiver<T>,
    cancel: CancellationToken,
    cfg: SupervisorConfig,
    handler: Arc<F>,
) -> PoolMetrics
where
    T: Send + 'static, E: Send + 'static,
    F: Fn(T) -> Fut + Send + Sync + 'static,
    Fut: Future<Output = Result<(), E>> + Send + 'static,
{
    let permits = Arc::new(Semaphore::new(cfg.max_in_flight.max(1)));
    let mut tasks: JoinSet<Result<Result<(), E>, Elapsed>> = JoinSet::new();
    let mut metrics = PoolMetrics::default();
    loop {
        tokio::select! {
            biased;
            _ = cancel.cancelled() => break,
            Some(done) = tasks.join_next(), if !tasks.is_empty() => record(&mut metrics, done),
            maybe_item = rx.recv(), if permits.available_permits() > 0 => match maybe_item {
                None => break,
                Some(item) => {
                    let (sem, h, limit) = (Arc::clone(&permits), Arc::clone(&handler), cfg.item_timeout);
                    tasks.spawn(async move {
                        let _permit = sem.acquire_owned().await.expect("semaphore open");
                        timeout(limit, h(item)).await
                    });
                }
            }
        }
    }

    let _ = timeout(cfg.drain_timeout, async {
        while let Some(done) = tasks.join_next().await {
            record(&mut metrics, done);
        }
    }).await;
    tasks.abort_all();
    metrics
}

fn record<E>(metrics: &mut PoolMetrics, done: Result<Result<Result<(), E>, Elapsed>, JoinError>) {
    match done {
        Ok(Ok(Ok(()))) => metrics.succeeded += 1,
        Ok(Err(_)) => metrics.timed_out += 1,
        Ok(Ok(Err(_))) | Err(_) => metrics.failed += 1,
    }
}
```

## Tokio Workspace & Architecture Baseline Check (Baseline CLI)

When implementing, refactoring, or auditing Tokio modules, run the bundled zero-dependency, read-only workspace inspector (`node:fs`/`node:path` only, no `npm install` required) first to inspect `Cargo.toml`, `Cargo.lock`, `rust-toolchain.toml`, target `*.rs` files, and Tokio architectural gates (`joinSetAndSemaphoreBackpressure`, `biasedSelectWithCancellationToken`, `perItemTimeoutAndBoundedDrain`, `noStdThreadSleepOrUnboundedChannelHygiene`) in one pass instead of manual file-by-file probing:

```console
node .agents/skills/tokio/scripts/check-tokio.mjs --json
```

*(If this skill was loaded from `.cursor/skills/tokio`, `.claude/skills/tokio`, `.windsurf/skills/tokio`, or `skills/tokio`, replace `.agents/skills/tokio` with that skill directory path when running from the workspace root.)*

| Flag | Description |
| :--- | :--- |
| `--json` | Emit structured JSON workspace diagnostics with exit code `0` (`tokioCargoDependenciesReady`, `targetFilesFound`, `joinSetAndSemaphoreBackpressure`, `biasedSelectWithCancellationToken`, `perItemTimeoutAndBoundedDrain`, `noStdThreadSleepOrUnboundedChannelHygiene`, `strictPassed`, `recommendations`) |
| `--strict` | Exit with code 1 if `tokioCargoDependenciesReady`, `targetFilesFound`, `joinSetAndSemaphoreBackpressure`, `biasedSelectWithCancellationToken`, `perItemTimeoutAndBoundedDrain`, or `noStdThreadSleepOrUnboundedChannelHygiene` fail (supported alone or combined with `--json` / `--schema`) |
| `--schema` | Print resolved Tokio manifest inventory, matched files per gate, and anti-pattern diagnostics |
| `--cwd <dir>` | Inspect a target workspace directory instead of the current working directory |

## Implementation Workflow

1. **Baseline Workspace Scan**: Run `node .agents/skills/tokio/scripts/check-tokio.mjs --json` from the workspace root first to capture active manifests, target file inventory, and baseline gate status in one read-only pass. Inspect Tokio task spawning, channel bounds, mutex scopes across `.await`, and signal shutdown paths before modifying async services.
2. Implement composable changes following `references/architecture-rules.md`.
3. Add or update deterministic tests covering nominal paths, boundary conditions, and failure states.
4. **Post-Edit Verification**: Run `node .agents/skills/tokio/scripts/check-tokio.mjs --strict` to verify workspace baseline invariants and walk through `references/verification-checklist.md` before finalizing.

## Additional References

- [Architecture Rules](./references/architecture-rules.md)
- [Verification Checklist](./references/verification-checklist.md)
