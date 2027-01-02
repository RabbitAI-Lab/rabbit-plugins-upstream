# Windows — Detailed Architecture Guide (PowerShell 7 / Win32 P/Invoke (`kernel32.dll` Job Objects, Strict Mode & Teardown))

## 1. Win32 Job Object Process Isolation & Deterministic Handle Teardown

- Bind spawned worker trees to a Win32 Job Object configured with `JOB_OBJECT_LIMIT_KILL_ON_JOB_CLOSE` (`0x2000`) via `CreateJobObjectW` and `SetInformationJobObject` so timeouts or parent termination cleanly reap grandchildren.
- Release every native `IntPtr` handle (`CloseHandle`) and `System.Diagnostics.Process` instance inside `try { ... } finally { ... }` blocks, checking `Marshal.GetLastWin32Error()` on every failed P/Invoke call.
- Never hardcode drive letters or user profile paths; compose paths with `Join-Path` against `$env:ProgramData`, `$env:LOCALAPPDATA`, or parameterized roots validated with `Resolve-Path`.
- Prefer `ArgumentList` arrays over raw command-line string concatenation when launching Win32 binaries (`ProcessStartInfo.ArgumentList`) to eliminate Windows quoting and `cmd.exe` metacharacter injection bugs.
- Set `Set-StrictMode -Version Latest` and `$ErrorActionPreference = 'Stop'` at the entry point of every module and automation script so null dereferences and native errors fail closed.

## 2. Service Lifecycle Hygiene, UTF-8 Discipline & Native Exit-Code Propagation

- Inspect `$LASTEXITCODE` explicitly after every native Windows CLI (`sc.exe`, `icacls.exe`, `schtasks.exe`) because non-zero native exits do not automatically throw terminating PowerShell exceptions unless `$PSNativeCommandUseErrorActionPreference = $true`.
- Standardize on UTF-8 without BOM (`[System.Text.UTF8Encoding]::new($false)`) when writing config JSON, YAML, or cross-platform artifacts from PowerShell.
- Run Windows services under dedicated least-privilege accounts (`NT SERVICE\<Name>` or gMSA) with explicit service recovery actions (`sc.exe failure`) rather than `LocalSystem`.
- Validate scripts with `Invoke-ScriptAnalyzer` (PSScriptAnalyzer) in CI, disallowing unapproved verbs, aliased cmdlets, and plaintext credential parameters (`[SecureString]`/`[PSCredential]` only).
- Guard idempotent Windows configuration changes with `-WhatIf`/`SupportsShouldProcess` so operators can audit state diffs before mutating registry or service ACLs.
