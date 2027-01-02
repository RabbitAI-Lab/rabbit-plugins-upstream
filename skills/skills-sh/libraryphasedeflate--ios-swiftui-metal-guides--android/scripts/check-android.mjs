#!/usr/bin/env node
// check-android.mjs — Bespoke workspace & architecture diagnostic inspector for `android` (Android)
// Stack: Kotlin / Jetpack Compose, ViewModel StateFlow, Lifecycle Collection & Process-Death Safety
// Repository Baseline Suite: libraryphasedeflate/ios-swiftui-metal-guides (edition 2f5c737e72d9)
import fs from 'node:fs';
import path from 'node:path';
import minimist from 'minimist';

const SKILL_SLUG = "android";
const SKILL_TITLE = "Android";
const STACK_LABEL = "Kotlin / Jetpack Compose, ViewModel StateFlow, Lifecycle Collection & Process-Death Safety";
const SCRIPT_NAME = "check-android.mjs";
const REPO_BASELINE_SUITE = "libraryphasedeflate/ios-swiftui-metal-guides#android@2f5c737e72d9";
const REFERENCE_TARGET_FILE = "app/src/main/kotlin/dev/mobilekit/feed/FeedScreen.kt";
const MAX_READ_BYTES = 256 * 1024;
const SKIP_DIRS = new Set(['node_modules', '.git', 'target', '.venv', 'venv', 'dist', 'build', '.next']);

const CONFIG_CANDIDATES = ["build.gradle.kts", "settings.gradle.kts", "gradle/libs.versions.toml", "app/src/main/AndroidManifest.xml"];
const SEARCH_DIRS = ["app/src/main/kotlin", "app/src", "src"];
const TARGET_EXTENSIONS = [".kt"];

const CONFIG_MARKER_RE = /androidx\.compose|androidx\.lifecycle|android/m;
const IMMUTABLE_UI_MODELS_AND_SAVED_STATE_HANDLE_RE = /@Immutable\s*\ndata\s+class\s+ArticleRow\b[\s\S]*?@Immutable\s*\nsealed\s+interface\s+FeedUiState\b[\s\S]*?\bsavedStateHandle\.getStateFlow\b/;
const STATE_IN_WHILE_SUBSCRIBED5000_RE = /\.stateIn\s*\(\s*viewModelScope\s*,\s*SharingStarted\.WhileSubscribed\s*\(\s*5_000\s*\)\s*,\s*FeedUiState\.Loading\s*\)/;
const COLLECT_AS_STATE_WITH_LIFECYCLE_AND_KEYED_LAZY_COLUMN_RE = /\bcollectAsStateWithLifecycle\s*\(\s*\)[\s\S]*?\bLazyColumn\b[\s\S]*?\bitems\s*\(\s*items\s*=\s*current\.rows\s*,\s*key\s*=\s*\{\s*it\.id\s*\}\s*,\s*contentType\s*=\s*\{\s*it\.category\s*\}\s*\)/;
const NO_UNSCOPED_COLLECT_AS_STATE_OR_SHARING_EAGERLY_HYGIENE_ANTI_RE = /\bSharingStarted\.Eagerly\b|\.collectAsState\s*\(\s*\)/;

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
  const androidGradleConfigReady = configsFound.length > 0 && CONFIG_MARKER_RE.test(combinedConfigText);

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

  const immutableUiModelsAndSavedStateHandleFiles = [];
  const stateInWhileSubscribed5000Files = [];
  const collectAsStateWithLifecycleAndKeyedLazyColumnFiles = [];
  const antiPatternViolations = [];

  for (const file of targetFiles) {
    const res = readFileBounded(realCwd, file.full);
    if (!res.exists || res.error) continue;
    if (IMMUTABLE_UI_MODELS_AND_SAVED_STATE_HANDLE_RE.test(res.text)) {
      immutableUiModelsAndSavedStateHandleFiles.push(file.rel);
    }
    if (STATE_IN_WHILE_SUBSCRIBED5000_RE.test(res.text)) {
      stateInWhileSubscribed5000Files.push(file.rel);
    }
    if (COLLECT_AS_STATE_WITH_LIFECYCLE_AND_KEYED_LAZY_COLUMN_RE.test(res.text)) {
      collectAsStateWithLifecycleAndKeyedLazyColumnFiles.push(file.rel);
    }
    if (NO_UNSCOPED_COLLECT_AS_STATE_OR_SHARING_EAGERLY_HYGIENE_ANTI_RE.test(res.text)) {
      antiPatternViolations.push(file.rel);
    }
  }

  const immutableUiModelsAndSavedStateHandle = immutableUiModelsAndSavedStateHandleFiles.length > 0;
  const stateInWhileSubscribed5000 = stateInWhileSubscribed5000Files.length > 0;
  const collectAsStateWithLifecycleAndKeyedLazyColumn = collectAsStateWithLifecycleAndKeyedLazyColumnFiles.length > 0;
  const noUnscopedCollectAsStateOrSharingEagerlyHygiene = antiPatternViolations.length === 0;

  const recommendations = [];
  if (!androidGradleConfigReady) {
    recommendations.push("Configure build.gradle.kts with Jetpack Compose and lifecycle-runtime-compose dependencies.");
  }
  if (!targetFilesFound) {
    recommendations.push("Add Android implementation files (*.kt) under app/src/main/kotlin/, app/src/, src/ (e.g. app/src/main/kotlin/dev/mobilekit/feed/FeedScreen.kt).");
  } else {
    if (!immutableUiModelsAndSavedStateHandle) {
      recommendations.push("Every ViewModel flow converts via SharingStarted.WhileSubscribed(5_000) and is collected via collectAsStateWithLifecycle().");
    }
    if (!stateInWhileSubscribed5000) {
      recommendations.push("All LazyColumn items define deterministic key and contentType lambdas with @Immutable UI models.");
    }
    if (!collectAsStateWithLifecycleAndKeyedLazyColumn) {
      recommendations.push("Screen filter and route inputs survive OS process death through SavedStateHandle instead of ephemeral in-memory fields.");
    }
  }
  if (!noUnscopedCollectAsStateOrSharingEagerlyHygiene) {
    recommendations.push(`${"Use collectAsStateWithLifecycle() and SharingStarted.WhileSubscribed(5_000) in Jetpack Compose screens."} (violations in: ${antiPatternViolations.join(', ')})`);
  }

  const strictFail =
    !androidGradleConfigReady ||
    !targetFilesFound ||
    !immutableUiModelsAndSavedStateHandle ||
    !stateInWhileSubscribed5000 ||
    !collectAsStateWithLifecycleAndKeyedLazyColumn ||
    !noUnscopedCollectAsStateOrSharingEagerlyHygiene;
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
        androidGradleConfigReady,
        targetFilesFound,
        immutableUiModelsAndSavedStateHandle,
        stateInWhileSubscribed5000,
        collectAsStateWithLifecycleAndKeyedLazyColumn,
        noUnscopedCollectAsStateOrSharingEagerlyHygiene,
        strictPassed,
      },
      invariantRules: [
        { gate: "immutableUiModelsAndSavedStateHandle", label: "@Immutable data/sealed UI state models and SavedStateHandle.getStateFlow process-death persistence", matchedFiles: immutableUiModelsAndSavedStateHandleFiles },
        { gate: "stateInWhileSubscribed5000", label: "StateFlow exposed via .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000), FeedUiState.Loading)", matchedFiles: stateInWhileSubscribed5000Files },
        { gate: "collectAsStateWithLifecycleAndKeyedLazyColumn", label: "collectAsStateWithLifecycle() and LazyColumn items(..., key = { it.id }, contentType = { it.category })", matchedFiles: collectAsStateWithLifecycleAndKeyedLazyColumnFiles },
      ],
      antiPatternGuard: {
        gate: "noUnscopedCollectAsStateOrSharingEagerlyHygiene",
        label: "No lifecycle-unaware .collectAsState() or SharingStarted.Eagerly on UI screen flows",
        violations: antiPatternViolations,
      },
      recommendations,
    };
    process.stdout.write(`${JSON.stringify(schemaReport, null, 2)}\n`);
    return;
  }

  const report = {
    skill: SKILL_SLUG,
    androidGradleConfigReady,
    targetFilesFound,
    immutableUiModelsAndSavedStateHandle,
    stateInWhileSubscribed5000,
    collectAsStateWithLifecycleAndKeyedLazyColumn,
    noUnscopedCollectAsStateOrSharingEagerlyHygiene,
    strictPassed,
    configsFound,
    targetFileCount: targetFiles.length,
    recommendations,
  };

  if (opts.json) {
    process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  } else {
    emitHuman(
      `[${SKILL_SLUG}] androidGradleConfigReady=${androidGradleConfigReady} targetFilesFound=${targetFilesFound} immutableUiModelsAndSavedStateHandle=${immutableUiModelsAndSavedStateHandle} stateInWhileSubscribed5000=${stateInWhileSubscribed5000} collectAsStateWithLifecycleAndKeyedLazyColumn=${collectAsStateWithLifecycleAndKeyedLazyColumn} noUnscopedCollectAsStateOrSharingEagerlyHygiene=${noUnscopedCollectAsStateOrSharingEagerlyHygiene} strictPassed=${strictPassed}`,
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
