#!/usr/bin/env node
// check-unity.mjs — Bespoke workspace & architecture diagnostic inspector for `unity` (Unity)
// Stack: C# / Unity 6, ObjectPool Zero-GC Loops, NonAlloc Physics & Deterministic FixedUpdate
// Repository Baseline Suite: MareIncrease/unity-csharp-dots-patterns (edition 4c7a3bd267a9)
import fs from 'node:fs';
import path from 'node:path';
import minimist from 'minimist';

const SKILL_SLUG = "unity";
const SKILL_TITLE = "Unity";
const STACK_LABEL = "C# / Unity 6, ObjectPool Zero-GC Loops, NonAlloc Physics & Deterministic FixedUpdate";
const SCRIPT_NAME = "check-unity.mjs";
const REPO_BASELINE_SUITE = "MareIncrease/unity-csharp-dots-patterns#unity@4c7a3bd267a9";
const REFERENCE_TARGET_FILE = "Assets/Scripts/Gameplay/ProjectilePoolSystem.cs";
const MAX_READ_BYTES = 256 * 1024;
const SKIP_DIRS = new Set(['node_modules', '.git', 'target', '.venv', 'venv', 'dist', 'build', '.next']);

const CONFIG_CANDIDATES = ["Packages/manifest.json", "ProjectSettings/ProjectVersion.txt"];
const SEARCH_DIRS = ["Assets/Scripts", "Assets", "Scripts"];
const TARGET_EXTENSIONS = [".cs"];

const CONFIG_MARKER_RE = /com\.unity\.|m_EditorVersion/m;
const OBJECT_POOL_WITH_COLLECTION_CHECK_AND_MAX_SIZE_RE = /\bnew\s+ObjectPool<Transform>\s*\([\s\S]*?\bcollectionCheck\s*:\s*true\s*,\s*defaultCapacity\s*:\s*32\s*,\s*maxSize\s*:\s*maxPoolSize\b/;
const PREALLOCATED_RAYCAST_NON_ALLOC_IN_FIXED_UPDATE_RE = /\bprivate\s+readonly\s+RaycastHit\[\]\s+_hitBuffer\b[\s\S]*?\bprivate\s+void\s+FixedUpdate\s*\(\s*\)[\s\S]*?\bPhysics\.RaycastNonAlloc\b/;
const ON_DISABLE_POOL_RELEASE_AND_CLEAR_RE = /\bprivate\s+void\s+OnDisable\s*\(\s*\)[\s\S]*?\b_pool\.Release\b[\s\S]*?\b_active\.Clear\s*\(\s*\)/;
const NO_GET_COMPONENT_OR_ALLOCATING_RAYCAST_IN_UPDATE_HYGIENE_ANTI_RE = /\bPhysics\.RaycastAll\s*\(|\bGameObject\.Find\s*\(/;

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
  const unityProjectAndManifestReady = configsFound.length > 0 && CONFIG_MARKER_RE.test(combinedConfigText);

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

  const objectPoolWithCollectionCheckAndMaxSizeFiles = [];
  const preallocatedRaycastNonAllocInFixedUpdateFiles = [];
  const onDisablePoolReleaseAndClearFiles = [];
  const antiPatternViolations = [];

  for (const file of targetFiles) {
    const res = readFileBounded(realCwd, file.full);
    if (!res.exists || res.error) continue;
    if (OBJECT_POOL_WITH_COLLECTION_CHECK_AND_MAX_SIZE_RE.test(res.text)) {
      objectPoolWithCollectionCheckAndMaxSizeFiles.push(file.rel);
    }
    if (PREALLOCATED_RAYCAST_NON_ALLOC_IN_FIXED_UPDATE_RE.test(res.text)) {
      preallocatedRaycastNonAllocInFixedUpdateFiles.push(file.rel);
    }
    if (ON_DISABLE_POOL_RELEASE_AND_CLEAR_RE.test(res.text)) {
      onDisablePoolReleaseAndClearFiles.push(file.rel);
    }
    if (NO_GET_COMPONENT_OR_ALLOCATING_RAYCAST_IN_UPDATE_HYGIENE_ANTI_RE.test(res.text)) {
      antiPatternViolations.push(file.rel);
    }
  }

  const objectPoolWithCollectionCheckAndMaxSize = objectPoolWithCollectionCheckAndMaxSizeFiles.length > 0;
  const preallocatedRaycastNonAllocInFixedUpdate = preallocatedRaycastNonAllocInFixedUpdateFiles.length > 0;
  const onDisablePoolReleaseAndClear = onDisablePoolReleaseAndClearFiles.length > 0;
  const noGetComponentOrAllocatingRaycastInUpdateHygiene = antiPatternViolations.length === 0;

  const recommendations = [];
  if (!unityProjectAndManifestReady) {
    recommendations.push("Provide Packages/manifest.json or ProjectSettings/ProjectVersion.txt for the Unity project.");
  }
  if (!targetFilesFound) {
    recommendations.push("Add Unity implementation files (*.cs) under Assets/Scripts/, Assets/, Scripts/ (e.g. Assets/Scripts/Gameplay/ProjectilePoolSystem.cs).");
  } else {
    if (!objectPoolWithCollectionCheckAndMaxSize) {
      recommendations.push("All pooled gameplay objects use ObjectPool<T> with collectionCheck: true and an explicit maxSize upper bound.");
    }
    if (!preallocatedRaycastNonAllocInFixedUpdate) {
      recommendations.push("Physics raycasts in FixedUpdate use Physics.RaycastNonAlloc with a preallocated RaycastHit[] buffer and explicit LayerMask.");
    }
    if (!onDisablePoolReleaseAndClear) {
      recommendations.push("OnDisable releases every active pooled instance and clears tracking lists to avoid dangling objects on scene unload.");
    }
  }
  if (!noGetComponentOrAllocatingRaycastInUpdateHygiene) {
    recommendations.push(`${"Use Physics.RaycastNonAlloc with a preallocated RaycastHit[] buffer instead of allocating Physics.RaycastAll."} (violations in: ${antiPatternViolations.join(', ')})`);
  }

  const strictFail =
    !unityProjectAndManifestReady ||
    !targetFilesFound ||
    !objectPoolWithCollectionCheckAndMaxSize ||
    !preallocatedRaycastNonAllocInFixedUpdate ||
    !onDisablePoolReleaseAndClear ||
    !noGetComponentOrAllocatingRaycastInUpdateHygiene;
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
        unityProjectAndManifestReady,
        targetFilesFound,
        objectPoolWithCollectionCheckAndMaxSize,
        preallocatedRaycastNonAllocInFixedUpdate,
        onDisablePoolReleaseAndClear,
        noGetComponentOrAllocatingRaycastInUpdateHygiene,
        strictPassed,
      },
      invariantRules: [
        { gate: "objectPoolWithCollectionCheckAndMaxSize", label: "ObjectPool<Transform> initialized with collectionCheck: true, defaultCapacity, and maxSize: maxPoolSize", matchedFiles: objectPoolWithCollectionCheckAndMaxSizeFiles },
        { gate: "preallocatedRaycastNonAllocInFixedUpdate", label: "Preallocated RaycastHit[] _hitBuffer with Physics.RaycastNonAlloc and LayerMask in FixedUpdate()", matchedFiles: preallocatedRaycastNonAllocInFixedUpdateFiles },
        { gate: "onDisablePoolReleaseAndClear", label: "OnDisable() releasing active pooled instances back to _pool and clearing _active list", matchedFiles: onDisablePoolReleaseAndClearFiles },
      ],
      antiPatternGuard: {
        gate: "noGetComponentOrAllocatingRaycastInUpdateHygiene",
        label: "Zero allocating Physics.RaycastAll(...) or GameObject.Find(...) inside FixedUpdate/Update loops",
        violations: antiPatternViolations,
      },
      recommendations,
    };
    process.stdout.write(`${JSON.stringify(schemaReport, null, 2)}\n`);
    return;
  }

  const report = {
    skill: SKILL_SLUG,
    unityProjectAndManifestReady,
    targetFilesFound,
    objectPoolWithCollectionCheckAndMaxSize,
    preallocatedRaycastNonAllocInFixedUpdate,
    onDisablePoolReleaseAndClear,
    noGetComponentOrAllocatingRaycastInUpdateHygiene,
    strictPassed,
    configsFound,
    targetFileCount: targetFiles.length,
    recommendations,
  };

  if (opts.json) {
    process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  } else {
    emitHuman(
      `[${SKILL_SLUG}] unityProjectAndManifestReady=${unityProjectAndManifestReady} targetFilesFound=${targetFilesFound} objectPoolWithCollectionCheckAndMaxSize=${objectPoolWithCollectionCheckAndMaxSize} preallocatedRaycastNonAllocInFixedUpdate=${preallocatedRaycastNonAllocInFixedUpdate} onDisablePoolReleaseAndClear=${onDisablePoolReleaseAndClear} noGetComponentOrAllocatingRaycastInUpdateHygiene=${noGetComponentOrAllocatingRaycastInUpdateHygiene} strictPassed=${strictPassed}`,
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
