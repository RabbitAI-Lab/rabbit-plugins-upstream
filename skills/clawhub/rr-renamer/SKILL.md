---
name: rr-renamer
description: Use RenameRegex (RR.exe) as a generic Windows CLI bulk renamer from OpenClaw. Use when you need regex search/replace renames with preview (/p pretend), recursive renames (/r), files/dirs selection, and a safe preview→apply workflow. This skill provides a thin wrapper and logging; it does NOT define any specific normalization rules.
disable-model-invocation: true
---

# RR (RenameRegex) generic runner

## Assumptions

- `RR.exe` (RenameRegex) is available on PATH **from the environment that runs the command**.
  - Or pass the absolute executable path with `-RRPath`.
- Prefer running via **Windows PowerShell 7** (`pwsh.exe`) so Windows path semantics are authoritative.

## Safety defaults

- Always run **pretend preview first** (`/p`).
- Only run apply after **explicit user approval** in the chat.
- Never use `/f` (force overwrite) unless the user explicitly asks.
- Log every invocation.

## How to use

Use the bundled script to run RR.exe inside a chosen root folder.

- Preview:
  - provide RR arguments, script adds `/p` automatically
- Apply:
  - provide RR arguments, script runs without `/p`

In PowerShell 7, use the actual skill directory (not a fixed installation path):

```powershell
& "{baseDir}/scripts/rr_run.ps1" -Root $root -RRArgs $arguments -Pretend
```

Check the log. The script prints `OK` only if RR.exe exited with 0 and reported no skipped, conflicting or failed item; otherwise it throws. A failed apply may have renamed some items already, so read the log before retrying. The preview does not detect two sources that map to the same new name; look for duplicate targets in the log. After explicit approval only, replace -Pretend with -Apply for the reviewed arguments.

### RR.exe does not start

The published RR.exe 1.7.0 targets .NET Framework 2.0/3.5. On Windows without .NET Framework 3.5 it exits with code -2146232576 (0x80131700). To run it on .NET Framework 4 instead, save this as `RR.exe.config` next to `RR.exe`:

```xml
<?xml version="1.0"?>
<configuration>
  <startup useLegacyV2RuntimeActivationPolicy="true">
    <supportedRuntime version="v4.0"/>
    <supportedRuntime version="v2.0.50727"/>
  </startup>
</configuration>
```

### Force overwrite

The script refuses `/f` together with `/r`: RR.exe 1.7.0 deletes the same-named file in the root folder, not the one in the subfolder. Run `/f` one folder at a time.

### Regex argument quoting (PowerShell)

When calling from PowerShell, pass regex arguments like `\s+` as a *single backslash* string.
Recommended: use **single quotes** to avoid accidental escaping:

- `@('*', '\s+', '_', '/r', '/e')`
