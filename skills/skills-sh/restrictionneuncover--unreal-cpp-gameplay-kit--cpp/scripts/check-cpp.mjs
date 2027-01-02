#!/usr/bin/env node
// check-cpp.mjs — Bespoke workspace & architecture diagnostic inspector for `cpp` (C++)
// Stack: C++20 / RAII Ownership, std::span Bounds Safety, std::stop_token & Bounded Queues
// Repository Baseline Suite: Restrictionneuncover/unreal-cpp-gameplay-kit (edition 78d5c2582c61)
import fs from 'node:fs';
import path from 'node:path';
import minimist from 'minimist';

const SKILL_SLUG = "cpp";
const SKILL_TITLE = "C++";
const STACK_LABEL = "C++20 / RAII Ownership, std::span Bounds Safety, std::stop_token & Bounded Queues";
const SCRIPT_NAME = "check-cpp.mjs";
const REPO_BASELINE_SUITE = "Restrictionneuncover/unreal-cpp-gameplay-kit#cpp@78d5c2582c61";
const REFERENCE_TARGET_FILE = "include/net/bounded_frame_queue.hpp";
const MAX_READ_BYTES = 256 * 1024;
const SKIP_DIRS = new Set(['node_modules', '.git', 'target', '.venv', 'venv', 'dist', 'build', '.next']);

const CONFIG_CANDIDATES = ["CMakeLists.txt", "CMakePresets.json", ".clang-tidy"];
const SEARCH_DIRS = ["include/net", "include", "src"];
const TARGET_EXTENSIONS = [".hpp", ".cpp", ".h"];

const CONFIG_MARKER_RE = /CMAKE_CXX_STANDARD\s+20|CMAKE_CXX_EXTENSIONS\s+OFF/m;
const DELETED_COPY_AND_NODISCARD_STD_SPAN_RE = /BoundedFrameQueue\s*\(\s*const\s+BoundedFrameQueue&\s*\)\s*=\s*delete\s*;[\s\S]*?\[\[nodiscard\]\]\s*bool\s+try_push\s*\(\s*std::span<const\s+std::byte>/;
const BOUNDED_FRAME_AND_QUEUE_CAPACITY_RE = /\bpayload\.size\s*\(\s*\)\s*>\s*max_frame_bytes_\b[\s\S]*?\bstd::scoped_lock\b[\s\S]*?\bqueue_\.size\s*\(\s*\)\s*>=\s*max_items_\b/;
const STOP_TOKEN_CONDITION_VARIABLE_ANY_RE = /\bstd::stop_token\b[\s\S]*?\bcv_\.wait\s*\(\s*lock\s*,\s*token\b[\s\S]*?\bstd::condition_variable_any\b/;
const NO_RAW_MALLOC_FREE_OR_OWNING_NEW_DELETE_HYGIENE_ANTI_RE = /\b(?:malloc|free)\s*\(|\bdelete\s*\[\s*\]/;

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
  const cpp20CmakeConfigReady = configsFound.length > 0 && CONFIG_MARKER_RE.test(combinedConfigText);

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

  const deletedCopyAndNodiscardStdSpanFiles = [];
  const boundedFrameAndQueueCapacityFiles = [];
  const stopTokenConditionVariableAnyFiles = [];
  const antiPatternViolations = [];

  for (const file of targetFiles) {
    const res = readFileBounded(realCwd, file.full);
    if (!res.exists || res.error) continue;
    if (DELETED_COPY_AND_NODISCARD_STD_SPAN_RE.test(res.text)) {
      deletedCopyAndNodiscardStdSpanFiles.push(file.rel);
    }
    if (BOUNDED_FRAME_AND_QUEUE_CAPACITY_RE.test(res.text)) {
      boundedFrameAndQueueCapacityFiles.push(file.rel);
    }
    if (STOP_TOKEN_CONDITION_VARIABLE_ANY_RE.test(res.text)) {
      stopTokenConditionVariableAnyFiles.push(file.rel);
    }
    if (NO_RAW_MALLOC_FREE_OR_OWNING_NEW_DELETE_HYGIENE_ANTI_RE.test(res.text)) {
      antiPatternViolations.push(file.rel);
    }
  }

  const deletedCopyAndNodiscardStdSpan = deletedCopyAndNodiscardStdSpanFiles.length > 0;
  const boundedFrameAndQueueCapacity = boundedFrameAndQueueCapacityFiles.length > 0;
  const stopTokenConditionVariableAny = stopTokenConditionVariableAnyFiles.length > 0;
  const noRawMallocFreeOrOwningNewDeleteHygiene = antiPatternViolations.length === 0;

  const recommendations = [];
  if (!cpp20CmakeConfigReady) {
    recommendations.push("Configure CMakeLists.txt with CMAKE_CXX_STANDARD 20 and CMAKE_CXX_EXTENSIONS OFF.");
  }
  if (!targetFilesFound) {
    recommendations.push("Add C++ implementation files (*.hpp, *.cpp, *.h) under include/net/, include/, src/ (e.g. include/net/bounded_frame_queue.hpp).");
  } else {
    if (!deletedCopyAndNodiscardStdSpan) {
      recommendations.push("CMakeLists.txt enforces C++20 (CMAKE_CXX_EXTENSIONS OFF) with -Wall -Wextra -Wconversion -Werror or /W4 /permissive- clean.");
    }
    if (!boundedFrameAndQueueCapacity) {
      recommendations.push("Public binary interfaces accept std::span<const std::byte> instead of raw pointer-and-size pairs.");
    }
    if (!stopTokenConditionVariableAny) {
      recommendations.push("Mutex-owning classes explicitly delete copy construction/assignment and annotate fallible methods with [[nodiscard]].");
    }
  }
  if (!noRawMallocFreeOrOwningNewDeleteHygiene) {
    recommendations.push(`${"Use RAII containers (std::vector, std::deque) and std::span views instead of raw malloc/free or delete[]."} (violations in: ${antiPatternViolations.join(', ')})`);
  }

  const strictFail =
    !cpp20CmakeConfigReady ||
    !targetFilesFound ||
    !deletedCopyAndNodiscardStdSpan ||
    !boundedFrameAndQueueCapacity ||
    !stopTokenConditionVariableAny ||
    !noRawMallocFreeOrOwningNewDeleteHygiene;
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
        cpp20CmakeConfigReady,
        targetFilesFound,
        deletedCopyAndNodiscardStdSpan,
        boundedFrameAndQueueCapacity,
        stopTokenConditionVariableAny,
        noRawMallocFreeOrOwningNewDeleteHygiene,
        strictPassed,
      },
      invariantRules: [
        { gate: "deletedCopyAndNodiscardStdSpan", label: "Deleted copy constructor/assignment and [[nodiscard]] try_push(std::span<const std::byte>)", matchedFiles: deletedCopyAndNodiscardStdSpanFiles },
        { gate: "boundedFrameAndQueueCapacity", label: "Validation of both payload.size() > max_frame_bytes_ and queue_.size() >= max_items_ under std::scoped_lock", matchedFiles: boundedFrameAndQueueCapacityFiles },
        { gate: "stopTokenConditionVariableAny", label: "Cooperative cancellation via std::stop_token and std::condition_variable_any::wait", matchedFiles: stopTokenConditionVariableAnyFiles },
      ],
      antiPatternGuard: {
        gate: "noRawMallocFreeOrOwningNewDeleteHygiene",
        label: "Zero raw malloc/free or owning delete[] in RAII C++20 headers",
        violations: antiPatternViolations,
      },
      recommendations,
    };
    process.stdout.write(`${JSON.stringify(schemaReport, null, 2)}\n`);
    return;
  }

  const report = {
    skill: SKILL_SLUG,
    cpp20CmakeConfigReady,
    targetFilesFound,
    deletedCopyAndNodiscardStdSpan,
    boundedFrameAndQueueCapacity,
    stopTokenConditionVariableAny,
    noRawMallocFreeOrOwningNewDeleteHygiene,
    strictPassed,
    configsFound,
    targetFileCount: targetFiles.length,
    recommendations,
  };

  if (opts.json) {
    process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  } else {
    emitHuman(
      `[${SKILL_SLUG}] cpp20CmakeConfigReady=${cpp20CmakeConfigReady} targetFilesFound=${targetFilesFound} deletedCopyAndNodiscardStdSpan=${deletedCopyAndNodiscardStdSpan} boundedFrameAndQueueCapacity=${boundedFrameAndQueueCapacity} stopTokenConditionVariableAny=${stopTokenConditionVariableAny} noRawMallocFreeOrOwningNewDeleteHygiene=${noRawMallocFreeOrOwningNewDeleteHygiene} strictPassed=${strictPassed}`,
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
