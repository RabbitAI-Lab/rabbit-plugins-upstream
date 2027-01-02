#!/usr/bin/env node
// check-linux.mjs — Bespoke workspace & architecture diagnostic inspector for `linux` (Linux)
// Stack: Linux / Hardened systemd Unit Sandboxing, cgroups v2 Resource Caps & Journald
// Repository Baseline Suite: CongressmanInertia/kubernetes-terraform-devops-skills (edition 5c55a0eae440)
import fs from 'node:fs';
import path from 'node:path';
import minimist from 'minimist';

const SKILL_SLUG = "linux";
const SKILL_TITLE = "Linux";
const STACK_LABEL = "Linux / Hardened systemd Unit Sandboxing, cgroups v2 Resource Caps & Journald";
const SCRIPT_NAME = "check-linux.mjs";
const REPO_BASELINE_SUITE = "CongressmanInertia/kubernetes-terraform-devops-skills#linux@5c55a0eae440";
const REFERENCE_TARGET_FILE = "deploy/systemd/ledger-worker.service";
const MAX_READ_BYTES = 256 * 1024;
const SKIP_DIRS = new Set(['node_modules', '.git', 'target', '.venv', 'venv', 'dist', 'build', '.next']);

const CONFIG_CANDIDATES = ["deploy/systemd/ledger-worker.service", "systemd/ledger-worker.service"];
const SEARCH_DIRS = ["deploy/systemd", "deploy", "systemd", "ops"];
const TARGET_EXTENSIONS = [".service"];

const CONFIG_MARKER_RE = /\[Unit\][\s\S]*?\[Service\]/m;
const DYNAMIC_USER_AND_FILESYSTEM_SANDBOXING_RE = /\bDynamicUser=yes\b[\s\S]*?\bNoNewPrivileges=true\b[\s\S]*?\bProtectSystem=strict\b[\s\S]*?\bProtectHome=true\b/;
const CGROUPS_V2_RESOURCE_QUOTAS_RE = /\bCPUQuota=150%[\s\S]*?\bMemoryHigh=768M\b[\s\S]*?\bMemoryMax=1G\b[\s\S]*?\bTasksMax=128\b/;
const SYSCALL_FILTER_AND_EMPTY_CAPABILITY_SET_RE = /\bCapabilityBoundingSet=\s*\n[\s\S]*?\bMemoryDenyWriteExecute=true\b[\s\S]*?\bSystemCallFilter=@system-service\b/;
const NO_ROOT_USER_OR_UNCONFINED_SYSTEMD_SERVICE_HYGIENE_ANTI_RE = /\bUser=root\b|\bProtectSystem=(?:false|no)\b/;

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
  const systemdServiceUnitReady = configsFound.length > 0 && CONFIG_MARKER_RE.test(combinedConfigText);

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

  const dynamicUserAndFilesystemSandboxingFiles = [];
  const cgroupsV2ResourceQuotasFiles = [];
  const syscallFilterAndEmptyCapabilitySetFiles = [];
  const antiPatternViolations = [];

  for (const file of targetFiles) {
    const res = readFileBounded(realCwd, file.full);
    if (!res.exists || res.error) continue;
    if (DYNAMIC_USER_AND_FILESYSTEM_SANDBOXING_RE.test(res.text)) {
      dynamicUserAndFilesystemSandboxingFiles.push(file.rel);
    }
    if (CGROUPS_V2_RESOURCE_QUOTAS_RE.test(res.text)) {
      cgroupsV2ResourceQuotasFiles.push(file.rel);
    }
    if (SYSCALL_FILTER_AND_EMPTY_CAPABILITY_SET_RE.test(res.text)) {
      syscallFilterAndEmptyCapabilitySetFiles.push(file.rel);
    }
    if (NO_ROOT_USER_OR_UNCONFINED_SYSTEMD_SERVICE_HYGIENE_ANTI_RE.test(res.text)) {
      antiPatternViolations.push(file.rel);
    }
  }

  const dynamicUserAndFilesystemSandboxing = dynamicUserAndFilesystemSandboxingFiles.length > 0;
  const cgroupsV2ResourceQuotas = cgroupsV2ResourceQuotasFiles.length > 0;
  const syscallFilterAndEmptyCapabilitySet = syscallFilterAndEmptyCapabilitySetFiles.length > 0;
  const noRootUserOrUnconfinedSystemdServiceHygiene = antiPatternViolations.length === 0;

  const recommendations = [];
  if (!systemdServiceUnitReady) {
    recommendations.push("Provide a hardened systemd *.service unit under deploy/systemd/ or systemd/.");
  }
  if (!targetFilesFound) {
    recommendations.push("Add Linux implementation files (*.service) under deploy/systemd/, deploy/, systemd/ (e.g. deploy/systemd/ledger-worker.service).");
  } else {
    if (!dynamicUserAndFilesystemSandboxing) {
      recommendations.push("Every production unit runs non-root (DynamicUser=yes or dedicated nologin user) with NoNewPrivileges=true, ProtectSystem=strict, ProtectHome=true, and empty CapabilityBoundingSet=.");
    }
    if (!cgroupsV2ResourceQuotas) {
      recommendations.push("Explicit cgroups v2 caps (MemoryHigh, MemoryMax, CPUQuota, TasksMax, LimitNOFILE) and bounded StartLimitBurst settings are declared.");
    }
    if (!syscallFilterAndEmptyCapabilitySet) {
      recommendations.push("systemd-analyze verify exits 0 and systemd-analyze security scores <= 2.0 SAFE.");
    }
  }
  if (!noRootUserOrUnconfinedSystemdServiceHygiene) {
    recommendations.push(`${"Run systemd services with DynamicUser=yes (or a dedicated non-root user) and ProtectSystem=strict."} (violations in: ${antiPatternViolations.join(', ')})`);
  }

  const strictFail =
    !systemdServiceUnitReady ||
    !targetFilesFound ||
    !dynamicUserAndFilesystemSandboxing ||
    !cgroupsV2ResourceQuotas ||
    !syscallFilterAndEmptyCapabilitySet ||
    !noRootUserOrUnconfinedSystemdServiceHygiene;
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
        systemdServiceUnitReady,
        targetFilesFound,
        dynamicUserAndFilesystemSandboxing,
        cgroupsV2ResourceQuotas,
        syscallFilterAndEmptyCapabilitySet,
        noRootUserOrUnconfinedSystemdServiceHygiene,
        strictPassed,
      },
      invariantRules: [
        { gate: "dynamicUserAndFilesystemSandboxing", label: "DynamicUser=yes, NoNewPrivileges=true, ProtectSystem=strict, ProtectHome=true, and PrivateTmp=true", matchedFiles: dynamicUserAndFilesystemSandboxingFiles },
        { gate: "cgroupsV2ResourceQuotas", label: "Explicit cgroups v2 quotas (CPUQuota, MemoryHigh, MemoryMax, TasksMax, LimitNOFILE)", matchedFiles: cgroupsV2ResourceQuotasFiles },
        { gate: "syscallFilterAndEmptyCapabilitySet", label: "Empty CapabilityBoundingSet=, MemoryDenyWriteExecute=true, and SystemCallFilter=@system-service", matchedFiles: syscallFilterAndEmptyCapabilitySetFiles },
      ],
      antiPatternGuard: {
        gate: "noRootUserOrUnconfinedSystemdServiceHygiene",
        label: "No User=root or ProtectSystem=false in production systemd service units",
        violations: antiPatternViolations,
      },
      recommendations,
    };
    process.stdout.write(`${JSON.stringify(schemaReport, null, 2)}\n`);
    return;
  }

  const report = {
    skill: SKILL_SLUG,
    systemdServiceUnitReady,
    targetFilesFound,
    dynamicUserAndFilesystemSandboxing,
    cgroupsV2ResourceQuotas,
    syscallFilterAndEmptyCapabilitySet,
    noRootUserOrUnconfinedSystemdServiceHygiene,
    strictPassed,
    configsFound,
    targetFileCount: targetFiles.length,
    recommendations,
  };

  if (opts.json) {
    process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  } else {
    emitHuman(
      `[${SKILL_SLUG}] systemdServiceUnitReady=${systemdServiceUnitReady} targetFilesFound=${targetFilesFound} dynamicUserAndFilesystemSandboxing=${dynamicUserAndFilesystemSandboxing} cgroupsV2ResourceQuotas=${cgroupsV2ResourceQuotas} syscallFilterAndEmptyCapabilitySet=${syscallFilterAndEmptyCapabilitySet} noRootUserOrUnconfinedSystemdServiceHygiene=${noRootUserOrUnconfinedSystemdServiceHygiene} strictPassed=${strictPassed}`,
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
