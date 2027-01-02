#!/usr/bin/env node
// check-unreal-engine.mjs — Bespoke workspace & architecture diagnostic inspector for `unreal-engine` (Unreal Engine)
// Stack: C++ / Unreal Engine 5.5, UWorldSubsystem, FStreamableManager & TSoftObjectPtr Streaming
// Repository Baseline Suite: Restrictionneuncover/unreal-cpp-gameplay-kit (edition dc04ece15dd7)
import fs from 'node:fs';
import path from 'node:path';
import minimist from 'minimist';

const SKILL_SLUG = "unreal-engine";
const SKILL_TITLE = "Unreal Engine";
const STACK_LABEL = "C++ / Unreal Engine 5.5, UWorldSubsystem, FStreamableManager & TSoftObjectPtr Streaming";
const SCRIPT_NAME = "check-unreal-engine.mjs";
const REPO_BASELINE_SUITE = "Restrictionneuncover/unreal-cpp-gameplay-kit#unreal-engine@dc04ece15dd7";
const REFERENCE_TARGET_FILE = "Source/WorldStreaming/Private/AssetStreamingSubsystem.cpp";
const MAX_READ_BYTES = 256 * 1024;
const SKIP_DIRS = new Set(['node_modules', '.git', 'target', '.venv', 'venv', 'dist', 'build', '.next']);

const CONFIG_CANDIDATES = ["Config/DefaultEngine.ini", "WorldStreaming.uproject", "Source/WorldStreaming/WorldStreaming.Build.cs"];
const SEARCH_DIRS = ["Source/WorldStreaming", "Source", "src"];
const TARGET_EXTENSIONS = [".cpp", ".h"];

const CONFIG_MARKER_RE = /AssetManager|DefaultEngine|PublicDependencyModuleNames/m;
const SHOULD_CREATE_SUBSYSTEM_GAME_WORLD_GUARD_RE = /\bShouldCreateSubsystem\s*\(\s*UObject\*\s*Outer\s*\)\s*const[\s\S]*?\bWorld->IsGameWorld\s*\(\s*\)\s*&&\s*!IsRunningDedicatedServer\s*\(\s*\)/;
const SOFT_OBJECT_PTR_AND_ASYNC_STREAMABLE_HANDLE_RE = /\bTSoftObjectPtr<UStaticMesh>[\s\S]*?\bTWeakObjectPtr<UAssetStreamingSubsystem>\s+WeakSelf\s*\(\s*this\s*\)[\s\S]*?\bStreamable\.RequestAsyncLoad\b/;
const DEINITIALIZE_RELEASE_HANDLES_AND_EMPTY_RE = /\bHandle->ReleaseHandle\s*\(\s*\)[\s\S]*?\bUAssetStreamingSubsystem::Deinitialize\s*\(\s*\)[\s\S]*?\bPair\.Value->ReleaseHandle\s*\(\s*\)[\s\S]*?\bActiveHandles\.Empty\s*\(\s*\)/;
const NO_SYNCHRONOUS_LOAD_SYNCHRONOUS_ON_GAME_THREAD_HYGIENE_ANTI_RE = /\.LoadSynchronous\s*\(\s*\)/;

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
  const unrealEngine55SubsystemConfigReady = configsFound.length > 0 && CONFIG_MARKER_RE.test(combinedConfigText);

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

  const shouldCreateSubsystemGameWorldGuardFiles = [];
  const softObjectPtrAndAsyncStreamableHandleFiles = [];
  const deinitializeReleaseHandlesAndEmptyFiles = [];
  const antiPatternViolations = [];

  for (const file of targetFiles) {
    const res = readFileBounded(realCwd, file.full);
    if (!res.exists || res.error) continue;
    if (SHOULD_CREATE_SUBSYSTEM_GAME_WORLD_GUARD_RE.test(res.text)) {
      shouldCreateSubsystemGameWorldGuardFiles.push(file.rel);
    }
    if (SOFT_OBJECT_PTR_AND_ASYNC_STREAMABLE_HANDLE_RE.test(res.text)) {
      softObjectPtrAndAsyncStreamableHandleFiles.push(file.rel);
    }
    if (DEINITIALIZE_RELEASE_HANDLES_AND_EMPTY_RE.test(res.text)) {
      deinitializeReleaseHandlesAndEmptyFiles.push(file.rel);
    }
    if (NO_SYNCHRONOUS_LOAD_SYNCHRONOUS_ON_GAME_THREAD_HYGIENE_ANTI_RE.test(res.text)) {
      antiPatternViolations.push(file.rel);
    }
  }

  const shouldCreateSubsystemGameWorldGuard = shouldCreateSubsystemGameWorldGuardFiles.length > 0;
  const softObjectPtrAndAsyncStreamableHandle = softObjectPtrAndAsyncStreamableHandleFiles.length > 0;
  const deinitializeReleaseHandlesAndEmpty = deinitializeReleaseHandlesAndEmptyFiles.length > 0;
  const noSynchronousLoadSynchronousOnGameThreadHygiene = antiPatternViolations.length === 0;

  const recommendations = [];
  if (!unrealEngine55SubsystemConfigReady) {
    recommendations.push("Configure Config/DefaultEngine.ini or *.Build.cs for Unreal Engine 5.5 asset streaming.");
  }
  if (!targetFilesFound) {
    recommendations.push("Add Unreal Engine implementation files (*.cpp, *.h) under Source/WorldStreaming/, Source/, src/ (e.g. Source/WorldStreaming/Private/AssetStreamingSubsystem.cpp).");
  } else {
    if (!shouldCreateSubsystemGameWorldGuard) {
      recommendations.push("Subsystem overrides ShouldCreateSubsystem() to exclude dedicated servers and editor preview worlds when visual-only.");
    }
    if (!softObjectPtrAndAsyncStreamableHandle) {
      recommendations.push("All heavy assets use TSoftObjectPtr<T> loaded via FStreamableManager::RequestAsyncLoad with TWeakObjectPtr callback guards.");
    }
    if (!deinitializeReleaseHandlesAndEmpty) {
      recommendations.push("Deinitialize() iterates ActiveHandles, calls ReleaseHandle() on every entry, and empties the map cleanly.");
    }
  }
  if (!noSynchronousLoadSynchronousOnGameThreadHygiene) {
    recommendations.push(`${"Load heavy assets asynchronously via FStreamableManager::RequestAsyncLoad instead of blocking with LoadSynchronous()."} (violations in: ${antiPatternViolations.join(', ')})`);
  }

  const strictFail =
    !unrealEngine55SubsystemConfigReady ||
    !targetFilesFound ||
    !shouldCreateSubsystemGameWorldGuard ||
    !softObjectPtrAndAsyncStreamableHandle ||
    !deinitializeReleaseHandlesAndEmpty ||
    !noSynchronousLoadSynchronousOnGameThreadHygiene;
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
        unrealEngine55SubsystemConfigReady,
        targetFilesFound,
        shouldCreateSubsystemGameWorldGuard,
        softObjectPtrAndAsyncStreamableHandle,
        deinitializeReleaseHandlesAndEmpty,
        noSynchronousLoadSynchronousOnGameThreadHygiene,
        strictPassed,
      },
      invariantRules: [
        { gate: "shouldCreateSubsystemGameWorldGuard", label: "ShouldCreateSubsystem checking World->IsGameWorld() && !IsRunningDedicatedServer()", matchedFiles: shouldCreateSubsystemGameWorldGuardFiles },
        { gate: "softObjectPtrAndAsyncStreamableHandle", label: "TSoftObjectPtr<UStaticMesh>, TWeakObjectPtr<UAssetStreamingSubsystem> callback guard, and FStreamableManager::RequestAsyncLoad", matchedFiles: softObjectPtrAndAsyncStreamableHandleFiles },
        { gate: "deinitializeReleaseHandlesAndEmpty", label: "ReleaseMesh and Deinitialize() calling ReleaseHandle() on every active FStreamableHandle and ActiveHandles.Empty()", matchedFiles: deinitializeReleaseHandlesAndEmptyFiles },
      ],
      antiPatternGuard: {
        gate: "noSynchronousLoadSynchronousOnGameThreadHygiene",
        label: "Zero blocking SoftMesh.LoadSynchronous() stalls on the Unreal game thread",
        violations: antiPatternViolations,
      },
      recommendations,
    };
    process.stdout.write(`${JSON.stringify(schemaReport, null, 2)}\n`);
    return;
  }

  const report = {
    skill: SKILL_SLUG,
    unrealEngine55SubsystemConfigReady,
    targetFilesFound,
    shouldCreateSubsystemGameWorldGuard,
    softObjectPtrAndAsyncStreamableHandle,
    deinitializeReleaseHandlesAndEmpty,
    noSynchronousLoadSynchronousOnGameThreadHygiene,
    strictPassed,
    configsFound,
    targetFileCount: targetFiles.length,
    recommendations,
  };

  if (opts.json) {
    process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  } else {
    emitHuman(
      `[${SKILL_SLUG}] unrealEngine55SubsystemConfigReady=${unrealEngine55SubsystemConfigReady} targetFilesFound=${targetFilesFound} shouldCreateSubsystemGameWorldGuard=${shouldCreateSubsystemGameWorldGuard} softObjectPtrAndAsyncStreamableHandle=${softObjectPtrAndAsyncStreamableHandle} deinitializeReleaseHandlesAndEmpty=${deinitializeReleaseHandlesAndEmpty} noSynchronousLoadSynchronousOnGameThreadHygiene=${noSynchronousLoadSynchronousOnGameThreadHygiene} strictPassed=${strictPassed}`,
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
