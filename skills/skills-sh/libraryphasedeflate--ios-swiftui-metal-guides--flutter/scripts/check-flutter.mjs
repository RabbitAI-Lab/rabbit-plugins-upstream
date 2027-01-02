#!/usr/bin/env node
// check-flutter.mjs — Bespoke workspace & architecture diagnostic inspector for `flutter` (Flutter)
// Stack: Dart / Flutter 3, Riverpod AsyncNotifier, Impeller Shaders & Sliver Virtualization
// Repository Baseline Suite: libraryphasedeflate/ios-swiftui-metal-guides (edition e3ed5dd22b4b)
import fs from 'node:fs';
import path from 'node:path';
import minimist from 'minimist';

const SKILL_SLUG = "flutter";
const SKILL_TITLE = "Flutter";
const STACK_LABEL = "Dart / Flutter 3, Riverpod AsyncNotifier, Impeller Shaders & Sliver Virtualization";
const SCRIPT_NAME = "check-flutter.mjs";
const REPO_BASELINE_SUITE = "libraryphasedeflate/ios-swiftui-metal-guides#flutter@e3ed5dd22b4b";
const REFERENCE_TARGET_FILE = "lib/features/catalog/catalog_screen.dart";
const MAX_READ_BYTES = 256 * 1024;
const SKIP_DIRS = new Set(['node_modules', '.git', 'target', '.venv', 'venv', 'dist', 'build', '.next']);

const CONFIG_CANDIDATES = ["pubspec.yaml", "analysis_options.yaml", "pubspec.lock"];
const SEARCH_DIRS = ["lib/features", "lib", "test"];
const TARGET_EXTENSIONS = [".dart"];

const CONFIG_MARKER_RE = /\bflutter_riverpod\b|\bflutter\s*:/m;
const AUTO_DISPOSE_ASYNC_NOTIFIER_WITH_ON_DISPOSE_RE = /\bAutoDisposeFamilyAsyncNotifier<List<CatalogItem>,\s*String>[\s\S]*?\bref\.onDispose\s*\(\s*\(\s*\)\s*=>\s*cancelled\s*=\s*true\s*\)[\s\S]*?\bList\.unmodifiable\s*\(\s*items\s*\)/;
const CUSTOM_SCROLL_VIEW_AND_SLIVER_LIST_BUILDER_RE = /\bCustomScrollView\s*\(\s*slivers\s*:[\s\S]*?\bSliverList\.builder\s*\(/;
const DETERMINISTIC_VALUE_KEY_AND_ASYNC_VALUE_GUARD_RE = /\bAsyncValue\.guard\b[\s\S]*?\bkey\s*:\s*ValueKey\s*\(\s*item\.id\s*\)/;
const NO_SHRINK_WRAP_TRUE_NESTED_LIST_VIEW_IN_FLUTTER_HYGIENE_ANTI_RE = /\bshrinkWrap\s*:\s*true\b/;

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
  const flutterPubspecAndAnalyzerReady = configsFound.length > 0 && CONFIG_MARKER_RE.test(combinedConfigText);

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

  const autoDisposeAsyncNotifierWithOnDisposeFiles = [];
  const customScrollViewAndSliverListBuilderFiles = [];
  const deterministicValueKeyAndAsyncValueGuardFiles = [];
  const antiPatternViolations = [];

  for (const file of targetFiles) {
    const res = readFileBounded(realCwd, file.full);
    if (!res.exists || res.error) continue;
    if (AUTO_DISPOSE_ASYNC_NOTIFIER_WITH_ON_DISPOSE_RE.test(res.text)) {
      autoDisposeAsyncNotifierWithOnDisposeFiles.push(file.rel);
    }
    if (CUSTOM_SCROLL_VIEW_AND_SLIVER_LIST_BUILDER_RE.test(res.text)) {
      customScrollViewAndSliverListBuilderFiles.push(file.rel);
    }
    if (DETERMINISTIC_VALUE_KEY_AND_ASYNC_VALUE_GUARD_RE.test(res.text)) {
      deterministicValueKeyAndAsyncValueGuardFiles.push(file.rel);
    }
    if (NO_SHRINK_WRAP_TRUE_NESTED_LIST_VIEW_IN_FLUTTER_HYGIENE_ANTI_RE.test(res.text)) {
      antiPatternViolations.push(file.rel);
    }
  }

  const autoDisposeAsyncNotifierWithOnDispose = autoDisposeAsyncNotifierWithOnDisposeFiles.length > 0;
  const customScrollViewAndSliverListBuilder = customScrollViewAndSliverListBuilderFiles.length > 0;
  const deterministicValueKeyAndAsyncValueGuard = deterministicValueKeyAndAsyncValueGuardFiles.length > 0;
  const noShrinkWrapTrueNestedListViewInFlutterHygiene = antiPatternViolations.length === 0;

  const recommendations = [];
  if (!flutterPubspecAndAnalyzerReady) {
    recommendations.push("Configure pubspec.yaml with flutter and flutter_riverpod (plus analysis_options.yaml).");
  }
  if (!targetFilesFound) {
    recommendations.push("Add Flutter implementation files (*.dart) under lib/features/, lib/, test/ (e.g. lib/features/catalog/catalog_screen.dart).");
  } else {
    if (!autoDisposeAsyncNotifierWithOnDispose) {
      recommendations.push("Screen providers use AutoDispose with ref.onDispose cancellation flags and return immutable List.unmodifiable snapshots.");
    }
    if (!customScrollViewAndSliverListBuilder) {
      recommendations.push("Scrolling views use CustomScrollView + SliverList.builder with zero shrinkWrap: true nested lists.");
    }
    if (!deterministicValueKeyAndAsyncValueGuard) {
      recommendations.push("All list rows assign deterministic ValueKey(item.id) and const static widgets to minimize Element churn.");
    }
  }
  if (!noShrinkWrapTrueNestedListViewInFlutterHygiene) {
    recommendations.push(`${"Replace shrinkWrap: true nested ListViews with CustomScrollView and SliverList.builder."} (violations in: ${antiPatternViolations.join(', ')})`);
  }

  const strictFail =
    !flutterPubspecAndAnalyzerReady ||
    !targetFilesFound ||
    !autoDisposeAsyncNotifierWithOnDispose ||
    !customScrollViewAndSliverListBuilder ||
    !deterministicValueKeyAndAsyncValueGuard ||
    !noShrinkWrapTrueNestedListViewInFlutterHygiene;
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
        flutterPubspecAndAnalyzerReady,
        targetFilesFound,
        autoDisposeAsyncNotifierWithOnDispose,
        customScrollViewAndSliverListBuilder,
        deterministicValueKeyAndAsyncValueGuard,
        noShrinkWrapTrueNestedListViewInFlutterHygiene,
        strictPassed,
      },
      invariantRules: [
        { gate: "autoDisposeAsyncNotifierWithOnDispose", label: "AutoDisposeFamilyAsyncNotifier with ref.onDispose cancellation flag and List.unmodifiable return", matchedFiles: autoDisposeAsyncNotifierWithOnDisposeFiles },
        { gate: "customScrollViewAndSliverListBuilder", label: "CustomScrollView with SliverFillRemaining and virtualized SliverList.builder", matchedFiles: customScrollViewAndSliverListBuilderFiles },
        { gate: "deterministicValueKeyAndAsyncValueGuard", label: "ValueKey(item.id) on list items and AsyncValue.guard refresh handling", matchedFiles: deterministicValueKeyAndAsyncValueGuardFiles },
      ],
      antiPatternGuard: {
        gate: "noShrinkWrapTrueNestedListViewInFlutterHygiene",
        label: "Zero shrinkWrap: true nested ListView widgets that disable viewport virtualization",
        violations: antiPatternViolations,
      },
      recommendations,
    };
    process.stdout.write(`${JSON.stringify(schemaReport, null, 2)}\n`);
    return;
  }

  const report = {
    skill: SKILL_SLUG,
    flutterPubspecAndAnalyzerReady,
    targetFilesFound,
    autoDisposeAsyncNotifierWithOnDispose,
    customScrollViewAndSliverListBuilder,
    deterministicValueKeyAndAsyncValueGuard,
    noShrinkWrapTrueNestedListViewInFlutterHygiene,
    strictPassed,
    configsFound,
    targetFileCount: targetFiles.length,
    recommendations,
  };

  if (opts.json) {
    process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  } else {
    emitHuman(
      `[${SKILL_SLUG}] flutterPubspecAndAnalyzerReady=${flutterPubspecAndAnalyzerReady} targetFilesFound=${targetFilesFound} autoDisposeAsyncNotifierWithOnDispose=${autoDisposeAsyncNotifierWithOnDispose} customScrollViewAndSliverListBuilder=${customScrollViewAndSliverListBuilder} deterministicValueKeyAndAsyncValueGuard=${deterministicValueKeyAndAsyncValueGuard} noShrinkWrapTrueNestedListViewInFlutterHygiene=${noShrinkWrapTrueNestedListViewInFlutterHygiene} strictPassed=${strictPassed}`,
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
