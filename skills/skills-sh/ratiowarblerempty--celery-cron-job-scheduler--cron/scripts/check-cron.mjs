#!/usr/bin/env node
// check-cron.mjs — Bespoke workspace & architecture diagnostic inspector for `cron` (Cron)
// Stack: POSIX Bash / systemd Timers (flock, UTC Scheduling, Jitter & Idempotency)
// Repository Baseline Suite: ratiowarblerempty/celery-cron-job-scheduler (edition cb332abf29e4)
import fs from 'node:fs';
import path from 'node:path';
import minimist from 'minimist';

const SKILL_SLUG = "cron";
const SKILL_TITLE = "Cron";
const STACK_LABEL = "POSIX Bash / systemd Timers (flock, UTC Scheduling, Jitter & Idempotency)";
const SCRIPT_NAME = "check-cron.mjs";
const REPO_BASELINE_SUITE = "ratiowarblerempty/celery-cron-job-scheduler#cron@cb332abf29e4";
const REFERENCE_TARGET_FILE = "ops/cron/guarded-ledger-rollup.sh";
const MAX_READ_BYTES = 256 * 1024;
const SKIP_DIRS = new Set(['node_modules', '.git', 'target', '.venv', 'venv', 'dist', 'build', '.next']);

const CONFIG_CANDIDATES = ["ops/cron/guarded-ledger-rollup.sh", "Makefile", ".gitattributes"];
const SEARCH_DIRS = ["ops/cron", "ops", "scripts"];
const TARGET_EXTENSIONS = [".sh"];

const CONFIG_MARKER_RE = /set\s+-Eeuo\s+pipefail|flock|TZ=\"UTC\"/m;
const STRICT_MODE_UTC_AND_ERR_TRAP_RE = /set\s+-Eeuo\s+pipefail[\s\S]*?export\s+TZ=\"UTC\"[\s\S]*?trap\s+'on_err/;
const NON_BLOCKING_FLOCK_OVERLAP_GUARD_RE = /exec\s+200>\"?\$\{LOCK_FILE\}\"?[\s\S]*?if\s+!\s+flock\s+-n\s+200/;
const DETERMINISTIC_JITTER_AND_HARD_TIMEOUT_RE = /timeout\s+--signal=SIGTERM\s+--kill-after=30s[\s\S]*?HEARTBEAT_STAMP_FILE\}\.tmp/;
const NO_BLOCKING_FLOCK_WAIT_OR_EVAL_HYGIENE_ANTI_RE = /\bflock\s+200\s*;|\beval\s+/;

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
  const cronWrapperScriptReady = configsFound.length > 0 && CONFIG_MARKER_RE.test(combinedConfigText);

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

  const strictModeUtcAndErrTrapFiles = [];
  const nonBlockingFlockOverlapGuardFiles = [];
  const deterministicJitterAndHardTimeoutFiles = [];
  const antiPatternViolations = [];

  for (const file of targetFiles) {
    const res = readFileBounded(realCwd, file.full);
    if (!res.exists || res.error) continue;
    if (STRICT_MODE_UTC_AND_ERR_TRAP_RE.test(res.text)) {
      strictModeUtcAndErrTrapFiles.push(file.rel);
    }
    if (NON_BLOCKING_FLOCK_OVERLAP_GUARD_RE.test(res.text)) {
      nonBlockingFlockOverlapGuardFiles.push(file.rel);
    }
    if (DETERMINISTIC_JITTER_AND_HARD_TIMEOUT_RE.test(res.text)) {
      deterministicJitterAndHardTimeoutFiles.push(file.rel);
    }
    if (NO_BLOCKING_FLOCK_WAIT_OR_EVAL_HYGIENE_ANTI_RE.test(res.text)) {
      antiPatternViolations.push(file.rel);
    }
  }

  const strictModeUtcAndErrTrap = strictModeUtcAndErrTrapFiles.length > 0;
  const nonBlockingFlockOverlapGuard = nonBlockingFlockOverlapGuardFiles.length > 0;
  const deterministicJitterAndHardTimeout = deterministicJitterAndHardTimeoutFiles.length > 0;
  const noBlockingFlockWaitOrEvalHygiene = antiPatternViolations.length === 0;

  const recommendations = [];
  if (!cronWrapperScriptReady) {
    recommendations.push("Provide a guarded cron wrapper in ops/cron/*.sh and .gitattributes with LF line endings.");
  }
  if (!targetFilesFound) {
    recommendations.push("Add Cron implementation files (*.sh) under ops/cron/, ops/, scripts/ (e.g. ops/cron/guarded-ledger-rollup.sh).");
  } else {
    if (!strictModeUtcAndErrTrap) {
      recommendations.push("Wrapper script declares set -Eeuo pipefail, explicit PATH, TZ=UTC, and non-blocking flock -n overlap protection.");
    }
    if (!nonBlockingFlockOverlapGuard) {
      recommendations.push("Workload execution is bounded by timeout --kill-after=... (or systemd RuntimeMaxSec=) and bounded jitter.");
    }
    if (!deterministicJitterAndHardTimeout) {
      recommendations.push("Job accepts explicit idempotent time-window arguments and writes heartbeat timestamps atomically only on zero exit.");
    }
  }
  if (!noBlockingFlockWaitOrEvalHygiene) {
    recommendations.push(`${"Use non-blocking flock -n (or bounded -w) and avoid eval in production cron wrapper scripts."} (violations in: ${antiPatternViolations.join(', ')})`);
  }

  const strictFail =
    !cronWrapperScriptReady ||
    !targetFilesFound ||
    !strictModeUtcAndErrTrap ||
    !nonBlockingFlockOverlapGuard ||
    !deterministicJitterAndHardTimeout ||
    !noBlockingFlockWaitOrEvalHygiene;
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
        cronWrapperScriptReady,
        targetFilesFound,
        strictModeUtcAndErrTrap,
        nonBlockingFlockOverlapGuard,
        deterministicJitterAndHardTimeout,
        noBlockingFlockWaitOrEvalHygiene,
        strictPassed,
      },
      invariantRules: [
        { gate: "strictModeUtcAndErrTrap", label: "set -Eeuo pipefail, explicit PATH, TZ=\"UTC\", and trap on ERR with structured JSON logging", matchedFiles: strictModeUtcAndErrTrapFiles },
        { gate: "nonBlockingFlockOverlapGuard", label: "Non-blocking flock -n file descriptor lock skipping overlapping runs cleanly", matchedFiles: nonBlockingFlockOverlapGuardFiles },
        { gate: "deterministicJitterAndHardTimeout", label: "Deterministic host-hashed jitter, timeout --signal=SIGTERM --kill-after=30s, and atomic .tmp heartbeat", matchedFiles: deterministicJitterAndHardTimeoutFiles },
      ],
      antiPatternGuard: {
        gate: "noBlockingFlockWaitOrEvalHygiene",
        label: "No unbounded blocking flock without -n or unsafe eval in cron wrappers",
        violations: antiPatternViolations,
      },
      recommendations,
    };
    process.stdout.write(`${JSON.stringify(schemaReport, null, 2)}\n`);
    return;
  }

  const report = {
    skill: SKILL_SLUG,
    cronWrapperScriptReady,
    targetFilesFound,
    strictModeUtcAndErrTrap,
    nonBlockingFlockOverlapGuard,
    deterministicJitterAndHardTimeout,
    noBlockingFlockWaitOrEvalHygiene,
    strictPassed,
    configsFound,
    targetFileCount: targetFiles.length,
    recommendations,
  };

  if (opts.json) {
    process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  } else {
    emitHuman(
      `[${SKILL_SLUG}] cronWrapperScriptReady=${cronWrapperScriptReady} targetFilesFound=${targetFilesFound} strictModeUtcAndErrTrap=${strictModeUtcAndErrTrap} nonBlockingFlockOverlapGuard=${nonBlockingFlockOverlapGuard} deterministicJitterAndHardTimeout=${deterministicJitterAndHardTimeout} noBlockingFlockWaitOrEvalHygiene=${noBlockingFlockWaitOrEvalHygiene} strictPassed=${strictPassed}`,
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
