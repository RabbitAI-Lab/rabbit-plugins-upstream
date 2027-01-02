---
name: cron
description: "Production scheduled-job engineering for cron and systemd timers covering non-blocking `flock` overlap guards, UTC scheduling, deterministic jitter, hard timeouts, and idempotent window cursors. Includes bundled read-only workspace baseline inspector (`node .agents/skills/cron/scripts/check-cron.mjs --json`)."
license: MIT
metadata:
  category: "Background Jobs And Scheduling"
  version: "2.4.1"
---

# Cron

Production scheduled-job engineering for cron and systemd timers covering non-blocking `flock` overlap guards, UTC scheduling, deterministic jitter, hard timeouts, and idempotent window cursors.

## Quick Start & Implementation Workflow

Install this skill and inspect the current workspace baseline:

```console
npx -y skills add ratiowarblerempty/celery-cron-job-scheduler@cron -y && node .agents/skills/cron/scripts/check-cron.mjs --json
```

1. **Baseline Workspace Scan**: Run `node .agents/skills/cron/scripts/check-cron.mjs --json` (or `node .cursor/skills/cron/scripts/check-cron.mjs --json` / `node .claude/skills/cron/scripts/check-cron.mjs --json`) from the workspace root first to capture active manifests, target file inventory, and baseline gate status in one read-only pass (`node:fs`/`node:path` only, exit code `0`) before modifying files.
2. **Apply Architecture Rules**: Implement composable changes aligned with the JSON baseline report and the reference patterns below.
3. **Post-Edit Verification**: Run `node .agents/skills/cron/scripts/check-cron.mjs --strict` to verify all baseline gates pass before finalizing.

## When to Use

Apply this skill when working on tasks involving:

- Authoring reliable cron scripts or systemd `.timer`/`.service` units for recurring batch jobs and rollups
- Preventing overlapping cron pileups, DST double-runs, and thundering-herd spikes across fleets
- Hardening cron environments against missing `PATH`, unquoted variables, silent failures, and hung commands
- Adding dead-man's-switch heartbeats and structured logging to scheduled operational tasks

## Architecture & Implementation Rules

### 1. Overlap Prevention (`flock`), UTC Timekeeping & Idempotent Windows
- Wrap every recurring script in a non-blocking exclusive lock (`flock -n 200`) on a dedicated lockfile (e.g., `/var/lock/<job>.lock`) so slow runs never pile up into overlapping processes.
- Schedule all recurring jobs in explicit `TZ=UTC` (never local DST-shifting timezones) and pass deterministic time-window boundaries (`--window-start` / `--window-end`) so catch-up replays stay idempotent.
- Prefer systemd `.timer` units (`OnCalendar=`, `RandomizedDelaySec=`, `Persistent=true`, `MemoryMax=`, `RuntimeMaxSec=`) over bare `/etc/crontab` entries on modern Linux hosts for native cgroup isolation and journald logs.

### 2. Strict Shell Hygiene, Hard Timeouts & Dead-Man's-Switch Monitoring
- Begin every Bash job wrapper with `set -Eeuo pipefail`, explicit `IFS`, and an `ERR`/`EXIT` trap that emits structured failure metadata without leaking secrets.
- Enforce hard execution ceilings via GNU `timeout --kill-after=30s <limit>` (or systemd `RuntimeMaxSec=`) so stuck network sockets cannot hold locks indefinitely.
- Emit a completion metric or heartbeat check strictly *after* the workload exits zero so silent scheduler outages or skipped runs trigger missing-heartbeat alerts.

### 3. Reference Pattern (`ops/cron/guarded-ledger-rollup.sh`)

```console
#!/usr/bin/env bash
# Companion systemd timer: OnCalendar=*:0/15:00 UTC, RandomizedDelaySec=20s, Persistent=true
set -Eeuo pipefail
IFS=$'\n\t'

export PATH="/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin"
export TZ="UTC"
export LANG="C.UTF-8"
umask 027

readonly JOB_NAME="ledger-rollup"
readonly LOCK_FILE="${CRON_LOCK_DIR:-/var/lock}/${JOB_NAME}.lock"
readonly MAX_RUNTIME_SEC="${MAX_RUNTIME_SEC:-600}"
readonly MAX_JITTER_SEC="${MAX_JITTER_SEC:-20}"
readonly WORKER_BIN="${WORKER_BIN:-/usr/local/bin/ledger-rollup}"

log_json() {
  local level="$1" event="$2" detail="$3"
  printf '{"ts":"%s","job":"%s","level":"%s","event":"%s","detail":"%s"}\n' \
    "$(date -u +"%Y-%m-%dT%H:%M:%SZ")" "${JOB_NAME}" "${level}" "${event}" "${detail}"
}

on_err() {
  local exit_code="$?" line_no="$1"
  log_json "error" "job_failed" "exit=${exit_code} line=${line_no}" >&2
  exit "${exit_code}"
}
trap 'on_err "${LINENO}"' ERR

mkdir -p "$(dirname "${LOCK_FILE}")"
exec 200>"${LOCK_FILE}"
if ! flock -n 200; then
  log_json "warn" "overlap_skipped" "lock_held=${LOCK_FILE}"
  exit 0
fi

if (( MAX_JITTER_SEC > 0 )); then
  host_hash="$(hostname -s | cksum | awk '{print $1}')"
  jitter_sec="$(( host_hash % MAX_JITTER_SEC ))"
  sleep "${jitter_sec}"
fi

window_end="$(date -u +"%Y-%m-%dT%H:%M:00Z")"
window_start="$(date -u -d "15 minutes ago" +"%Y-%m-%dT%H:%M:00Z")"
log_json "info" "job_started" "window=${window_start}..${window_end}"

timeout --signal=SIGTERM --kill-after=30s "${MAX_RUNTIME_SEC}" \
  "${WORKER_BIN}" --window-start "${window_start}" --window-end "${window_end}"

log_json "info" "job_completed" "window=${window_start}..${window_end}"
if [[ -n "${HEARTBEAT_STAMP_FILE:-}" ]]; then
  date -u +"%s" > "${HEARTBEAT_STAMP_FILE}.tmp"
  mv -f "${HEARTBEAT_STAMP_FILE}.tmp" "${HEARTBEAT_STAMP_FILE}"
fi
```

## Cron Workspace & Architecture Baseline Check (Baseline CLI)

When implementing, refactoring, or auditing Cron modules, run the bundled zero-dependency, read-only workspace inspector (`node:fs`/`node:path` only, no `npm install` required) first to inspect `ops/cron/guarded-ledger-rollup.sh`, `Makefile`, `.gitattributes`, target `*.sh` files, and Cron architectural gates (`strictModeUtcAndErrTrap`, `nonBlockingFlockOverlapGuard`, `deterministicJitterAndHardTimeout`, `noBlockingFlockWaitOrEvalHygiene`) in one pass instead of manual file-by-file probing:

```console
node .agents/skills/cron/scripts/check-cron.mjs --json
```

*(If this skill was loaded from `.cursor/skills/cron`, `.claude/skills/cron`, `.windsurf/skills/cron`, or `skills/cron`, replace `.agents/skills/cron` with that skill directory path when running from the workspace root.)*

| Flag | Description |
| :--- | :--- |
| `--json` | Emit structured JSON workspace diagnostics with exit code `0` (`cronWrapperScriptReady`, `targetFilesFound`, `strictModeUtcAndErrTrap`, `nonBlockingFlockOverlapGuard`, `deterministicJitterAndHardTimeout`, `noBlockingFlockWaitOrEvalHygiene`, `strictPassed`, `recommendations`) |
| `--strict` | Exit with code 1 if `cronWrapperScriptReady`, `targetFilesFound`, `strictModeUtcAndErrTrap`, `nonBlockingFlockOverlapGuard`, `deterministicJitterAndHardTimeout`, or `noBlockingFlockWaitOrEvalHygiene` fail (supported alone or combined with `--json` / `--schema`) |
| `--schema` | Print resolved Cron manifest inventory, matched files per gate, and anti-pattern diagnostics |
| `--cwd <dir>` | Inspect a target workspace directory instead of the current working directory |

## Implementation Workflow

1. **Baseline Workspace Scan**: Run `node .agents/skills/cron/scripts/check-cron.mjs --json` from the workspace root first to capture active manifests, target file inventory, and baseline gate status in one read-only pass. Inspect crontab/systemd timer schedules, lockfile paths, timezone settings, timeout caps, and heartbeat telemetry before editing scheduled jobs.
2. Implement composable changes following `references/architecture-rules.md`.
3. Add or update deterministic tests covering nominal paths, boundary conditions, and failure states.
4. **Post-Edit Verification**: Run `node .agents/skills/cron/scripts/check-cron.mjs --strict` to verify workspace baseline invariants and walk through `references/verification-checklist.md` before finalizing.

## Additional References

- [Architecture Rules](./references/architecture-rules.md)
- [Verification Checklist](./references/verification-checklist.md)
