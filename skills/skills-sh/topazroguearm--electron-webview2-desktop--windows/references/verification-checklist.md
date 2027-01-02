# Windows — Pre-Release Verification Checklist

## 1. Configuration & Baseline Gates

- [ ] Scripts declare `#Requires -Version 7.0`, `Set-StrictMode -Version Latest`, and `$ErrorActionPreference = 'Stop'`.
- [ ] Every Win32 handle (`CloseHandle`) and `Process` object is released inside `try/finally` with `GetLastWin32Error()` checks.
- [ ] Process invocations pass discrete `ArgumentList` items with zero hardcoded drive letters or `cmd /c` string interpolation.

## 2. Runtime & Reliability Verification

- [ ] `Invoke-ScriptAnalyzer` passes with zero errors or security warnings.
- [ ] Timeout tests spawning nested child processes confirm all grandchild processes terminate immediately when the Job Object handle closes.
- [ ] Non-zero child exit codes propagate deterministically to the caller without silent success masking.
