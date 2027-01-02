#!/usr/bin/env node
// check-monitoring.mjs — Bespoke workspace & architecture diagnostic inspector for `monitoring` (Monitoring)
// Stack: TypeScript / OpenTelemetry Metrics, Tracing & SLO Burn-Rate SRE
// Repository Baseline Suite: CongressmanInertia/kubernetes-terraform-devops-skills (edition 0ec017d5b977)
import fs from 'node:fs';
import path from 'node:path';
import minimist from 'minimist';

const SKILL_SLUG = "monitoring";
const SKILL_TITLE = "Monitoring";
const STACK_LABEL = "TypeScript / OpenTelemetry Metrics, Tracing & SLO Burn-Rate SRE";
const SCRIPT_NAME = "check-monitoring.mjs";
const REPO_BASELINE_SUITE = "CongressmanInertia/kubernetes-terraform-devops-skills#monitoring@0ec017d5b977";
const REFERENCE_TARGET_FILE = "src/telemetry/otelInstrumentation.ts";
const MAX_READ_BYTES = 256 * 1024;
const SKIP_DIRS = new Set(['node_modules', '.git', 'target', '.venv', 'venv', 'dist', 'build', '.next']);

const CONFIG_CANDIDATES = ["package.json", "tsconfig.json"];
const EXPECTED_PACKAGES = ["@opentelemetry/api", "@opentelemetry/sdk-node", "@opentelemetry/sdk-metrics"];
const SEARCH_DIRS = ["src/telemetry", "src", "app"];
const TARGET_EXTENSIONS = [".ts", ".js", ".mjs"];

const CONFIG_MARKER_RE = /"@opentelemetry\/api"\s*:[\s\S]*?"@opentelemetry\/sdk-node"\s*:/m;
const BOUNDED_BATCH_SPAN_AND_METRIC_READERS_RE = /service\.name[\s\S]*?\bBatchSpanProcessor\b[\s\S]*?\bPeriodicExportingMetricReader\b/;
const SLO_LATENCY_HISTOGRAM_BUCKETS_RE = /\bSLO_LATENCY_BUCKETS_MS\b[\s\S]*?\bexplicitBucketBoundaries\b/;
const LOW_CARDINALITY_ROUTE_TEMPLATES_AND_SPAN_END_RE = /http\.route[\s\S]*?\bSpanStatusCode\.ERROR\b[\s\S]*?\bspan\.end\s*\(\s*\)/;
const NO_SIMPLE_SPAN_PROCESSOR_OR_HIGH_CARD_LABELS_HYGIENE_ANTI_RE = /\bSimpleSpanProcessor\b|requestDurationMs\.record\([^)]*requestId/;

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

function stripJsonComments(raw) {
  let noComments = '';
  let inString = false;
  for (let i = 0; i < raw.length; i += 1) {
    const ch = raw[i];
    const next = raw[i + 1];
    if (inString) {
      noComments += ch;
      if (ch === '\\' && i + 1 < raw.length) {
        noComments += raw[i + 1];
        i += 1;
      } else if (ch === '"') {
        inString = false;
      }
      continue;
    }
    if (ch === '"') {
      inString = true;
      noComments += ch;
      continue;
    }
    if (ch === '/' && next === '/') {
      while (i < raw.length && raw[i] !== '\n') i += 1;
      noComments += '\n';
      continue;
    }
    if (ch === '/' && next === '*') {
      i += 2;
      while (i < raw.length && !(raw[i] === '*' && raw[i + 1] === '/')) i += 1;
      i += 1;
      noComments += ' ';
      continue;
    }
    noComments += ch;
  }

  let out = '';
  inString = false;
  for (let i = 0; i < noComments.length; i += 1) {
    const ch = noComments[i];
    if (inString) {
      out += ch;
      if (ch === '\\' && i + 1 < noComments.length) {
        out += noComments[i + 1];
        i += 1;
      } else if (ch === '"') {
        inString = false;
      }
      continue;
    }
    if (ch === '"') {
      inString = true;
      out += ch;
      continue;
    }
    if (ch === ',') {
      let j = i + 1;
      while (j < noComments.length && /\s/.test(noComments[j])) j += 1;
      if (noComments[j] === '}' || noComments[j] === ']') {
        continue;
      }
    }
    out += ch;
  }
  return out;
}

function readJsoncSafe(realCwd, relPath) {
  const res = readRelText(realCwd, relPath);
  if (!res.exists || res.error) {
    return { exists: res.exists, data: null, error: res.error };
  }
  try {
    return { exists: true, data: JSON.parse(stripJsonComments(res.text)), error: null };
  } catch (err) {
    return { exists: true, data: null, error: err instanceof Error ? err.message : String(err) };
  }
}

function runCheck() {
  const opts = parseArgs(process.argv.slice(2));
  const realCwd = resolveWorkspaceRoot(opts.cwd);

  const configsFound = CONFIG_CANDIDATES.filter((rel) => hasNonEmptyFile(realCwd, rel));
  const combinedConfigText = configsFound.map((rel) => readRelText(realCwd, rel).text).join('\n');
  const detectedPackages = {};
  for (const rel of configsFound) {
    if (!rel.endsWith('.json') && !rel.endsWith('.jsonc')) continue;
    const parsed = readJsoncSafe(realCwd, rel);
    if (parsed.exists && !parsed.error && parsed.data && typeof parsed.data === 'object') {
      const deps = {
        ...(parsed.data.dependencies || {}),
        ...(parsed.data.devDependencies || {}),
        ...(parsed.data.peerDependencies || {}),
      };
      for (const pkgName of EXPECTED_PACKAGES) {
        if (typeof deps[pkgName] === 'string') {
          detectedPackages[pkgName] = deps[pkgName];
        }
      }
    }
  }
  const otelSdkPackagesReady =
    configsFound.length > 0 &&
    (Object.keys(detectedPackages).length > 0 || CONFIG_MARKER_RE.test(combinedConfigText));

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

  const boundedBatchSpanAndMetricReadersFiles = [];
  const sloLatencyHistogramBucketsFiles = [];
  const lowCardinalityRouteTemplatesAndSpanEndFiles = [];
  const antiPatternViolations = [];

  for (const file of targetFiles) {
    const res = readFileBounded(realCwd, file.full);
    if (!res.exists || res.error) continue;
    if (BOUNDED_BATCH_SPAN_AND_METRIC_READERS_RE.test(res.text)) {
      boundedBatchSpanAndMetricReadersFiles.push(file.rel);
    }
    if (SLO_LATENCY_HISTOGRAM_BUCKETS_RE.test(res.text)) {
      sloLatencyHistogramBucketsFiles.push(file.rel);
    }
    if (LOW_CARDINALITY_ROUTE_TEMPLATES_AND_SPAN_END_RE.test(res.text)) {
      lowCardinalityRouteTemplatesAndSpanEndFiles.push(file.rel);
    }
    if (NO_SIMPLE_SPAN_PROCESSOR_OR_HIGH_CARD_LABELS_HYGIENE_ANTI_RE.test(res.text)) {
      antiPatternViolations.push(file.rel);
    }
  }

  const boundedBatchSpanAndMetricReaders = boundedBatchSpanAndMetricReadersFiles.length > 0;
  const sloLatencyHistogramBuckets = sloLatencyHistogramBucketsFiles.length > 0;
  const lowCardinalityRouteTemplatesAndSpanEnd = lowCardinalityRouteTemplatesAndSpanEndFiles.length > 0;
  const noSimpleSpanProcessorOrHighCardLabelsHygiene = antiPatternViolations.length === 0;

  const recommendations = [];
  if (!otelSdkPackagesReady) {
    recommendations.push("Declare @opentelemetry/api, @opentelemetry/sdk-node, and @opentelemetry/sdk-metrics in package.json.");
  }
  if (!targetFilesFound) {
    recommendations.push("Add Monitoring implementation files (*.ts, *.js, *.mjs) under src/telemetry/, src/, app/ (e.g. src/telemetry/otelInstrumentation.ts).");
  } else {
    if (!boundedBatchSpanAndMetricReaders) {
      recommendations.push("OpenTelemetry SDK initializes bounded BatchSpanProcessor and PeriodicExportingMetricReader with explicit service.name/service.version.");
    }
    if (!sloLatencyHistogramBuckets) {
      recommendations.push("Every metric counter and histogram enforces low-cardinality templated route labels (zero user/request IDs in labels).");
    }
    if (!lowCardinalityRouteTemplatesAndSpanEnd) {
      recommendations.push("Alert definitions implement multi-window SLO error-budget burn-rate rules with linked runbooks.");
    }
  }
  if (!noSimpleSpanProcessorOrHighCardLabelsHygiene) {
    recommendations.push(`${"Use bounded BatchSpanProcessor instead of SimpleSpanProcessor and keep requestId/userId out of metric labels."} (violations in: ${antiPatternViolations.join(', ')})`);
  }

  const strictFail =
    !otelSdkPackagesReady ||
    !targetFilesFound ||
    !boundedBatchSpanAndMetricReaders ||
    !sloLatencyHistogramBuckets ||
    !lowCardinalityRouteTemplatesAndSpanEnd ||
    !noSimpleSpanProcessorOrHighCardLabelsHygiene;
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
      detectedPackages,
      searchDirsFound,
      targetFileCount: targetFiles.length,
      sampleTargetFiles: targetFiles.slice(0, 20).map((f) => f.rel),
      gates: {
        otelSdkPackagesReady,
        targetFilesFound,
        boundedBatchSpanAndMetricReaders,
        sloLatencyHistogramBuckets,
        lowCardinalityRouteTemplatesAndSpanEnd,
        noSimpleSpanProcessorOrHighCardLabelsHygiene,
        strictPassed,
      },
      invariantRules: [
        { gate: "boundedBatchSpanAndMetricReaders", label: "NodeSDK with service.name/service.version attributes, BatchSpanProcessor, and PeriodicExportingMetricReader", matchedFiles: boundedBatchSpanAndMetricReadersFiles },
        { gate: "sloLatencyHistogramBuckets", label: "Explicit SLO_LATENCY_BUCKETS_MS boundaries on createHistogram", matchedFiles: sloLatencyHistogramBucketsFiles },
        { gate: "lowCardinalityRouteTemplatesAndSpanEnd", label: "Low-cardinality http.route attributes, SpanStatusCode handling, and span.end() in finally", matchedFiles: lowCardinalityRouteTemplatesAndSpanEndFiles },
      ],
      antiPatternGuard: {
        gate: "noSimpleSpanProcessorOrHighCardLabelsHygiene",
        label: "No blocking SimpleSpanProcessor or high-cardinality user_id/request_id metric labels",
        violations: antiPatternViolations,
      },
      recommendations,
    };
    process.stdout.write(`${JSON.stringify(schemaReport, null, 2)}\n`);
    return;
  }

  const report = {
    skill: SKILL_SLUG,
    otelSdkPackagesReady,
    targetFilesFound,
    boundedBatchSpanAndMetricReaders,
    sloLatencyHistogramBuckets,
    lowCardinalityRouteTemplatesAndSpanEnd,
    noSimpleSpanProcessorOrHighCardLabelsHygiene,
    strictPassed,
    configsFound,
    targetFileCount: targetFiles.length,
    recommendations,
  };

  if (opts.json) {
    process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  } else {
    emitHuman(
      `[${SKILL_SLUG}] otelSdkPackagesReady=${otelSdkPackagesReady} targetFilesFound=${targetFilesFound} boundedBatchSpanAndMetricReaders=${boundedBatchSpanAndMetricReaders} sloLatencyHistogramBuckets=${sloLatencyHistogramBuckets} lowCardinalityRouteTemplatesAndSpanEnd=${lowCardinalityRouteTemplatesAndSpanEnd} noSimpleSpanProcessorOrHighCardLabelsHygiene=${noSimpleSpanProcessorOrHighCardLabelsHygiene} strictPassed=${strictPassed}`,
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
