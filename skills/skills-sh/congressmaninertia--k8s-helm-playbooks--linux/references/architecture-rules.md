# Linux — Detailed Architecture Guide (Linux / Hardened `systemd` Unit Sandboxing, cgroups v2 Resource Caps & Journald)

## 1. `systemd` Least-Privilege Sandboxing & Seccomp Confinement

- Isolate Linux services with `DynamicUser=yes` (or a dedicated nologin system user), `NoNewPrivileges=true`, `ProtectSystem=strict`, `ProtectHome=true`, `PrivateTmp=true`, `PrivateDevices=true`, and empty `CapabilityBoundingSet=` unless an explicit capability is required.
- Restrict kernel attack surface further with `SystemCallArchitectures=native`, `SystemCallFilter=@system-service`, `RestrictAddressFamilies=AF_INET AF_INET6 AF_UNIX`, `LockPersonality=true`, and `MemoryDenyWriteExecute=true` (for non-JIT native binaries).
- Grant writable filesystem access strictly through declarative `StateDirectory=`, `RuntimeDirectory=`, and `LogsDirectory=` directives rather than loosening global directory permissions.
- Score every unit file with `systemd-analyze security <unit>.service` and `systemd-analyze verify <unit>.service` during CI/packaging to catch typos and regressions in exposure score.
- Load secrets via `LoadCredentialEncrypted=` or mode `0600` `EnvironmentFile=` owned by root rather than placing sensitive tokens inline inside world-readable unit definitions.

## 2. cgroups v2 Resource Quotas, Watchdog Supervision & Live Diagnostics

- Enforce hard cgroups v2 guardrails (`MemoryHigh`, `MemoryMax`, `CPUQuota`, `TasksMax`, `LimitNOFILE`) so a runaway worker triggers controlled backpressure or isolated restart instead of invoking the host OOM killer on critical neighbors.
- Use `Type=notify` with `WatchdogSec=30s`, `Restart=on-failure`, and bounded `StartLimitBurst`/`StartLimitIntervalSec` so wedged event loops recover automatically without crash-looping silently.
- Triage Linux incidents methodically using `journalctl -u <unit> --since`, `ss -tulpn`, `vmstat`/`iostat`, `/proc/<pid>/limits`, and `systemd-cgtop` before guessing at kernel sysctl tweaks.
- Configure `journald.conf` with explicit `SystemMaxUse=` and `MaxRetentionSec=` ceilings so verbose failure bursts never exhaust `/var/log` disk space.
- Persist tuned sysctl parameters cleanly under `/etc/sysctl.d/99-*.conf` and verify live application with `sysctl --system` rather than one-off `sysctl -w` commands lost on reboot.
