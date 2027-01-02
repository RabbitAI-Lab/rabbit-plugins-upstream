# Cron — Detailed Architecture Guide (POSIX Bash / systemd Timers (`flock`, UTC Scheduling, Jitter & Idempotency))

## 1. Overlap Prevention (`flock`), UTC Timekeeping & Idempotent Windows

- Wrap every recurring script in a non-blocking exclusive lock (`flock -n 200`) on a dedicated lockfile (e.g., `/var/lock/<job>.lock`) so slow runs never pile up into overlapping processes.
- Schedule all recurring jobs in explicit `TZ=UTC` (never local DST-shifting timezones) and pass deterministic time-window boundaries (`--window-start` / `--window-end`) so catch-up replays stay idempotent.
- Prefer systemd `.timer` units (`OnCalendar=`, `RandomizedDelaySec=`, `Persistent=true`, `MemoryMax=`, `RuntimeMaxSec=`) over bare `/etc/crontab` entries on modern Linux hosts for native cgroup isolation and journald logs.
- Never rely on `cron` inheriting an interactive login shell environment: set `PATH`, `LANG=C.UTF-8`, `TZ=UTC`, and `umask 027` explicitly at the top of every wrapper script.
- Inject bounded host-seeded jitter before calling shared databases or third-party APIs so fleet-wide `:00` schedules never synchronize into traffic storms.

## 2. Strict Shell Hygiene, Hard Timeouts & Dead-Man's-Switch Monitoring

- Begin every Bash job wrapper with `set -Eeuo pipefail`, explicit `IFS`, and an `ERR`/`EXIT` trap that emits structured failure metadata without leaking secrets.
- Enforce hard execution ceilings via GNU `timeout --kill-after=30s <limit>` (or systemd `RuntimeMaxSec=`) so stuck network sockets cannot hold locks indefinitely.
- Emit a completion metric or heartbeat check strictly *after* the workload exits zero so silent scheduler outages or skipped runs trigger missing-heartbeat alerts.
- Write job outputs to temp files and rename atomically (`mv -f`) so downstream readers never observe half-written reports or partial SQL dumps.
- Validate wrapper scripts with `shellcheck -S warning` and test lock-contention behavior by running two concurrent invocations in CI.
