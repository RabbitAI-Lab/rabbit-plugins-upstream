# Linux — Pre-Release Verification Checklist

## 1. Configuration & Baseline Gates

- [ ] Every production unit runs non-root (`DynamicUser=yes` or dedicated nologin user) with `NoNewPrivileges=true`, `ProtectSystem=strict`, `ProtectHome=true`, and empty `CapabilityBoundingSet=`.
- [ ] Explicit cgroups v2 caps (`MemoryHigh`, `MemoryMax`, `CPUQuota`, `TasksMax`, `LimitNOFILE`) and bounded `StartLimitBurst` settings are declared.
- [ ] `systemd-analyze verify` exits `0` and `systemd-analyze security` scores `<= 2.0 SAFE`.

## 2. Runtime & Reliability Verification

- [ ] Static unit inspection and `systemd-analyze verify` confirm `Type=notify`, `WatchdogSec=30s`, and bounded `StartLimitBurst` declarations are valid.
- [ ] Read-only unit inspection confirms `KillMode=mixed`, `KillSignal=SIGTERM`, and bounded `TimeoutStopSec` are declared for graceful shutdown.
- [ ] Read-only `journalctl --disk-usage` and `sysctl -a` inspection confirms journal disk utilization and active kernel parameters match operational baselines without mutating host files.
