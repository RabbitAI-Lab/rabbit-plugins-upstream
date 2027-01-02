#requires -version 7.0
<#
Generic runner for RenameRegex (RR.exe).

This script does not define any renaming rules; it only:
- changes directory to a target root
- optionally adds /p (pretend)
- runs RR.exe with provided arguments
- logs stdout/stderr

#>

param(
  [Parameter(Mandatory=$true)]
  [string]$Root,

  [switch]$Pretend,
  [switch]$Apply,

  [Parameter(Mandatory=$true)]
  [Alias('Args')]
  [string[]]$RRArgs,

  # Optional explicit RR.exe path. If omitted, uses RR.exe from PATH.
  [string]$RRPath = $null,

  # Optional log output directory. If omitted, defaults to %TEMP%\rr-renamer-logs
  [string]$LogDir = $null
)

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

if ($Pretend -and $Apply) {
  throw "Specify only one of -Pretend or -Apply"
}
if ($Apply -and ($RRArgs -contains '/p')) {
  throw "Remove /p from RRArgs when using -Apply; RR.exe would only pretend"
}
if (-not $Pretend -and -not $Apply) {
  $Pretend = $true
}

if (($RRArgs -contains '/f') -and ($RRArgs -contains '/r')) {
  throw "Refusing /f with /r: RR.exe 1.7.0 deletes the same-named file in the root folder instead of the one in the subfolder"
}

if (-not $LogDir) {
  $LogDir = Join-Path ([IO.Path]::GetTempPath()) "rr-renamer-logs"
}
# Resolve before changing directory, so relative paths keep their meaning.
$LogDir = $ExecutionContext.SessionState.Path.GetUnresolvedProviderPathFromPSPath($LogDir)
New-Item -ItemType Directory -Force -Path $LogDir | Out-Null
if ($RRPath -and (Test-Path -LiteralPath $RRPath)) { $RRPath = (Resolve-Path -LiteralPath $RRPath).ProviderPath }

$ts = Get-Date -Format "yyyyMMdd_HHmmss_fffffff"
$mode = $(if ($Apply) { "apply" } else { "pretend" })
$log = Join-Path $LogDir "rr_${mode}_${ts}.log"

function Write-Log([string]$s) {
  $s | Out-File -LiteralPath $log -Append -Encoding utf8BOM
}

# Add /p if pretend and not already present
if ($Pretend -and -not ($RRArgs -contains '/p')) {
  $RRArgs = $RRArgs + @('/p')
}

Push-Location -LiteralPath $Root
try {
  $rr = $(if ($RRPath) { $RRPath } else { 'RR.exe' })
  Write-Log "==> $rr $($RRArgs -join ' ')"
  $output = @(& $rr @RRArgs 2>&1 | ForEach-Object { "$_" })
  $code = $LASTEXITCODE
  if ($output.Count) { Write-Log ($output -join [Environment]::NewLine) }
  if ($code -eq -2146232576) {
    throw "RR.exe could not start: the .NET runtime it targets is missing. See 'RR.exe does not start' in SKILL.md. Log: $log"
  }
  if ($code -ne 0) { throw "RenameRegex exited with code $code. Log: $log" }

  # RR.exe exits 0 even when it skips items or cannot rename them.
  $problems = @($output | Where-Object {
    $_ -match '^WARNING: Could not move ' -or
    $_ -match '^Could not rename ' -or
    $_ -match ' cannot be accessed; too long\.$' -or
    ($Pretend -and -not ($RRArgs -contains '/f') -and $_ -match ' \(pretend\) \(already exists\)$')
  })
  if ($problems.Count) {
    $what = $(if ($Pretend) { "would fail" } else { "failed; other items may already be renamed" })
    throw "$($problems.Count) item(s) $what. First: $($problems[0]) Log: $log"
  }
  Write-Output "OK"
  Write-Output "LOG: $log"
} finally {
  Pop-Location
}
