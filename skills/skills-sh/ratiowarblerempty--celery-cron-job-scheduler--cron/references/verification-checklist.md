# Cron — Pre-Release Verification Checklist

## 1. Configuration & Baseline Gates

- [ ] Wrapper script declares `set -Eeuo pipefail`, explicit `PATH`, `TZ=UTC`, and non-blocking `flock -n` overlap protection.
- [ ] Workload execution is bounded by `timeout --kill-after=...` (or systemd `RuntimeMaxSec=`) and bounded jitter.
- [ ] Job accepts explicit idempotent time-window arguments and writes heartbeat timestamps atomically only on zero exit.

## 2. Runtime & Reliability Verification

- [ ] `shellcheck` passes with zero warnings and concurrent invocation tests confirm the second process logs `overlap_skipped` and exits cleanly.
- [ ] Simulated slow workload triggers `SIGTERM` followed by `SIGKILL` cleanly at `MAX_RUNTIME_SEC` without stale lock retention.
- [ ] Re-running the same `[window_start, window_end]` interval produces identical state with zero duplicate side effects.
