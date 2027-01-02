#!/usr/bin/env node
// check-windows.mjs — Bespoke workspace & architecture diagnostic inspector for `windows` (Windows)
// Stack: PowerShell 7 / Win32 P/Invoke (kernel32.dll Job Objects, Strict Mode & Teardown)
// Repository Baseline Suite: TopazRogueArm/electron-webview2-desktop (edition c7b80283104a)
import fs from 'node:fs';
import path from 'node:path';
import minimist from 'minimist';

const SKILL_SLUG = "windows";
const SKILL_TITLE = "Windows";
const STACK_LABEL = "PowerShell 7 / Win32 P/Invoke (kernel32.dll Job Objects, Strict Mode & Teardown)";
const SCRIPT_NAME = "check-windows.mjs";
const REPO_BASELINE_SUITE = "TopazRogueArm/electron-webview2-desktop#windows@c7b80283104a";
const REFERENCE_TARGET_FILE = "scripts/windows/Invoke-JobSandbox.ps1";
const MAX_READ_BYTES = 256 * 1024;
const SKIP_DIRS = new Set(['node_modules', '.git', 'target', '.venv', 'venv', 'dist', 'build', '.next']);

const CONFIG_CANDIDATES = ["scripts/windows/Invoke-JobSandbox.ps1", ".gitattributes"];
const SEARCH_DIRS = ["scripts/windows", "scripts", "."];
const TARGET_EXTENSIONS = [".ps1"];

const CONFIG_MARKER_RE = /#Requires\s+-Version\s+7\.0|Set-StrictMode|CreateJobObjectW/m;
const PS7_STRICT_MODE_AND_ERROR_STOP_RE = /#Requires\s+-Version\s+7\.0[\s\S]*?Set-StrictMode\s+-Version\s+Latest[\s\S]*?\$ErrorActionPreference\s*=\s*['\"]Stop['\"]/;
const WIN32_JOB_OBJECT_KILL_ON_CLOSE_RE = /\bCreateJobObjectW\b[\s\S]*?0x2000[\s\S]*?\bAssignProcessToJobObject\b/;
const DISCRETE_ARGUMENT_LIST_AND_FINALLY_CLOSE_HANDLE_RE = /\$psi\.UseShellExecute\s*=\s*\$false[\s\S]*?\$psi\.ArgumentList\.Add[\s\S]*?finally\s*\{[\s\S]*?\bCloseHandle\b/;
const NO_INVOKE_EXPRESSION_OR_CMD_INTERPOLATED_HYGIENE_ANTI_RE = /\bInvoke-Expression\b|\biex\s+|\bcmd(?:\.exe)?\s+\/c\b/;

function parseArgs(argv) {
  const parsed = minimist(argv, { boolean: ['json', 'strict', 'schema'], string: ['cwd'] });
  const rawCwd = parsed.cwd || (Array.isArray(parsed._) && parsed._[0]) || process.cwd();
  return {
    json: Boolean(parsed.json),
    strict: Boolean(parsed.strict),
    schema: Boolean(parsed.schema),
    cwd: path.resolve(String(rawCwd)),
  };
}

function resolveWorkspaceRoot(inputDir) {
  const realCwd = fs.realpathSync(inputDir);
  if (!fs.statSync(realCwd).isDirectory()) {
    throw new Error(`Workspace path is not a directory: ${inputDir}`);
  }
  return realCwd;
}

function resolveSafePath(realCwd, candidatePath) {
  try {
    const realTarget = fs.realpathSync(candidatePath);
    const rel = path.relative(realCwd, realTarget);
    if (rel === '..' || rel.startsWith(`..${path.sep}`) || path.isAbsolute(rel)) {
      return null;
    }
    return realTarget;
  } catch {
    return null;
  }
}

function statFileSafe(realCwd, relPath) {
  const realTarget = resolveSafePath(realCwd, path.join(realCwd, relPath));
  if (!realTarget) return null;
  try {
    const stat = fs.statSync(realTarget);
    return stat.isFile() ? stat : null;
  } catch {
    return null;
  }
}

function hasNonEmptyFile(realCwd, relPath) {
  const stat = statFileSafe(realCwd, relPath);
  return stat !== null && stat.size > 0;
}

function hasDirSafe(realCwd, relPath) {
  const realTarget = resolveSafePath(realCwd, path.join(realCwd, relPath));
  if (!realTarget) return false;
  try {
    return fs.statSync(realTarget).isDirectory();
  } catch {
    return false;
  }
}

function readFileBounded(realCwd, targetPath) {
  const realTarget = resolveSafePath(realCwd, targetPath);
  if (!realTarget) {
    return { exists: false, text: '', truncated: false, error: null };
  }
  let fd = null;
  try {
    fd = fs.openSync(realTarget, 'r');
    const stat = fs.fstatSync(fd);
    if (!stat.isFile()) {
      return { exists: false, text: '', truncated: false, error: null };
    }
    const bytesToRead = Math.min(stat.size, MAX_READ_BYTES);
    const buffer = Buffer.alloc(bytesToRead);
    let offset = 0;
    while (offset < bytesToRead) {
      const n = fs.readSync(fd, buffer, offset, bytesToRead - offset, offset);
      if (n <= 0) break;
      offset += n;
    }
    return {
      exists: true,
      text: buffer.subarray(0, offset).toString('utf-8').replace(/^\uFEFF/, ''),
      truncated: stat.size > MAX_READ_BYTES,
      error: null,
    };
  } catch (err) {
    return {
      exists: true,
      text: '',
      truncated: false,
      error: err instanceof Error ? err.message : String(err),
    };
  } finally {
    if (fd !== null) {
      try {
        fs.closeSync(fd);
      } catch {
        // ignore close errors
      }
    }
  }
}

function readRelText(realCwd, relPath) {
  return readFileBounded(realCwd, path.join(realCwd, relPath));
}

function collectFilesBounded(realCwd, startRelDir, matcher, maxDepth = 4, maxFiles = 200) {
  const results = [];
  const startReal = resolveSafePath(realCwd, path.join(realCwd, startRelDir));
  if (!startReal) return results;
  const visitedDirs = new Set();

  function walk(dirReal, depth) {
    if (depth > maxDepth || results.length >= maxFiles || visitedDirs.has(dirReal)) return;
    visitedDirs.add(dirReal);
    let entries;
    try {
      entries = fs.readdirSync(dirReal, { withFileTypes: true });
    } catch {
      return;
    }
    entries.sort((a, b) => a.name.localeCompare(b.name));
    for (const entry of entries) {
      if (results.length >= maxFiles) break;
      const full = path.join(dirReal, entry.name);
      if (entry.isDirectory()) {
        if (SKIP_DIRS.has(entry.name)) continue;
        const nextReal = resolveSafePath(realCwd, full);
        if (nextReal) walk(nextReal, depth + 1);
      } else if (entry.isFile() || entry.isSymbolicLink()) {
        const fileReal = resolveSafePath(realCwd, full);
        if (!fileReal) continue;
        try {
          if (!fs.statSync(fileReal).isFile()) continue;
        } catch {
          continue;
        }
        const rel = path.relative(realCwd, fileReal).split(path.sep).join('/');
        if (matcher(rel, entry.name)) {
          results.push({ rel, full: fileReal });
        }
      }
    }
  }

  walk(startReal, 0);
  return results;
}

function emitHuman(summaryLine, recommendations) {
  process.stdout.write(`${summaryLine}\n`);
  for (const rec of recommendations) {
    process.stdout.write(`  - ${rec}\n`);
  }
}

function runCheck() {
  const opts = parseArgs(process.argv.slice(2));
  const realCwd = resolveWorkspaceRoot(opts.cwd);

  const configsFound = CONFIG_CANDIDATES.filter((rel) => hasNonEmptyFile(realCwd, rel));
  const combinedConfigText = configsFound.map((rel) => readRelText(realCwd, rel).text).join('\n');
  const powershell7SandboxScriptReady = configsFound.length > 0 && CONFIG_MARKER_RE.test(combinedConfigText);

  const searchDirsFound = SEARCH_DIRS.filter((dir) => hasDirSafe(realCwd, dir));
  const targetFilesMap = new Map();

  if (hasNonEmptyFile(realCwd, REFERENCE_TARGET_FILE)) {
    const refReal = resolveSafePath(realCwd, path.join(realCwd, REFERENCE_TARGET_FILE));
    if (refReal) {
      targetFilesMap.set(REFERENCE_TARGET_FILE, refReal);
    }
  }

  for (const dir of searchDirsFound) {
    const found = collectFilesBounded(
      realCwd,
      dir,
      (_rel, name) => {
        const lower = name.toLowerCase();
        return TARGET_EXTENSIONS.some((ext) => lower.endsWith(ext));
      },
      4,
      200,
    );
    for (const item of found) {
      targetFilesMap.set(item.rel, item.full);
    }
  }

  const targetFiles = Array.from(targetFilesMap.entries()).map(([rel, full]) => ({ rel, full }));
  const targetFilesFound = targetFiles.length > 0;

  const ps7StrictModeAndErrorStopFiles = [];
  const win32JobObjectKillOnCloseFiles = [];
  const discreteArgumentListAndFinallyCloseHandleFiles = [];
  const antiPatternViolations = [];

  for (const file of targetFiles) {
    const res = readFileBounded(realCwd, file.full);
    if (!res.exists || res.error) continue;
    if (PS7_STRICT_MODE_AND_ERROR_STOP_RE.test(res.text)) {
      ps7StrictModeAndErrorStopFiles.push(file.rel);
    }
    if (WIN32_JOB_OBJECT_KILL_ON_CLOSE_RE.test(res.text)) {
      win32JobObjectKillOnCloseFiles.push(file.rel);
    }
    if (DISCRETE_ARGUMENT_LIST_AND_FINALLY_CLOSE_HANDLE_RE.test(res.text)) {
      discreteArgumentListAndFinallyCloseHandleFiles.push(file.rel);
    }
    if (NO_INVOKE_EXPRESSION_OR_CMD_INTERPOLATED_HYGIENE_ANTI_RE.test(res.text)) {
      antiPatternViolations.push(file.rel);
    }
  }

  const ps7StrictModeAndErrorStop = ps7StrictModeAndErrorStopFiles.length > 0;
  const win32JobObjectKillOnClose = win32JobObjectKillOnCloseFiles.length > 0;
  const discreteArgumentListAndFinallyCloseHandle = discreteArgumentListAndFinallyCloseHandleFiles.length > 0;
  const noInvokeExpressionOrCmdInterpolatedHygiene = antiPatternViolations.length === 0;

  const recommendations = [];
  if (!powershell7SandboxScriptReady) {
    recommendations.push("Provide PowerShell 7 scripts under scripts/windows/*.ps1 with #Requires -Version 7.0.");
  }
  if (!targetFilesFound) {
    recommendations.push("Add Windows implementation files (*.ps1) under scripts/windows/, scripts/, workspace root (e.g. scripts/windows/Invoke-JobSandbox.ps1).");
  } else {
    if (!ps7StrictModeAndErrorStop) {
      recommendations.push("Scripts declare #Requires -Version 7.0, Set-StrictMode -Version Latest, and $ErrorActionPreference = 'Stop'.");
    }
    if (!win32JobObjectKillOnClose) {
      recommendations.push("Every Win32 handle (CloseHandle) and Process object is released inside try/finally with GetLastWin32Error() checks.");
    }
    if (!discreteArgumentListAndFinallyCloseHandle) {
      recommendations.push("Process invocations pass discrete ArgumentList items with zero hardcoded drive letters or cmd /c string interpolation.");
    }
  }
  if (!noInvokeExpressionOrCmdInterpolatedHygiene) {
    recommendations.push(`${"Never use Invoke-Expression or cmd /c string concatenation; pass discrete items via ProcessStartInfo.ArgumentList."} (violations in: ${antiPatternViolations.join(', ')})`);
  }

  const strictFail =
    !powershell7SandboxScriptReady ||
    !targetFilesFound ||
    !ps7StrictModeAndErrorStop ||
    !win32JobObjectKillOnClose ||
    !discreteArgumentListAndFinallyCloseHandle ||
    !noInvokeExpressionOrCmdInterpolatedHygiene;
  const strictPassed = !strictFail;

  if (opts.strict && strictFail) {
    process.exitCode = 1;
  }

  if (opts.schema) {
    const schemaReport = {
      skill: SKILL_SLUG,
      title: SKILL_TITLE,
      stack: STACK_LABEL,
      script: SCRIPT_NAME,
      baselineSuite: REPO_BASELINE_SUITE,
      referenceTargetFile: REFERENCE_TARGET_FILE,
      configsFound,
      searchDirsFound,
      targetFileCount: targetFiles.length,
      sampleTargetFiles: targetFiles.slice(0, 20).map((f) => f.rel),
      gates: {
        powershell7SandboxScriptReady,
        targetFilesFound,
        ps7StrictModeAndErrorStop,
        win32JobObjectKillOnClose,
        discreteArgumentListAndFinallyCloseHandle,
        noInvokeExpressionOrCmdInterpolatedHygiene,
        strictPassed,
      },
      invariantRules: [
        { gate: "ps7StrictModeAndErrorStop", label: "#Requires -Version 7.0, Set-StrictMode -Version Latest, and $ErrorActionPreference = 'Stop'", matchedFiles: ps7StrictModeAndErrorStopFiles },
        { gate: "win32JobObjectKillOnClose", label: "Win32 CreateJobObjectW P/Invoke with LimitFlags = 0x2000 (KILL_ON_JOB_CLOSE) and AssignProcessToJobObject", matchedFiles: win32JobObjectKillOnCloseFiles },
        { gate: "discreteArgumentListAndFinallyCloseHandle", label: "ProcessStartInfo ArgumentList.Add with UseShellExecute = $false and CloseHandle in finally", matchedFiles: discreteArgumentListAndFinallyCloseHandleFiles },
      ],
      antiPatternGuard: {
        gate: "noInvokeExpressionOrCmdInterpolatedHygiene",
        label: "No Invoke-Expression (iex) or cmd.exe /c string interpolation in PowerShell scripts",
        violations: antiPatternViolations,
      },
      recommendations,
    };
    process.stdout.write(`${JSON.stringify(schemaReport, null, 2)}\n`);
    return;
  }

  const report = {
    skill: SKILL_SLUG,
    powershell7SandboxScriptReady,
    targetFilesFound,
    ps7StrictModeAndErrorStop,
    win32JobObjectKillOnClose,
    discreteArgumentListAndFinallyCloseHandle,
    noInvokeExpressionOrCmdInterpolatedHygiene,
    strictPassed,
    configsFound,
    targetFileCount: targetFiles.length,
    recommendations,
  };

  if (opts.json) {
    process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  } else {
    emitHuman(
      `[${SKILL_SLUG}] powershell7SandboxScriptReady=${powershell7SandboxScriptReady} targetFilesFound=${targetFilesFound} ps7StrictModeAndErrorStop=${ps7StrictModeAndErrorStop} win32JobObjectKillOnClose=${win32JobObjectKillOnClose} discreteArgumentListAndFinallyCloseHandle=${discreteArgumentListAndFinallyCloseHandle} noInvokeExpressionOrCmdInterpolatedHygiene=${noInvokeExpressionOrCmdInterpolatedHygiene} strictPassed=${strictPassed}`,
      recommendations,
    );
  }
}

try {
  runCheck();
} catch (err) {
  const message = err instanceof Error ? err.message : String(err);
  process.stderr.write(`${SCRIPT_NAME} error: ${message}\n`);
  process.exitCode = 1;
}
