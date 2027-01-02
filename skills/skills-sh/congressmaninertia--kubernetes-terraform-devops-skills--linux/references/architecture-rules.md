# Linux — Detailed Architecture Guide (Linux / Hardened `systemd` Unit Sandboxing, cgroups v2 Resource Caps & Journald)

## 1. `systemd` Least-Privilege Sandboxing & Seccomp Confinement

- Isolate Linux services with `DynamicUser=yes` (or a dedicated nologin system user), `NoNewPrivileges=true`, `ProtectSystem=strict`, `ProtectHome=true`, `PrivateTmp=true`, `PrivateDevices=true`, and empty `CapabilityBoundingSet=` unless an explicit capability is required.
- Restrict kernel attack surface further with `SystemCallArchitectures=native`, `SystemCallFilter=@system-service`, `RestrictAddressFamilies=AF_INET AF_INET6 AF_UNIX`, `LockPersonality=true`, and `MemoryDenyWriteExecute=true` (for non-JIT native binaries).
- Grant writable filesystem access strictly through declarative `StateDirectory=`, `RuntimeDirectory=`, and `LogsDirectory=` directives rather than loosening global directory permissions.
- Score every unit file statically with `systemd-analyze security <unit>.service` and `systemd-analyze verify <unit>.service` during CI/packaging to catch typos and regressions in exposure score.
- Reference secrets declaratively via `LoadCredentialEncrypted=` or restricted `EnvironmentFile=` definitions rather than placing sensitive tokens inline inside unit files.

## 2. cgroups v2 Resource Quotas, Watchdog Supervision & Read-Only Host Diagnostics

- Enforce hard cgroups v2 guardrails (`MemoryHigh`, `MemoryMax`, `CPUQuota`, `TasksMax`, `LimitNOFILE`) so a runaway worker triggers controlled backpressure or isolated restart instead of invoking the host OOM killer on critical neighbors.
- Use `Type=notify` with `WatchdogSec=30s`, `Restart=on-failure`, and bounded `StartLimitBurst`/`StartLimitIntervalSec` so wedged event loops recover automatically without crash-looping silently.
- Inspect Linux host state strictly read-only using `journalctl -u <unit> --since`, `journalctl --disk-usage`, `sysctl -a`, `ss -tulpn`, `vmstat`/`iostat`, `/proc/<pid>/limits`, and `systemd-cgtop`.
- Audit journal storage consumption read-only with `journalctl --disk-usage` and `journalctl --verify` to confirm bounded retention and log integrity without modifying host configuration files.
- Inspect active kernel parameters read-only with `sysctl -a` and `/proc/sys` reads rather than mutating live kernel parameters or writing host system files.
