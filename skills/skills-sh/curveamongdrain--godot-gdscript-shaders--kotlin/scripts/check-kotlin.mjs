#!/usr/bin/env node
// check-kotlin.mjs — Bespoke workspace & architecture diagnostic inspector for `kotlin` (Kotlin)
// Stack: Kotlin 2 / Structured Coroutines, Sealed Domain Errors, Flow Backpressure & Semaphore Caps
// Repository Baseline Suite: Curveamongdrain/godot-gdscript-shaders (edition d14e92d11788)
import fs from 'node:fs';
import path from 'node:path';
import minimist from 'minimist';

const SKILL_SLUG = "kotlin";
const SKILL_TITLE = "Kotlin";
const STACK_LABEL = "Kotlin 2 / Structured Coroutines, Sealed Domain Errors, Flow Backpressure & Semaphore Caps";
const SCRIPT_NAME = "check-kotlin.mjs";
const REPO_BASELINE_SUITE = "Curveamongdrain/godot-gdscript-shaders#kotlin@d14e92d11788";
const REFERENCE_TARGET_FILE = "src/main/kotlin/dev/mobilekit/coroutines/RateLimitedPipeline.kt";
const MAX_READ_BYTES = 256 * 1024;
const SKIP_DIRS = new Set(['node_modules', '.git', 'target', '.venv', 'venv', 'dist', 'build', '.next']);

const CONFIG_CANDIDATES = ["build.gradle.kts", "settings.gradle.kts", "gradle/libs.versions.toml"];
const SEARCH_DIRS = ["src/main/kotlin", "src", "app/src"];
const TARGET_EXTENSIONS = [".kt"];

const CONFIG_MARKER_RE = /kotlinx-coroutines|kotlin\(/m;
const VALUE_CLASS_AND_SEALED_JOB_OUTCOME_RE = /@JvmInline\s*\nvalue\s+class\s+JobId\b[\s\S]*?\bsealed\s+interface\s+JobOutcome\b/;
const SEMAPHORE_WITH_PERMIT_AND_TIMEOUT_CANCELLATION_RETHROW_RE = /\bpermits\.withPermit\b[\s\S]*?\bwithTimeout\s*\(\s*perItemTimeoutMs\s*\)[\s\S]*?\bif\s*\(\s*ce\s+is\s+TimeoutCancellationException\s*\)[\s\S]*?\bthrow\s+ce\b/;
const CHANNEL_FLOW_SUPERVISOR_SCOPE_BUFFER_RE = /\bchannelFlow\s*\{\s*\n\s*supervisorScope\s*\{\s*\n\s*ids\.buffer\s*\(\s*Channel\.BUFFERED\s*\)/;
const NO_GLOBAL_SCOPE_LAUNCH_IN_KOTLIN_COROUTINES_HYGIENE_ANTI_RE = /\bGlobalScope\.(?:launch|async)\b/;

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
  const kotlinCoroutinesGradleReady = configsFound.length > 0 && CONFIG_MARKER_RE.test(combinedConfigText);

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

  const valueClassAndSealedJobOutcomeFiles = [];
  const semaphoreWithPermitAndTimeoutCancellationRethrowFiles = [];
  const channelFlowSupervisorScopeBufferFiles = [];
  const antiPatternViolations = [];

  for (const file of targetFiles) {
    const res = readFileBounded(realCwd, file.full);
    if (!res.exists || res.error) continue;
    if (VALUE_CLASS_AND_SEALED_JOB_OUTCOME_RE.test(res.text)) {
      valueClassAndSealedJobOutcomeFiles.push(file.rel);
    }
    if (SEMAPHORE_WITH_PERMIT_AND_TIMEOUT_CANCELLATION_RETHROW_RE.test(res.text)) {
      semaphoreWithPermitAndTimeoutCancellationRethrowFiles.push(file.rel);
    }
    if (CHANNEL_FLOW_SUPERVISOR_SCOPE_BUFFER_RE.test(res.text)) {
      channelFlowSupervisorScopeBufferFiles.push(file.rel);
    }
    if (NO_GLOBAL_SCOPE_LAUNCH_IN_KOTLIN_COROUTINES_HYGIENE_ANTI_RE.test(res.text)) {
      antiPatternViolations.push(file.rel);
    }
  }

  const valueClassAndSealedJobOutcome = valueClassAndSealedJobOutcomeFiles.length > 0;
  const semaphoreWithPermitAndTimeoutCancellationRethrow = semaphoreWithPermitAndTimeoutCancellationRethrowFiles.length > 0;
  const channelFlowSupervisorScopeBuffer = channelFlowSupervisorScopeBufferFiles.length > 0;
  const noGlobalScopeLaunchInKotlinCoroutinesHygiene = antiPatternViolations.length === 0;

  const recommendations = [];
  if (!kotlinCoroutinesGradleReady) {
    recommendations.push("Configure build.gradle.kts with Kotlin 2.x and kotlinx-coroutines-core.");
  }
  if (!targetFilesFound) {
    recommendations.push("Add Kotlin implementation files (*.kt) under src/main/kotlin/, src/, app/src/ (e.g. src/main/kotlin/dev/mobilekit/coroutines/RateLimitedPipeline.kt).");
  } else {
    if (!valueClassAndSealedJobOutcome) {
      recommendations.push("Zero usages of GlobalScope; every dispatcher is constructor-injected for deterministic StandardTestDispatcher testing.");
    }
    if (!semaphoreWithPermitAndTimeoutCancellationRethrow) {
      recommendations.push("Every catch block explicitly distinguishes TimeoutCancellationException and rethrows non-timeout CancellationException.");
    }
    if (!channelFlowSupervisorScopeBuffer) {
      recommendations.push("Parallel fan-out enforces Semaphore(maxConcurrent) and explicit withTimeout(perItemTimeoutMs) ceilings.");
    }
  }
  if (!noGlobalScopeLaunchInKotlinCoroutinesHygiene) {
    recommendations.push(`${"Never use GlobalScope; inject CoroutineDispatcher and use structured supervisorScope / coroutineScope."} (violations in: ${antiPatternViolations.join(', ')})`);
  }

  const strictFail =
    !kotlinCoroutinesGradleReady ||
    !targetFilesFound ||
    !valueClassAndSealedJobOutcome ||
    !semaphoreWithPermitAndTimeoutCancellationRethrow ||
    !channelFlowSupervisorScopeBuffer ||
    !noGlobalScopeLaunchInKotlinCoroutinesHygiene;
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
        kotlinCoroutinesGradleReady,
        targetFilesFound,
        valueClassAndSealedJobOutcome,
        semaphoreWithPermitAndTimeoutCancellationRethrow,
        channelFlowSupervisorScopeBuffer,
        noGlobalScopeLaunchInKotlinCoroutinesHygiene,
        strictPassed,
      },
      invariantRules: [
        { gate: "valueClassAndSealedJobOutcome", label: "@JvmInline value class JobId and sealed interface JobOutcome (Completed, TimedOut, Failed)", matchedFiles: valueClassAndSealedJobOutcomeFiles },
        { gate: "semaphoreWithPermitAndTimeoutCancellationRethrow", label: "permits.withPermit + withTimeout(perItemTimeoutMs) catching TimeoutCancellationException and rethrowing CancellationException", matchedFiles: semaphoreWithPermitAndTimeoutCancellationRethrowFiles },
        { gate: "channelFlowSupervisorScopeBuffer", label: "channelFlow with supervisorScope and ids.buffer(Channel.BUFFERED)", matchedFiles: channelFlowSupervisorScopeBufferFiles },
      ],
      antiPatternGuard: {
        gate: "noGlobalScopeLaunchInKotlinCoroutinesHygiene",
        label: "Zero GlobalScope.launch or GlobalScope.async unstructured coroutine leaks",
        violations: antiPatternViolations,
      },
      recommendations,
    };
    process.stdout.write(`${JSON.stringify(schemaReport, null, 2)}\n`);
    return;
  }

  const report = {
    skill: SKILL_SLUG,
    kotlinCoroutinesGradleReady,
    targetFilesFound,
    valueClassAndSealedJobOutcome,
    semaphoreWithPermitAndTimeoutCancellationRethrow,
    channelFlowSupervisorScopeBuffer,
    noGlobalScopeLaunchInKotlinCoroutinesHygiene,
    strictPassed,
    configsFound,
    targetFileCount: targetFiles.length,
    recommendations,
  };

  if (opts.json) {
    process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  } else {
    emitHuman(
      `[${SKILL_SLUG}] kotlinCoroutinesGradleReady=${kotlinCoroutinesGradleReady} targetFilesFound=${targetFilesFound} valueClassAndSealedJobOutcome=${valueClassAndSealedJobOutcome} semaphoreWithPermitAndTimeoutCancellationRethrow=${semaphoreWithPermitAndTimeoutCancellationRethrow} channelFlowSupervisorScopeBuffer=${channelFlowSupervisorScopeBuffer} noGlobalScopeLaunchInKotlinCoroutinesHygiene=${noGlobalScopeLaunchInKotlinCoroutinesHygiene} strictPassed=${strictPassed}`,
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
