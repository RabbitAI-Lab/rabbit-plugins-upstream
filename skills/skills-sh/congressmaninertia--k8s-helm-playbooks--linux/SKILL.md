---
name: linux
description: "Production Linux systems engineering covering hardened `systemd` unit sandboxing (`DynamicUser`, `ProtectSystem=strict`, seccomp filters), cgroups v2 memory/CPU quotas, watchdogs, and diagnostic triage."
license: MIT
metadata:
  category: "Operating Systems & Env"
  version: "2.4.0"
---

# Linux

Production Linux systems engineering covering hardened `systemd` unit sandboxing (`DynamicUser`, `ProtectSystem=strict`, seccomp filters), cgroups v2 memory/CPU quotas, watchdogs, and diagnostic triage.

## When to Use

Apply this skill when working on tasks involving:

- Hardening Linux background daemons with `systemd` sandboxing (`DynamicUser=yes`, `ProtectSystem=strict`, `SystemCallFilter`)
- Bounding service blast radius via cgroups v2 `MemoryMax`, `CPUQuota`, `TasksMax`, and `LimitNOFILE` directives
- Diagnosing Linux performance bottlenecks across CPU, memory pressure, file descriptors, sockets, and journald logs
- Configuring graceful `SIGTERM` reload/shutdown lifecycles, `sd_notify` readiness, and watchdog supervision

## Workspace & Compiler Baseline Check (Step 1)

When this skill is active in an AI coding agent (`Cursor`, `Claude Code`, `Windsurf`, `OpenCode`, `Codex`, or `Cline`), immediately run the bundled `check-linux.mjs --json` workspace diagnostic script from the project root as Step 1 before generating, refactoring, or reviewing code:

```console
node .agents/skills/linux/scripts/check-linux.mjs --json || node .claude/skills/linux/scripts/check-linux.mjs --json || node .cursor/skills/linux/scripts/check-linux.mjs --json
```

*(Automatically resolves whether the skill is installed at `.agents/skills/linux/scripts/check-linux.mjs`, `.claude/skills/linux/scripts/check-linux.mjs`, or `.cursor/skills/linux/scripts/check-linux.mjs`.)*

## Architecture & Implementation Rules

### 1. `systemd` Least-Privilege Sandboxing & Seccomp Confinement
- Isolate Linux services with `DynamicUser=yes` (or a dedicated nologin system user), `NoNewPrivileges=true`, `ProtectSystem=strict`, `ProtectHome=true`, `PrivateTmp=true`, `PrivateDevices=true`, and empty `CapabilityBoundingSet=` unless an explicit capability is required.
- Restrict kernel attack surface further with `SystemCallArchitectures=native`, `SystemCallFilter=@system-service`, `RestrictAddressFamilies=AF_INET AF_INET6 AF_UNIX`, `LockPersonality=true`, and `MemoryDenyWriteExecute=true` (for non-JIT native binaries).
- Grant writable filesystem access strictly through declarative `StateDirectory=`, `RuntimeDirectory=`, and `LogsDirectory=` directives rather than loosening global directory permissions.

### 2. cgroups v2 Resource Quotas, Watchdog Supervision & Live Diagnostics
- Enforce hard cgroups v2 guardrails (`MemoryHigh`, `MemoryMax`, `CPUQuota`, `TasksMax`, `LimitNOFILE`) so a runaway worker triggers controlled backpressure or isolated restart instead of invoking the host OOM killer on critical neighbors.
- Use `Type=notify` with `WatchdogSec=30s`, `Restart=on-failure`, and bounded `StartLimitBurst`/`StartLimitIntervalSec` so wedged event loops recover automatically without crash-looping silently.
- Triage Linux incidents methodically using `journalctl -u <unit> --since`, `ss -tulpn`, `vmstat`/`iostat`, `/proc/<pid>/limits`, and `systemd-cgtop` before guessing at kernel sysctl tweaks.

### 3. Reference Pattern (`deploy/systemd/ledger-worker.service`)

```ini
[Unit]
Description=Ledger Settlement Background Worker
Documentation=man:ledger-worker(8)
After=network-online.target time-sync.target
Wants=network-online.target
StartLimitIntervalSec=120
StartLimitBurst=5

[Service]
Type=notify
DynamicUser=yes
RuntimeDirectory=ledger-worker
RuntimeDirectoryMode=0750
StateDirectory=ledger-worker
StateDirectoryMode=0750
WorkingDirectory=/opt/ledger
EnvironmentFile=-/etc/ledger/worker.env
ExecStart=/opt/ledger/bin/ledger-worker --state-dir=/var/lib/ledger-worker --metrics-port=9108
ExecReload=/bin/kill -HUP $MAINPID

# Supervision & graceful drain
Restart=on-failure
RestartSec=3s
WatchdogSec=30s
TimeoutStartSec=30s
TimeoutStopSec=45s
KillMode=mixed
KillSignal=SIGTERM

# cgroups v2 resource bounds
CPUQuota=150%
MemoryHigh=768M
MemoryMax=1G
TasksMax=128
LimitNOFILE=65536
OOMPolicy=kill

# Filesystem, privilege, and syscall sandboxing
NoNewPrivileges=true
CapabilityBoundingSet=
AmbientCapabilities=
ProtectSystem=strict
ProtectHome=true
PrivateTmp=true
PrivateDevices=true
ProtectKernelTunables=true
ProtectKernelModules=true
ProtectKernelLogs=true
ProtectControlGroups=true
ProtectClock=true
ProtectHostname=true
RestrictRealtime=true
RestrictSUIDSGID=true
LockPersonality=true
MemoryDenyWriteExecute=true
RestrictNamespaces=true
RestrictAddressFamilies=AF_INET AF_INET6 AF_UNIX
SystemCallArchitectures=native
SystemCallFilter=@system-service
SystemCallFilter=~@privileged @resources @mount @reboot @swap @debug
UMask=0027

StandardOutput=journal
StandardError=journal
SyslogIdentifier=ledger-worker

[Install]
WantedBy=multi-user.target
```

## Linux Workspace & Architecture Baseline Check (Baseline CLI)

When implementing, refactoring, or auditing Linux modules, use the bundled read-only workspace inspector to inspect `deploy/systemd/ledger-worker.service`, `systemd/ledger-worker.service`, target `*.service` files, and Linux architectural gates (`dynamicUserAndFilesystemSandboxing`, `cgroupsV2ResourceQuotas`, `syscallFilterAndEmptyCapabilitySet`, `noRootUserOrUnconfinedSystemdServiceHygiene`) before modifying files:

```console
node .agents/skills/linux/scripts/check-linux.mjs --json
```

*(If loaded from `.cursor/skills/linux` or `.claude/skills/linux`, run the corresponding `scripts/check-linux.mjs` path from the workspace root.)*

| Flag | Description |
| :--- | :--- |
| `--json` | Emit structured JSON workspace diagnostics (`systemdServiceUnitReady`, `targetFilesFound`, `dynamicUserAndFilesystemSandboxing`, `cgroupsV2ResourceQuotas`, `syscallFilterAndEmptyCapabilitySet`, `noRootUserOrUnconfinedSystemdServiceHygiene`, `strictPassed`, `recommendations`) |
| `--strict` | Exit with code 1 if `systemdServiceUnitReady`, `targetFilesFound`, `dynamicUserAndFilesystemSandboxing`, `cgroupsV2ResourceQuotas`, `syscallFilterAndEmptyCapabilitySet`, or `noRootUserOrUnconfinedSystemdServiceHygiene` fail (supported alone or combined with `--json` / `--schema`) |
| `--schema` | Print resolved Linux manifest inventory, matched files per gate, and anti-pattern diagnostics |
| `--cwd <dir>` | Inspect a target workspace directory instead of the current working directory |

## Implementation Workflow

1. Inspect existing systemd unit files, cgroups v2 quotas, file permissions, and `systemd-analyze security` exposure ratings before modifying Linux host services. Run `node .agents/skills/linux/scripts/check-linux.mjs --json` from the workspace root to inspect active workspace baseline settings in one read-only pass.
2. Implement composable changes following `references/architecture-rules.md`.
3. Add or update deterministic tests covering nominal paths, boundary conditions, and failure states.
4. Verify workspace baseline invariants with `node .agents/skills/linux/scripts/check-linux.mjs --strict` and walk through `references/verification-checklist.md` before finalizing.

## Additional References

- [Architecture Rules](./references/architecture-rules.md)
- [Verification Checklist](./references/verification-checklist.md)
