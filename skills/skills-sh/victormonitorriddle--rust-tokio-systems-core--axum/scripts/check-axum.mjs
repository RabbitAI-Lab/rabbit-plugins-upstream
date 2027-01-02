#!/usr/bin/env node
// check-axum.mjs — Bespoke workspace & architecture diagnostic inspector for `axum` (Axum)
// Stack: Rust / Axum 0.8 Router, Typed State, Tower Timeout/Limit Layers & IntoResponse Errors
// Repository Baseline Suite: victormonitorriddle/rust-tokio-systems-core (edition efbeef24448b)
import fs from 'node:fs';
import path from 'node:path';
import minimist from 'minimist';

const SKILL_SLUG = "axum";
const SKILL_TITLE = "Axum";
const STACK_LABEL = "Rust / Axum 0.8 Router, Typed State, Tower Timeout/Limit Layers & IntoResponse Errors";
const SCRIPT_NAME = "check-axum.mjs";
const REPO_BASELINE_SUITE = "victormonitorriddle/rust-tokio-systems-core#axum@efbeef24448b";
const REFERENCE_TARGET_FILE = "src/http/axum_router.rs";
const MAX_READ_BYTES = 256 * 1024;
const SKIP_DIRS = new Set(['node_modules', '.git', 'target', '.venv', 'venv', 'dist', 'build', '.next']);

const CONFIG_CANDIDATES = ["Cargo.toml", "Cargo.lock", "rust-toolchain.toml"];
const SEARCH_DIRS = ["src/http", "src", "crates"];
const TARGET_EXTENSIONS = [".rs"];

const CONFIG_MARKER_RE = /\baxum\b[\s\S]*?\btower\b|\baxum\b/m;
const INTO_RESPONSE_ERROR_AND_EXTRACTOR_ORDERING_RE = /\bimpl\s+IntoResponse\s+for\s+ApiError\b[\s\S]*?\bState\s*\(\s*state\s*\)\s*:\s*State<Arc<AppState>>\s*,\s*\n\s*Json\s*\(\s*req\s*\)\s*:\s*Json<CreateJobRequest>/;
const SERVICE_BUILDER_TIMEOUT_AND_BODY_LIMIT_LAYERS_RE = /\bServiceBuilder::new\s*\(\s*\)\s*\.\s*layer\s*\(\s*TimeoutLayer::new\b[\s\S]*?\bRequestBodyLimitLayer::new\b[\s\S]*?\"\/v1\/items\/\{id\}\"/;
const HEALTHZ_BYPASS_AND_GRACEFUL_SHUTDOWN_RE = /\.route\s*\(\s*\"\/healthz\"\s*,\s*get\s*\(\s*healthz\s*\)\s*\)\.merge\s*\(\s*api\s*\)[\s\S]*?\baxum::serve\s*\(\s*listener\s*,\s*router\s*\)\.with_graceful_shutdown\b/;
const NO_LEGACY_COLON_PATH_PARAM_IN_AXUM08_HYGIENE_ANTI_RE = /\.route\s*\(\s*\"\/[^\"]*:[a-zA-Z_][a-zA-Z0-9_]*\"/;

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
  const axumTowerCargoReady = configsFound.length > 0 && CONFIG_MARKER_RE.test(combinedConfigText);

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

  const intoResponseErrorAndExtractorOrderingFiles = [];
  const serviceBuilderTimeoutAndBodyLimitLayersFiles = [];
  const healthzBypassAndGracefulShutdownFiles = [];
  const antiPatternViolations = [];

  for (const file of targetFiles) {
    const res = readFileBounded(realCwd, file.full);
    if (!res.exists || res.error) continue;
    if (INTO_RESPONSE_ERROR_AND_EXTRACTOR_ORDERING_RE.test(res.text)) {
      intoResponseErrorAndExtractorOrderingFiles.push(file.rel);
    }
    if (SERVICE_BUILDER_TIMEOUT_AND_BODY_LIMIT_LAYERS_RE.test(res.text)) {
      serviceBuilderTimeoutAndBodyLimitLayersFiles.push(file.rel);
    }
    if (HEALTHZ_BYPASS_AND_GRACEFUL_SHUTDOWN_RE.test(res.text)) {
      healthzBypassAndGracefulShutdownFiles.push(file.rel);
    }
    if (NO_LEGACY_COLON_PATH_PARAM_IN_AXUM08_HYGIENE_ANTI_RE.test(res.text)) {
      antiPatternViolations.push(file.rel);
    }
  }

  const intoResponseErrorAndExtractorOrdering = intoResponseErrorAndExtractorOrderingFiles.length > 0;
  const serviceBuilderTimeoutAndBodyLimitLayers = serviceBuilderTimeoutAndBodyLimitLayersFiles.length > 0;
  const healthzBypassAndGracefulShutdown = healthzBypassAndGracefulShutdownFiles.length > 0;
  const noLegacyColonPathParamInAxum08Hygiene = antiPatternViolations.length === 0;

  const recommendations = [];
  if (!axumTowerCargoReady) {
    recommendations.push("Declare axum 0.8, tower, and tower-http in Cargo.toml.");
  }
  if (!targetFilesFound) {
    recommendations.push("Add Axum implementation files (*.rs) under src/http/, src/, crates/ (e.g. src/http/axum_router.rs).");
  } else {
    if (!intoResponseErrorAndExtractorOrdering) {
      recommendations.push("Handlers place body-consuming extractors (Json<T>, Bytes) last and access dependencies through State<Arc<AppState>>.");
    }
    if (!serviceBuilderTimeoutAndBodyLimitLayers) {
      recommendations.push("API routes stack TimeoutLayer and RequestBodyLimitLayer via tower::ServiceBuilder with explicit byte and duration caps.");
    }
    if (!healthzBypassAndGracefulShutdown) {
      recommendations.push("Domain errors map cleanly through a centralized IntoResponse enum emitting safe JSON error codes without raw internal traces.");
    }
  }
  if (!noLegacyColonPathParamInAxum08Hygiene) {
    recommendations.push(`${"Use Axum 0.8 '{id}' brace path parameter syntax instead of legacy ':id' colon syntax."} (violations in: ${antiPatternViolations.join(', ')})`);
  }

  const strictFail =
    !axumTowerCargoReady ||
    !targetFilesFound ||
    !intoResponseErrorAndExtractorOrdering ||
    !serviceBuilderTimeoutAndBodyLimitLayers ||
    !healthzBypassAndGracefulShutdown ||
    !noLegacyColonPathParamInAxum08Hygiene;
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
        axumTowerCargoReady,
        targetFilesFound,
        intoResponseErrorAndExtractorOrdering,
        serviceBuilderTimeoutAndBodyLimitLayers,
        healthzBypassAndGracefulShutdown,
        noLegacyColonPathParamInAxum08Hygiene,
        strictPassed,
      },
      invariantRules: [
        { gate: "intoResponseErrorAndExtractorOrdering", label: "Centralized IntoResponse implementation on ApiError and State<Arc<AppState>> ordered before Json<CreateJobRequest>", matchedFiles: intoResponseErrorAndExtractorOrderingFiles },
        { gate: "serviceBuilderTimeoutAndBodyLimitLayers", label: "ServiceBuilder stacking TimeoutLayer::new and RequestBodyLimitLayer::new with Axum 0.8 /v1/items/{id} syntax", matchedFiles: serviceBuilderTimeoutAndBodyLimitLayersFiles },
        { gate: "healthzBypassAndGracefulShutdown", label: "/healthz merged outside heavy API middleware and axum::serve(...).with_graceful_shutdown(...)", matchedFiles: healthzBypassAndGracefulShutdownFiles },
      ],
      antiPatternGuard: {
        gate: "noLegacyColonPathParamInAxum08Hygiene",
        label: "No legacy Axum 0.7 /:id colon route syntax in Axum 0.8 routers",
        violations: antiPatternViolations,
      },
      recommendations,
    };
    process.stdout.write(`${JSON.stringify(schemaReport, null, 2)}\n`);
    return;
  }

  const report = {
    skill: SKILL_SLUG,
    axumTowerCargoReady,
    targetFilesFound,
    intoResponseErrorAndExtractorOrdering,
    serviceBuilderTimeoutAndBodyLimitLayers,
    healthzBypassAndGracefulShutdown,
    noLegacyColonPathParamInAxum08Hygiene,
    strictPassed,
    configsFound,
    targetFileCount: targetFiles.length,
    recommendations,
  };

  if (opts.json) {
    process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  } else {
    emitHuman(
      `[${SKILL_SLUG}] axumTowerCargoReady=${axumTowerCargoReady} targetFilesFound=${targetFilesFound} intoResponseErrorAndExtractorOrdering=${intoResponseErrorAndExtractorOrdering} serviceBuilderTimeoutAndBodyLimitLayers=${serviceBuilderTimeoutAndBodyLimitLayers} healthzBypassAndGracefulShutdown=${healthzBypassAndGracefulShutdown} noLegacyColonPathParamInAxum08Hygiene=${noLegacyColonPathParamInAxum08Hygiene} strictPassed=${strictPassed}`,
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
