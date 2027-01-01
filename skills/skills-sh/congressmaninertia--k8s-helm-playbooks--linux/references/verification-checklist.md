# Linux — Pre-Release Verification Checklist

## 1. Configuration & Baseline Gates

- [ ] Every production unit runs non-root (`DynamicUser=yes` or dedicated nologin user) with `NoNewPrivileges=true`, `ProtectSystem=strict`, `ProtectHome=true`, and empty `CapabilityBoundingSet=`.
- [ ] Explicit cgroups v2 caps (`MemoryHigh`, `MemoryMax`, `CPUQuota`, `TasksMax`, `LimitNOFILE`) and bounded `StartLimitBurst` settings are declared.
- [ ] `systemd-analyze verify` exits `0` and `systemd-analyze security` scores `<= 2.0 SAFE`.

## 2. Runtime & Reliability Verification

- [ ] Service sends `READY=1` and periodic `WATCHDOG=1` heartbeats under `Type=notify`, restarting cleanly if artificially stalled past `WatchdogSec`.
- [ ] `systemctl stop` drains in-flight jobs via `SIGTERM` within `TimeoutStopSec` without orphan subprocesses.
- [ ] `journalctl -u ledger-worker` captures structured stdout/stderr logs within bounded journald disk retention limits.
