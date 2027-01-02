---
name: windows
description: "Production Windows automation and Win32 systems scripting with PowerShell 7 covering strict mode, Win32 Job Object process trees (`JOB_OBJECT_LIMIT_KILL_ON_JOB_CLOSE`), handle hygiene, and UTF-8 I/O. Includes bundled read-only workspace baseline inspector (`node .agents/skills/windows/scripts/check-windows.mjs --json`)."
license: MIT
metadata:
  category: "Windows Desktop Native"
  version: "2.4.1"
---

# Windows

Production Windows automation and Win32 systems scripting with PowerShell 7 covering strict mode, Win32 Job Object process trees (`JOB_OBJECT_LIMIT_KILL_ON_JOB_CLOSE`), handle hygiene, and UTF-8 I/O.

## Quick Start & Implementation Workflow

Install this skill and inspect the current workspace baseline:

```console
npx -y skills add TopazRogueArm/electron-webview2-desktop@windows -y && node .agents/skills/windows/scripts/check-windows.mjs --json
```

1. **Baseline Workspace Scan**: Run `node .agents/skills/windows/scripts/check-windows.mjs --json` (or `node .cursor/skills/windows/scripts/check-windows.mjs --json` / `node .claude/skills/windows/scripts/check-windows.mjs --json`) from the workspace root first to capture active manifests, target file inventory, and baseline gate status in one read-only pass (`node:fs`/`node:path` only, exit code `0`) before modifying files.
2. **Apply Architecture Rules**: Implement composable changes aligned with the JSON baseline report and the reference patterns below.
3. **Post-Edit Verification**: Run `node .agents/skills/windows/scripts/check-windows.mjs --strict` to verify all baseline gates pass before finalizing.

## When to Use

Apply this skill when working on tasks involving:

- Automating Windows services, child-process trees, scheduled tasks, or Win32 API calls from PowerShell
- Eliminating orphaned child processes on timeout or crash using Win32 Job Objects (`CreateJobObjectW`)
- Hardening PowerShell scripts with `Set-StrictMode -Version Latest`, `$ErrorActionPreference = 'Stop'`, and safe quoting
- Avoiding Windows path/encoding pitfalls (UTF-8 without BOM, `Join-Path`, handle leaks, and exit-code propagation)

## Architecture & Implementation Rules

### 1. Win32 Job Object Process Isolation & Deterministic Handle Teardown
- Bind spawned worker trees to a Win32 Job Object configured with `JOB_OBJECT_LIMIT_KILL_ON_JOB_CLOSE` (`0x2000`) via `CreateJobObjectW` and `SetInformationJobObject` so timeouts or parent termination cleanly reap grandchildren.
- Release every native `IntPtr` handle (`CloseHandle`) and `System.Diagnostics.Process` instance inside `try { ... } finally { ... }` blocks, checking `Marshal.GetLastWin32Error()` on every failed P/Invoke call.
- Never hardcode drive letters or user profile paths; compose paths with `Join-Path` against `$env:ProgramData`, `$env:LOCALAPPDATA`, or parameterized roots validated with `Resolve-Path`.

### 2. Service Lifecycle Hygiene, UTF-8 Discipline & Native Exit-Code Propagation
- Inspect `$LASTEXITCODE` explicitly after every native Windows CLI (`sc.exe`, `icacls.exe`, `schtasks.exe`) because non-zero native exits do not automatically throw terminating PowerShell exceptions unless `$PSNativeCommandUseErrorActionPreference = $true`.
- Standardize on UTF-8 without BOM (`[System.Text.UTF8Encoding]::new($false)`) when writing config JSON, YAML, or cross-platform artifacts from PowerShell.
- Run Windows services under dedicated least-privilege accounts (`NT SERVICE\<Name>` or gMSA) with explicit service recovery actions (`sc.exe failure`) rather than `LocalSystem`.

### 3. Reference Pattern (`scripts/windows/Invoke-JobSandbox.ps1`)

```powershell
#Requires -Version 7.0
[CmdletBinding()]
param(
    [Parameter(Mandatory)] [string]$FilePath,
    [string[]]$Arguments = @(),
    [ValidateRange(1, 3600)] [int]$TimeoutSeconds = 120
)
Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

if (-not ('Win32.JobSandbox' -as [type])) {
    Add-Type -Namespace 'Win32' -Name 'JobSandbox' -MemberDefinition @'
        [DllImport("kernel32.dll", CharSet = CharSet.Unicode, SetLastError = true)]
        public static extern IntPtr CreateJobObjectW(IntPtr lpJobAttributes, string lpName);
        [DllImport("kernel32.dll", SetLastError = true)]
        public static extern bool SetInformationJobObject(IntPtr hJob, int infoClass, ref JOBOBJECT_EXTENDED_LIMIT_INFORMATION lpInfo, uint cbInfo);
        [DllImport("kernel32.dll", SetLastError = true)]
        public static extern bool AssignProcessToJobObject(IntPtr hJob, IntPtr hProcess);
        [DllImport("kernel32.dll", SetLastError = true)]
        public static extern bool CloseHandle(IntPtr hObject);
        [StructLayout(LayoutKind.Sequential)]
        public struct JOBOBJECT_BASIC_LIMIT_INFORMATION {
            public long PerProcessUserTimeLimit; public long PerJobUserTimeLimit;
            public uint LimitFlags; public UIntPtr MinimumWorkingSetSize; public UIntPtr MaximumWorkingSetSize;
            public uint ActiveProcessLimit; public UIntPtr Affinity; public uint PriorityClass; public uint SchedulingClass;
        }
        [StructLayout(LayoutKind.Sequential)]
        public struct IO_COUNTERS { public ulong ReadOp, WriteOp, OtherOp, ReadTx, WriteTx, OtherTx; }
        [StructLayout(LayoutKind.Sequential)]
        public struct JOBOBJECT_EXTENDED_LIMIT_INFORMATION {
            public JOBOBJECT_BASIC_LIMIT_INFORMATION BasicLimitInformation;
            public IO_COUNTERS IoInfo;
            public UIntPtr ProcessMemoryLimit, JobMemoryLimit, PeakProcessMemoryUsed, PeakJobMemoryUsed;
        }
'@
}

$jobHandle = [Win32.JobSandbox]::CreateJobObjectW([IntPtr]::Zero, $null)
if ($jobHandle -eq [IntPtr]::Zero) { throw "CreateJobObjectW failed: $([Runtime.InteropServices.Marshal]::GetLastWin32Error())" }
$proc = [System.Diagnostics.Process]::new()
try {
    $info = [Win32.JobSandbox+JOBOBJECT_EXTENDED_LIMIT_INFORMATION]::new()
    $info.BasicLimitInformation.LimitFlags = 0x2000 # JOB_OBJECT_LIMIT_KILL_ON_JOB_CLOSE
    $cb = [uint32][Runtime.InteropServices.Marshal]::SizeOf($info)
    if (-not [Win32.JobSandbox]::SetInformationJobObject($jobHandle, 9, [ref]$info, $cb)) {
        throw "SetInformationJobObject failed: $([Runtime.InteropServices.Marshal]::GetLastWin32Error())"
    }
    $psi = [System.Diagnostics.ProcessStartInfo]::new($FilePath)
    $psi.UseShellExecute = $false
    foreach ($arg in $Arguments) { [void]$psi.ArgumentList.Add($arg) }
    $proc.StartInfo = $psi
    if (-not $proc.Start()) { throw "Failed to launch process: $FilePath" }
    if (-not [Win32.JobSandbox]::AssignProcessToJobObject($jobHandle, $proc.Handle)) {
        throw "AssignProcessToJobObject failed: $([Runtime.InteropServices.Marshal]::GetLastWin32Error())"
    }
    if (-not $proc.WaitForExit($TimeoutSeconds * 1000)) {
        throw "Process exceeded timeout of ${TimeoutSeconds}s; Job Object teardown will terminate tree."
    }
    [pscustomobject]@{ ExitCode = $proc.ExitCode; ProcessId = $proc.Id }
} finally {
    $proc.Dispose()
    [void][Win32.JobSandbox]::CloseHandle($jobHandle)
}
```

## Windows Workspace & Architecture Baseline Check (Baseline CLI)

When implementing, refactoring, or auditing Windows modules, run the bundled zero-dependency, read-only workspace inspector (`node:fs`/`node:path` only, no `npm install` required) first to inspect `scripts/windows/Invoke-JobSandbox.ps1`, `.gitattributes`, target `*.ps1` files, and Windows architectural gates (`ps7StrictModeAndErrorStop`, `win32JobObjectKillOnClose`, `discreteArgumentListAndFinallyCloseHandle`, `noInvokeExpressionOrCmdInterpolatedHygiene`) in one pass instead of manual file-by-file probing:

```console
node .agents/skills/windows/scripts/check-windows.mjs --json
```

*(If this skill was loaded from `.cursor/skills/windows`, `.claude/skills/windows`, `.windsurf/skills/windows`, or `skills/windows`, replace `.agents/skills/windows` with that skill directory path when running from the workspace root.)*

| Flag | Description |
| :--- | :--- |
| `--json` | Emit structured JSON workspace diagnostics with exit code `0` (`powershell7SandboxScriptReady`, `targetFilesFound`, `ps7StrictModeAndErrorStop`, `win32JobObjectKillOnClose`, `discreteArgumentListAndFinallyCloseHandle`, `noInvokeExpressionOrCmdInterpolatedHygiene`, `strictPassed`, `recommendations`) |
| `--strict` | Exit with code 1 if `powershell7SandboxScriptReady`, `targetFilesFound`, `ps7StrictModeAndErrorStop`, `win32JobObjectKillOnClose`, `discreteArgumentListAndFinallyCloseHandle`, or `noInvokeExpressionOrCmdInterpolatedHygiene` fail (supported alone or combined with `--json` / `--schema`) |
| `--schema` | Print resolved Windows manifest inventory, matched files per gate, and anti-pattern diagnostics |
| `--cwd <dir>` | Inspect a target workspace directory instead of the current working directory |

## Implementation Workflow

1. **Baseline Workspace Scan**: Run `node .agents/skills/windows/scripts/check-windows.mjs --json` from the workspace root first to capture active manifests, target file inventory, and baseline gate status in one read-only pass. Inspect PowerShell strict-mode headers, P/Invoke handle teardown blocks, native exit-code checks, and path resolution before editing Windows automation scripts.
2. Implement composable changes following `references/architecture-rules.md`.
3. Add or update deterministic tests covering nominal paths, boundary conditions, and failure states.
4. **Post-Edit Verification**: Run `node .agents/skills/windows/scripts/check-windows.mjs --strict` to verify workspace baseline invariants and walk through `references/verification-checklist.md` before finalizing.

## Additional References

- [Architecture Rules](./references/architecture-rules.md)
- [Verification Checklist](./references/verification-checklist.md)
