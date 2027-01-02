#!/usr/bin/env node
// check-celery-beat.mjs — Bespoke workspace & architecture diagnostic inspector for `celery-beat` (Celery Beat)
// Stack: Python / Celery 5.4 Beat, Single-Scheduler Locks, UTC Crontab & Idempotent Tasks
// Repository Baseline Suite: ratiowarblerempty/celery-cron-job-scheduler (edition 163529962215)
import fs from 'node:fs';
import path from 'node:path';
import minimist from 'minimist';

const SKILL_SLUG = "celery-beat";
const SKILL_TITLE = "Celery Beat";
const STACK_LABEL = "Python / Celery 5.4 Beat, Single-Scheduler Locks, UTC Crontab & Idempotent Tasks";
const SCRIPT_NAME = "check-celery-beat.mjs";
const REPO_BASELINE_SUITE = "ratiowarblerempty/celery-cron-job-scheduler#celery-beat@163529962215";
const REFERENCE_TARGET_FILE = "src/scheduler/celery_beat_app.py";
const MAX_READ_BYTES = 256 * 1024;
const SKIP_DIRS = new Set(['node_modules', '.git', 'target', '.venv', 'venv', 'dist', 'build', '.next']);

const CONFIG_CANDIDATES = ["pyproject.toml", "requirements.txt"];
const SEARCH_DIRS = ["src/scheduler", "src", "app"];
const TARGET_EXTENSIONS = [".py"];

const CONFIG_MARKER_RE = /\bcelery\b/m;
const UTC_JSON_ONLY_AND_VISIBILITY_TIMEOUT_RE = /\benable_utc\s*=\s*True\b[\s\S]*?\baccept_content\s*=\s*\[\s*\"json\"\s*\][\s\S]*?\btask_acks_late\s*=\s*True\b[\s\S]*?\"visibility_timeout\"\s*:\s*3600/;
const BEAT_SCHEDULE_WITH_SHORTER_EXPIRES_AND_DEDICATED_QUEUE_RE = /\bbeat_schedule\s*=\s*\{[\s\S]*?\"options\"\s*:\s*\{\s*\"queue\"\s*:\s*\"scheduled\"\s*,\s*\"expires\"\s*:\s*1800\s*\}/;
const OVERLAP_LOCK_AND_SOFT_TIME_LIMIT_TASK_RE = /\bdef\s+run_with_overlap_lock\b[\s\S]*?\bSoftTimeLimitExceeded\b[\s\S]*?\breject_on_worker_lost\s*=\s*True\s*,\s*soft_time_limit\s*=\s*240\s*,\s*time_limit\s*=\s*300\b/;
const NO_PICKLE_SERIALIZER_IN_CELERY_HYGIENE_ANTI_RE = /task_serializer\s*=\s*['\"]pickle['\"]|accept_content\s*=\s*\[[^\]]*['\"]pickle['\"]/;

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
  const celeryBeatPyprojectReady = configsFound.length > 0 && CONFIG_MARKER_RE.test(combinedConfigText);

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

  const utcJsonOnlyAndVisibilityTimeoutFiles = [];
  const beatScheduleWithShorterExpiresAndDedicatedQueueFiles = [];
  const overlapLockAndSoftTimeLimitTaskFiles = [];
  const antiPatternViolations = [];

  for (const file of targetFiles) {
    const res = readFileBounded(realCwd, file.full);
    if (!res.exists || res.error) continue;
    if (UTC_JSON_ONLY_AND_VISIBILITY_TIMEOUT_RE.test(res.text)) {
      utcJsonOnlyAndVisibilityTimeoutFiles.push(file.rel);
    }
    if (BEAT_SCHEDULE_WITH_SHORTER_EXPIRES_AND_DEDICATED_QUEUE_RE.test(res.text)) {
      beatScheduleWithShorterExpiresAndDedicatedQueueFiles.push(file.rel);
    }
    if (OVERLAP_LOCK_AND_SOFT_TIME_LIMIT_TASK_RE.test(res.text)) {
      overlapLockAndSoftTimeLimitTaskFiles.push(file.rel);
    }
    if (NO_PICKLE_SERIALIZER_IN_CELERY_HYGIENE_ANTI_RE.test(res.text)) {
      antiPatternViolations.push(file.rel);
    }
  }

  const utcJsonOnlyAndVisibilityTimeout = utcJsonOnlyAndVisibilityTimeoutFiles.length > 0;
  const beatScheduleWithShorterExpiresAndDedicatedQueue = beatScheduleWithShorterExpiresAndDedicatedQueueFiles.length > 0;
  const overlapLockAndSoftTimeLimitTask = overlapLockAndSoftTimeLimitTaskFiles.length > 0;
  const noPickleSerializerInCeleryHygiene = antiPatternViolations.length === 0;

  const recommendations = [];
  if (!celeryBeatPyprojectReady) {
    recommendations.push("Declare celery>=5.4 in pyproject.toml with requires-python >= 3.12.");
  }
  if (!targetFilesFound) {
    recommendations.push("Add Celery Beat implementation files (*.py) under src/scheduler/, src/, app/ (e.g. src/scheduler/celery_beat_app.py).");
  } else {
    if (!utcJsonOnlyAndVisibilityTimeout) {
      recommendations.push("enable_utc=True, timezone='UTC', and JSON-only serialization (accept_content=['json']) are configured explicitly.");
    }
    if (!beatScheduleWithShorterExpiresAndDedicatedQueue) {
      recommendations.push("Every beat_schedule entry specifies an options.expires value strictly shorter than its recurrence period and targets a dedicated queue.");
    }
    if (!overlapLockAndSoftTimeLimitTask) {
      recommendations.push("Production topology enforces exactly one Beat scheduler pod or a distributed lock-backed scheduler (never multi-replica uncoordinated Beat).");
    }
  }
  if (!noPickleSerializerInCeleryHygiene) {
    recommendations.push(`${"Enforce JSON-only serialization (task_serializer='json', accept_content=['json']); never enable pickle in Celery."} (violations in: ${antiPatternViolations.join(', ')})`);
  }

  const strictFail =
    !celeryBeatPyprojectReady ||
    !targetFilesFound ||
    !utcJsonOnlyAndVisibilityTimeout ||
    !beatScheduleWithShorterExpiresAndDedicatedQueue ||
    !overlapLockAndSoftTimeLimitTask ||
    !noPickleSerializerInCeleryHygiene;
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
        celeryBeatPyprojectReady,
        targetFilesFound,
        utcJsonOnlyAndVisibilityTimeout,
        beatScheduleWithShorterExpiresAndDedicatedQueue,
        overlapLockAndSoftTimeLimitTask,
        noPickleSerializerInCeleryHygiene,
        strictPassed,
      },
      invariantRules: [
        { gate: "utcJsonOnlyAndVisibilityTimeout", label: "enable_utc=True, timezone='UTC', accept_content=['json'], task_acks_late=True, and visibility_timeout: 3600", matchedFiles: utcJsonOnlyAndVisibilityTimeoutFiles },
        { gate: "beatScheduleWithShorterExpiresAndDedicatedQueue", label: "beat_schedule crontab entries with explicit 'options': {'queue': 'scheduled', 'expires': ...}", matchedFiles: beatScheduleWithShorterExpiresAndDedicatedQueueFiles },
        { gate: "overlapLockAndSoftTimeLimitTask", label: "run_with_overlap_lock distributed lock guard and @app.task with soft_time_limit, time_limit, and reject_on_worker_lost=True", matchedFiles: overlapLockAndSoftTimeLimitTaskFiles },
      ],
      antiPatternGuard: {
        gate: "noPickleSerializerInCeleryHygiene",
        label: "Zero unsafe pickle task_serializer or accept_content=['pickle'] in Celery configuration",
        violations: antiPatternViolations,
      },
      recommendations,
    };
    process.stdout.write(`${JSON.stringify(schemaReport, null, 2)}\n`);
    return;
  }

  const report = {
    skill: SKILL_SLUG,
    celeryBeatPyprojectReady,
    targetFilesFound,
    utcJsonOnlyAndVisibilityTimeout,
    beatScheduleWithShorterExpiresAndDedicatedQueue,
    overlapLockAndSoftTimeLimitTask,
    noPickleSerializerInCeleryHygiene,
    strictPassed,
    configsFound,
    targetFileCount: targetFiles.length,
    recommendations,
  };

  if (opts.json) {
    process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  } else {
    emitHuman(
      `[${SKILL_SLUG}] celeryBeatPyprojectReady=${celeryBeatPyprojectReady} targetFilesFound=${targetFilesFound} utcJsonOnlyAndVisibilityTimeout=${utcJsonOnlyAndVisibilityTimeout} beatScheduleWithShorterExpiresAndDedicatedQueue=${beatScheduleWithShorterExpiresAndDedicatedQueue} overlapLockAndSoftTimeLimitTask=${overlapLockAndSoftTimeLimitTask} noPickleSerializerInCeleryHygiene=${noPickleSerializerInCeleryHygiene} strictPassed=${strictPassed}`,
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
