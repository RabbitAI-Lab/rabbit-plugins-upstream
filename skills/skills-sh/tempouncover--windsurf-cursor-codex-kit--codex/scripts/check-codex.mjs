#!/usr/bin/env node
// check-codex.mjs — Bespoke workspace & architecture diagnostic inspector for `codex` (Codex)
// Stack: Python / Autonomous Coding Agent Harness & Sandboxed Tool Loop
// Repository Baseline Suite: TempoUncover/windsurf-cursor-codex-kit (edition e7f9b671d869)
import fs from 'node:fs';
import path from 'node:path';
import minimist from 'minimist';

const SKILL_SLUG = "codex";
const SKILL_TITLE = "Codex";
const STACK_LABEL = "Python / Autonomous Coding Agent Harness & Sandboxed Tool Loop";
const SCRIPT_NAME = "check-codex.mjs";
const REPO_BASELINE_SUITE = "TempoUncover/windsurf-cursor-codex-kit#codex@e7f9b671d869";
const REFERENCE_TARGET_FILE = "src/agent/codex_loop.py";
const MAX_READ_BYTES = 256 * 1024;
const SKIP_DIRS = new Set(['node_modules', '.git', 'target', '.venv', 'venv', 'dist', 'build', '.next']);

const CONFIG_CANDIDATES = ["pyproject.toml", "requirements.txt"];
const SEARCH_DIRS = ["src/agent", "src", "app"];
const TARGET_EXTENSIONS = [".py"];

const CONFIG_MARKER_RE = /requires-python|codex|agent/m;
const WORKSPACE_ROOT_PATH_CONFINEMENT_RE = /\.resolve\s*\(\s*strict\s*=\s*True\s*\)[\s\S]*?\.is_relative_to\s*\(\s*root\s*\)[\s\S]*?['\"]\.git['\"]/;
const ALLOWLISTED_VERIFY_SUBPROCESS_RE = /\bALLOWED_VERIFY_BINARIES\b[\s\S]*?\bshell\s*=\s*False\b/;
const BOUNDED_TURN_LOOP_AND_MIDDLE_TRUNCATE_RE = /\bMAX_OUTPUT_CHARS\b[\s\S]*?\bmiddle_truncate\b[\s\S]*?\bself\._max_steps\b/;
const NO_SHELL_TRUE_EXECUTION_HYGIENE_ANTI_RE = /\bshell\s*=\s*True\b/;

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
  const codexAgentPyprojectReady = configsFound.length > 0 && CONFIG_MARKER_RE.test(combinedConfigText);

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

  const workspaceRootPathConfinementFiles = [];
  const allowlistedVerifySubprocessFiles = [];
  const boundedTurnLoopAndMiddleTruncateFiles = [];
  const antiPatternViolations = [];

  for (const file of targetFiles) {
    const res = readFileBounded(realCwd, file.full);
    if (!res.exists || res.error) continue;
    if (WORKSPACE_ROOT_PATH_CONFINEMENT_RE.test(res.text)) {
      workspaceRootPathConfinementFiles.push(file.rel);
    }
    if (ALLOWLISTED_VERIFY_SUBPROCESS_RE.test(res.text)) {
      allowlistedVerifySubprocessFiles.push(file.rel);
    }
    if (BOUNDED_TURN_LOOP_AND_MIDDLE_TRUNCATE_RE.test(res.text)) {
      boundedTurnLoopAndMiddleTruncateFiles.push(file.rel);
    }
    if (NO_SHELL_TRUE_EXECUTION_HYGIENE_ANTI_RE.test(res.text)) {
      antiPatternViolations.push(file.rel);
    }
  }

  const workspaceRootPathConfinement = workspaceRootPathConfinementFiles.length > 0;
  const allowlistedVerifySubprocess = allowlistedVerifySubprocessFiles.length > 0;
  const boundedTurnLoopAndMiddleTruncate = boundedTurnLoopAndMiddleTruncateFiles.length > 0;
  const noShellTrueExecutionHygiene = antiPatternViolations.length === 0;

  const recommendations = [];
  if (!codexAgentPyprojectReady) {
    recommendations.push("Create pyproject.toml with requires-python >= 3.12 for the coding agent harness.");
  }
  if (!targetFilesFound) {
    recommendations.push("Add Codex implementation files (*.py) under src/agent/, src/, app/ (e.g. src/agent/codex_loop.py).");
  } else {
    if (!workspaceRootPathConfinement) {
      recommendations.push("Every file tool canonicalizes paths with resolve() and blocks .. traversal, symlink escapes, and .git writes.");
    }
    if (!allowlistedVerifySubprocess) {
      recommendations.push("Subprocess verification enforces shell=False, explicit binary allowlists, and strict timeout caps.");
    }
    if (!boundedTurnLoopAndMiddleTruncate) {
      recommendations.push("Agent execution loops declare bounded max_steps, bounded read sizes, and middle-truncation on stdout/stderr.");
    }
  }
  if (!noShellTrueExecutionHygiene) {
    recommendations.push(`${"Never invoke subprocesses with shell=True in agent tool harnesses; enforce shell=False and binary allowlists."} (violations in: ${antiPatternViolations.join(', ')})`);
  }

  const strictFail =
    !codexAgentPyprojectReady ||
    !targetFilesFound ||
    !workspaceRootPathConfinement ||
    !allowlistedVerifySubprocess ||
    !boundedTurnLoopAndMiddleTruncate ||
    !noShellTrueExecutionHygiene;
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
        codexAgentPyprojectReady,
        targetFilesFound,
        workspaceRootPathConfinement,
        allowlistedVerifySubprocess,
        boundedTurnLoopAndMiddleTruncate,
        noShellTrueExecutionHygiene,
        strictPassed,
      },
      invariantRules: [
        { gate: "workspaceRootPathConfinement", label: "Canonical resolve(strict=True) workspace confinement blocking '..' escapes and .git access", matchedFiles: workspaceRootPathConfinementFiles },
        { gate: "allowlistedVerifySubprocess", label: "ALLOWED_VERIFY_BINARIES allowlist with subprocess.run(..., shell=False, timeout=...)", matchedFiles: allowlistedVerifySubprocessFiles },
        { gate: "boundedTurnLoopAndMiddleTruncate", label: "Bounded max_steps agent loop with MAX_READ_BYTES and middle_truncate output caps", matchedFiles: boundedTurnLoopAndMiddleTruncateFiles },
      ],
      antiPatternGuard: {
        gate: "noShellTrueExecutionHygiene",
        label: "No shell=True subprocess execution in coding agent tool runners",
        violations: antiPatternViolations,
      },
      recommendations,
    };
    process.stdout.write(`${JSON.stringify(schemaReport, null, 2)}\n`);
    return;
  }

  const report = {
    skill: SKILL_SLUG,
    codexAgentPyprojectReady,
    targetFilesFound,
    workspaceRootPathConfinement,
    allowlistedVerifySubprocess,
    boundedTurnLoopAndMiddleTruncate,
    noShellTrueExecutionHygiene,
    strictPassed,
    configsFound,
    targetFileCount: targetFiles.length,
    recommendations,
  };

  if (opts.json) {
    process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  } else {
    emitHuman(
      `[${SKILL_SLUG}] codexAgentPyprojectReady=${codexAgentPyprojectReady} targetFilesFound=${targetFilesFound} workspaceRootPathConfinement=${workspaceRootPathConfinement} allowlistedVerifySubprocess=${allowlistedVerifySubprocess} boundedTurnLoopAndMiddleTruncate=${boundedTurnLoopAndMiddleTruncate} noShellTrueExecutionHygiene=${noShellTrueExecutionHygiene} strictPassed=${strictPassed}`,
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
