---
name: linux
description: "Production Linux systems engineering covering hardened `systemd` unit sandboxing (`DynamicUser`, `ProtectSystem=strict`, seccomp filters), cgroups v2 memory/CPU quotas, watchdogs, and read-only kernel/journal inspection. Includes bundled read-only workspace baseline inspector (`node .agents/skills/linux/scripts/check-linux.mjs --json`)."
license: MIT
metadata:
  category: "Operating Systems & Env"
  version: "2.4.4"
---

# Linux

Production Linux systems engineering covering hardened `systemd` unit sandboxing (`DynamicUser`, `ProtectSystem=strict`, seccomp filters), cgroups v2 memory/CPU quotas, watchdogs, and read-only kernel/journal inspection.

## Mandatory Step 1 — Run Workspace Baseline Inspector First

**CRITICAL PREREQUISITE:** Before generating, reviewing, or modifying any code with this skill, you MUST execute the bundled read-only diagnostic script (`scripts/check-linux.mjs --json`) via your Shell/Bash tool to load the live workspace AST, compiler, and dependency baseline JSON:

```console
node .agents/skills/linux/scripts/check-linux.mjs --json
```

1. **Mandatory Baseline Scan (Do Not Skip)**: Run `node .agents/skills/linux/scripts/check-linux.mjs --json` from the workspace root first (or if installed globally/per-agent under `~/.agents/skills/linux`, `~/.claude/skills/linux`, `.cursor/skills/linux/scripts/check-linux.mjs`, or `.claude/skills/linux/scripts/check-linux.mjs`, execute `node "<skill-folder-path>/scripts/check-linux.mjs" --json` relative to this `SKILL.md` file) and parse `detectedPackages`, `configsFound`, `gates`, and `recommendations` before proposing changes.
2. **Apply Architecture Rules**: Implement composable changes aligned with the JSON baseline report and the reference patterns below.
3. **Post-Edit Verification**: Run `node .agents/skills/linux/scripts/check-linux.mjs --strict` to verify all baseline gates pass before finalizing.

## When to Use

Apply this skill when working on tasks involving:

- Auditing Linux service unit manifests for `systemd` sandboxing (`DynamicUser=yes`, `ProtectSystem=strict`, `SystemCallFilter`)
- Reviewing cgroups v2 `MemoryMax`, `CPUQuota`, `TasksMax`, and `LimitNOFILE` directives in service unit specs
- Diagnosing Linux performance bottlenecks read-only across CPU, memory pressure, sockets, `sysctl -a`, and `journalctl --disk-usage`
- Inspecting graceful `SIGTERM` shutdown lifecycles, `sd_notify` readiness, and watchdog supervision declarations

## Architecture & Implementation Rules

### 1. `systemd` Least-Privilege Sandboxing & Seccomp Confinement
- Isolate Linux services with `DynamicUser=yes` (or a dedicated nologin system user), `NoNewPrivileges=true`, `ProtectSystem=strict`, `ProtectHome=true`, `PrivateTmp=true`, `PrivateDevices=true`, and empty `CapabilityBoundingSet=` unless an explicit capability is required.
- Restrict kernel attack surface further with `SystemCallArchitectures=native`, `SystemCallFilter=@system-service`, `RestrictAddressFamilies=AF_INET AF_INET6 AF_UNIX`, `LockPersonality=true`, and `MemoryDenyWriteExecute=true` (for non-JIT native binaries).
- Grant writable filesystem access strictly through declarative `StateDirectory=`, `RuntimeDirectory=`, and `LogsDirectory=` directives rather than loosening global directory permissions.

### 2. cgroups v2 Resource Quotas, Watchdog Supervision & Read-Only Host Diagnostics
- Enforce hard cgroups v2 guardrails (`MemoryHigh`, `MemoryMax`, `CPUQuota`, `TasksMax`, `LimitNOFILE`) so a runaway worker triggers controlled backpressure or isolated restart instead of invoking the host OOM killer on critical neighbors.
- Use `Type=notify` with `WatchdogSec=30s`, `Restart=on-failure`, and bounded `StartLimitBurst`/`StartLimitIntervalSec` so wedged event loops recover automatically without crash-looping silently.
- Inspect Linux host state strictly read-only using `journalctl -u <unit> --since`, `journalctl --disk-usage`, `sysctl -a`, `ss -tulpn`, `vmstat`/`iostat`, `/proc/<pid>/limits`, and `systemd-cgtop`.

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

When implementing, refactoring, or auditing Linux modules, run the bundled zero-dependency, read-only workspace inspector (`node:fs`/`node:path` only, no `npm install` required) first to inspect `deploy/systemd/ledger-worker.service`, `systemd/ledger-worker.service`, target `*.service` files, and Linux architectural gates (`dynamicUserAndFilesystemSandboxing`, `cgroupsV2ResourceQuotas`, `syscallFilterAndEmptyCapabilitySet`, `noRootUserOrUnconfinedSystemdServiceHygiene`) in one pass instead of manual file-by-file probing:

```console
node .agents/skills/linux/scripts/check-linux.mjs --json
```

*(If this skill was loaded from `.cursor/skills/linux`, `.claude/skills/linux`, `.windsurf/skills/linux`, or `skills/linux`, replace `.agents/skills/linux` with that skill directory path when running from the workspace root.)*

| Flag | Description |
| :--- | :--- |
| `--json` | Emit structured JSON workspace diagnostics with exit code `0` (`systemdServiceUnitReady`, `targetFilesFound`, `dynamicUserAndFilesystemSandboxing`, `cgroupsV2ResourceQuotas`, `syscallFilterAndEmptyCapabilitySet`, `noRootUserOrUnconfinedSystemdServiceHygiene`, `strictPassed`, `recommendations`) |
| `--strict` | Exit with code 1 if `systemdServiceUnitReady`, `targetFilesFound`, `dynamicUserAndFilesystemSandboxing`, `cgroupsV2ResourceQuotas`, `syscallFilterAndEmptyCapabilitySet`, or `noRootUserOrUnconfinedSystemdServiceHygiene` fail (supported alone or combined with `--json` / `--schema`) |
| `--schema` | Print resolved Linux manifest inventory, matched files per gate, and anti-pattern diagnostics |
| `--cwd <dir>` | Inspect a target workspace directory instead of the current working directory |

## Implementation Workflow

1. **Baseline Workspace Scan**: Run `node .agents/skills/linux/scripts/check-linux.mjs --json` from the workspace root first to capture active manifests, target file inventory, and baseline gate status in one read-only pass. Inspect repository systemd unit files, cgroups v2 quota declarations, `sysctl -a` baselines, and `systemd-analyze security` exposure ratings read-only without modifying host system services.
2. Implement composable changes following `references/architecture-rules.md`.
3. Add or update deterministic tests covering nominal paths, boundary conditions, and failure states.
4. **Post-Edit Verification**: Run `node .agents/skills/linux/scripts/check-linux.mjs --strict` to verify workspace baseline invariants and walk through `references/verification-checklist.md` before finalizing.

## Additional References

- [Architecture Rules](./references/architecture-rules.md)
- [Verification Checklist](./references/verification-checklist.md)
