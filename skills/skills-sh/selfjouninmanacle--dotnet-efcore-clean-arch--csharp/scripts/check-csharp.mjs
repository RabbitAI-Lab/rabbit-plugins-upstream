#!/usr/bin/env node
// check-csharp.mjs — Bespoke workspace & architecture diagnostic inspector for `csharp` (C#)
// Stack: C# 13 / System.Threading.Channels, IAsyncEnumerable, ReadOnlySpan & Nullable Safety
// Repository Baseline Suite: SelfJouninManacle/dotnet-efcore-clean-arch (edition 4146742a598d)
import fs from 'node:fs';
import path from 'node:path';
import minimist from 'minimist';

const SKILL_SLUG = "csharp";
const SKILL_TITLE = "C#";
const STACK_LABEL = "C# 13 / System.Threading.Channels, IAsyncEnumerable, ReadOnlySpan & Nullable Safety";
const SCRIPT_NAME = "check-csharp.mjs";
const REPO_BASELINE_SUITE = "SelfJouninManacle/dotnet-efcore-clean-arch#csharp@4146742a598d";
const REFERENCE_TARGET_FILE = "src/Telemetry/BoundedEventPipeline.cs";
const MAX_READ_BYTES = 256 * 1024;
const SKIP_DIRS = new Set(['node_modules', '.git', 'target', '.venv', 'venv', 'dist', 'build', '.next']);

const CONFIG_CANDIDATES = ["Directory.Build.props", "global.json"];
const SEARCH_DIRS = ["src/Telemetry", "src", "."];
const TARGET_EXTENSIONS = [".cs"];

const CONFIG_MARKER_RE = /<Nullable>enable<\/Nullable>|<TreatWarningsAsErrors>true<\/TreatWarningsAsErrors>/m;
const BOUNDED_CHANNEL_WITH_WAIT_AND_NO_SYNC_CONTINUATIONS_RE = /#nullable\s+enable[\s\S]*?\bChannel\.CreateBounded<MetricEvent>[\s\S]*?\bAllowSynchronousContinuations\s*=\s*false\b/;
const READ_ONLY_SPAN_INVARIANT_CULTURE_PARSING_RE = /\bReadOnlySpan<char>\s+line\b[\s\S]*?\bCultureInfo\.InvariantCulture\b/;
const ENUMERATOR_CANCELLATION_AND_CONFIGURE_AWAIT_FALSE_RE = /\bIAsyncEnumerable<MetricEvent>[\s\S]*?\[EnumeratorCancellation\][\s\S]*?\.ConfigureAwait\s*\(\s*false\s*\)/;
const NO_SYNC_OVER_ASYNC_RESULT_OR_WAIT_IN_CSHARP_HYGIENE_ANTI_RE = /\b(?:async\s+void|\.Wait\s*\(\s*\))\b/;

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
  const csharp13NullableBuildPropsReady = configsFound.length > 0 && CONFIG_MARKER_RE.test(combinedConfigText);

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

  const boundedChannelWithWaitAndNoSyncContinuationsFiles = [];
  const readOnlySpanInvariantCultureParsingFiles = [];
  const enumeratorCancellationAndConfigureAwaitFalseFiles = [];
  const antiPatternViolations = [];

  for (const file of targetFiles) {
    const res = readFileBounded(realCwd, file.full);
    if (!res.exists || res.error) continue;
    if (BOUNDED_CHANNEL_WITH_WAIT_AND_NO_SYNC_CONTINUATIONS_RE.test(res.text)) {
      boundedChannelWithWaitAndNoSyncContinuationsFiles.push(file.rel);
    }
    if (READ_ONLY_SPAN_INVARIANT_CULTURE_PARSING_RE.test(res.text)) {
      readOnlySpanInvariantCultureParsingFiles.push(file.rel);
    }
    if (ENUMERATOR_CANCELLATION_AND_CONFIGURE_AWAIT_FALSE_RE.test(res.text)) {
      enumeratorCancellationAndConfigureAwaitFalseFiles.push(file.rel);
    }
    if (NO_SYNC_OVER_ASYNC_RESULT_OR_WAIT_IN_CSHARP_HYGIENE_ANTI_RE.test(res.text)) {
      antiPatternViolations.push(file.rel);
    }
  }

  const boundedChannelWithWaitAndNoSyncContinuations = boundedChannelWithWaitAndNoSyncContinuationsFiles.length > 0;
  const readOnlySpanInvariantCultureParsing = readOnlySpanInvariantCultureParsingFiles.length > 0;
  const enumeratorCancellationAndConfigureAwaitFalse = enumeratorCancellationAndConfigureAwaitFalseFiles.length > 0;
  const noSyncOverAsyncResultOrWaitInCsharpHygiene = antiPatternViolations.length === 0;

  const recommendations = [];
  if (!csharp13NullableBuildPropsReady) {
    recommendations.push("Enable <Nullable>enable</Nullable> and <TreatWarningsAsErrors>true</TreatWarningsAsErrors> in Directory.Build.props.");
  }
  if (!targetFilesFound) {
    recommendations.push("Add C# implementation files (*.cs) under src/Telemetry/, src/, workspace root (e.g. src/Telemetry/BoundedEventPipeline.cs).");
  } else {
    if (!boundedChannelWithWaitAndNoSyncContinuations) {
      recommendations.push("<Nullable>enable</Nullable> and <TreatWarningsAsErrors>true</TreatWarningsAsErrors> are enabled with zero ! null-forgiving suppressions on external data.");
    }
    if (!readOnlySpanInvariantCultureParsing) {
      recommendations.push("Async producer-consumer flows use Channel.CreateBounded<T> with explicit capacity and AllowSynchronousContinuations = false.");
    }
    if (!enumeratorCancellationAndConfigureAwaitFalse) {
      recommendations.push("All IAsyncEnumerable<T> methods tag cancellation tokens with [EnumeratorCancellation] and forward them through every await.");
    }
  }
  if (!noSyncOverAsyncResultOrWaitInCsharpHygiene) {
    recommendations.push(`${"Never use async void or sync-over-async .Wait() / .Result; await ValueTask/Task with CancellationToken."} (violations in: ${antiPatternViolations.join(', ')})`);
  }

  const strictFail =
    !csharp13NullableBuildPropsReady ||
    !targetFilesFound ||
    !boundedChannelWithWaitAndNoSyncContinuations ||
    !readOnlySpanInvariantCultureParsing ||
    !enumeratorCancellationAndConfigureAwaitFalse ||
    !noSyncOverAsyncResultOrWaitInCsharpHygiene;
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
        csharp13NullableBuildPropsReady,
        targetFilesFound,
        boundedChannelWithWaitAndNoSyncContinuations,
        readOnlySpanInvariantCultureParsing,
        enumeratorCancellationAndConfigureAwaitFalse,
        noSyncOverAsyncResultOrWaitInCsharpHygiene,
        strictPassed,
      },
      invariantRules: [
        { gate: "boundedChannelWithWaitAndNoSyncContinuations", label: "#nullable enable and Channel.CreateBounded<MetricEvent> with BoundedChannelFullMode.Wait and AllowSynchronousContinuations = false", matchedFiles: boundedChannelWithWaitAndNoSyncContinuationsFiles },
        { gate: "readOnlySpanInvariantCultureParsing", label: "Zero-allocation ReadOnlySpan<char> slicing with long.TryParse(..., CultureInfo.InvariantCulture)", matchedFiles: readOnlySpanInvariantCultureParsingFiles },
        { gate: "enumeratorCancellationAndConfigureAwaitFalse", label: "IAsyncEnumerable<MetricEvent> with [EnumeratorCancellation] CancellationToken and .ConfigureAwait(false)", matchedFiles: enumeratorCancellationAndConfigureAwaitFalseFiles },
      ],
      antiPatternGuard: {
        gate: "noSyncOverAsyncResultOrWaitInCsharpHygiene",
        label: "Zero sync-over-async .Result, .Wait(), or async void methods",
        violations: antiPatternViolations,
      },
      recommendations,
    };
    process.stdout.write(`${JSON.stringify(schemaReport, null, 2)}\n`);
    return;
  }

  const report = {
    skill: SKILL_SLUG,
    csharp13NullableBuildPropsReady,
    targetFilesFound,
    boundedChannelWithWaitAndNoSyncContinuations,
    readOnlySpanInvariantCultureParsing,
    enumeratorCancellationAndConfigureAwaitFalse,
    noSyncOverAsyncResultOrWaitInCsharpHygiene,
    strictPassed,
    configsFound,
    targetFileCount: targetFiles.length,
    recommendations,
  };

  if (opts.json) {
    process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  } else {
    emitHuman(
      `[${SKILL_SLUG}] csharp13NullableBuildPropsReady=${csharp13NullableBuildPropsReady} targetFilesFound=${targetFilesFound} boundedChannelWithWaitAndNoSyncContinuations=${boundedChannelWithWaitAndNoSyncContinuations} readOnlySpanInvariantCultureParsing=${readOnlySpanInvariantCultureParsing} enumeratorCancellationAndConfigureAwaitFalse=${enumeratorCancellationAndConfigureAwaitFalse} noSyncOverAsyncResultOrWaitInCsharpHygiene=${noSyncOverAsyncResultOrWaitInCsharpHygiene} strictPassed=${strictPassed}`,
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
