#!/usr/bin/env node
// check-langchain.mjs — Bespoke workspace & architecture diagnostic inspector for `langchain` (LangChain)
// Stack: Python / LangChain Core (langchain_core LCEL, Pydantic & Callbacks)
// Repository Baseline Suite: MuseumGeninSubway/threejs-gsap-animation-skills (edition d848b7697225)
import fs from 'node:fs';
import path from 'node:path';
import minimist from 'minimist';

const SKILL_SLUG = "langchain";
const SKILL_TITLE = "LangChain";
const STACK_LABEL = "Python / LangChain Core (langchain_core LCEL, Pydantic & Callbacks)";
const SCRIPT_NAME = "check-langchain.mjs";
const REPO_BASELINE_SUITE = "MuseumGeninSubway/threejs-gsap-animation-skills#langchain@d848b7697225";
const REFERENCE_TARGET_FILE = "src/chains/lcel_extractor.py";
const MAX_READ_BYTES = 256 * 1024;
const SKIP_DIRS = new Set(['node_modules', '.git', 'target', '.venv', 'venv', 'dist', 'build', '.next']);

const CONFIG_CANDIDATES = ["pyproject.toml", "requirements.txt", "uv.lock"];
const SEARCH_DIRS = ["src/chains", "src", "app"];
const TARGET_EXTENSIONS = [".py"];

const CONFIG_MARKER_RE = /\blangchain[-_]core\b[\s\S]*?\bpydantic\b|\bpydantic\b[\s\S]*?\blangchain[-_]core\b/m;
const LCEL_PIPE_WITH_STRUCTURED_OUTPUT_INCLUDE_RAW_RE = /\.with_structured_output\s*\([\s\S]*?\binclude_raw\s*=\s*True\b[\s\S]*?\.with_retry\s*\([\s\S]*?\.with_fallbacks\s*\(/;
const PARSING_ERROR_UNWRAP_AND_INPUT_VALIDATION_RE = /result\.get\s*\(\s*['\"]parsing_error['\"]\s*\)[\s\S]*?\bRunnableLambda\s*\(\s*_validate_commit_input\s*\)/;
const BOUNDED_BATCH_CONCURRENCY_AND_CALLBACK_METRICS_RE = /\bclass\s+ChainMetricsCallback\s*\(\s*BaseCallbackHandler\s*\)[\s\S]*?\"max_concurrency\"\s*:\s*max_concurrency[\s\S]*?\bchain\.batch\b/;
const NO_LEGACY_LLM_CHAIN_IMPORT_HYGIENE_ANTI_RE = /\bfrom\s+langchain\.chains\s+import\s+LLMChain\b|\binitialize_agent\b/;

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
  const langchainCorePyprojectReady = configsFound.length > 0 && CONFIG_MARKER_RE.test(combinedConfigText);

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

  const lcelPipeWithStructuredOutputIncludeRawFiles = [];
  const parsingErrorUnwrapAndInputValidationFiles = [];
  const boundedBatchConcurrencyAndCallbackMetricsFiles = [];
  const antiPatternViolations = [];

  for (const file of targetFiles) {
    const res = readFileBounded(realCwd, file.full);
    if (!res.exists || res.error) continue;
    if (LCEL_PIPE_WITH_STRUCTURED_OUTPUT_INCLUDE_RAW_RE.test(res.text)) {
      lcelPipeWithStructuredOutputIncludeRawFiles.push(file.rel);
    }
    if (PARSING_ERROR_UNWRAP_AND_INPUT_VALIDATION_RE.test(res.text)) {
      parsingErrorUnwrapAndInputValidationFiles.push(file.rel);
    }
    if (BOUNDED_BATCH_CONCURRENCY_AND_CALLBACK_METRICS_RE.test(res.text)) {
      boundedBatchConcurrencyAndCallbackMetricsFiles.push(file.rel);
    }
    if (NO_LEGACY_LLM_CHAIN_IMPORT_HYGIENE_ANTI_RE.test(res.text)) {
      antiPatternViolations.push(file.rel);
    }
  }

  const lcelPipeWithStructuredOutputIncludeRaw = lcelPipeWithStructuredOutputIncludeRawFiles.length > 0;
  const parsingErrorUnwrapAndInputValidation = parsingErrorUnwrapAndInputValidationFiles.length > 0;
  const boundedBatchConcurrencyAndCallbackMetrics = boundedBatchConcurrencyAndCallbackMetricsFiles.length > 0;
  const noLegacyLlmChainImportHygiene = antiPatternViolations.length === 0;

  const recommendations = [];
  if (!langchainCorePyprojectReady) {
    recommendations.push("Declare langchain-core and pydantic in pyproject.toml with requires-python >= 3.12.");
  }
  if (!targetFilesFound) {
    recommendations.push("Add LangChain implementation files (*.py) under src/chains/, src/, app/ (e.g. src/chains/lcel_extractor.py).");
  } else {
    if (!lcelPipeWithStructuredOutputIncludeRaw) {
      recommendations.push("Chains import strictly from langchain_core and typed provider packages with zero legacy LLMChain usage.");
    }
    if (!parsingErrorUnwrapAndInputValidation) {
      recommendations.push("Every structured model stage sets include_raw=True, inspects parsing_error, and validates inputs via RunnableLambda pre-guards.");
    }
    if (!boundedBatchConcurrencyAndCallbackMetrics) {
      recommendations.push("Batch calls pass explicit RunnableConfig(max_concurrency=...) limits and lightweight BaseCallbackHandler metrics collectors.");
    }
  }
  if (!noLegacyLlmChainImportHygiene) {
    recommendations.push(`${"Use pure langchain_core LCEL runnables instead of deprecated LLMChain or initialize_agent."} (violations in: ${antiPatternViolations.join(', ')})`);
  }

  const strictFail =
    !langchainCorePyprojectReady ||
    !targetFilesFound ||
    !lcelPipeWithStructuredOutputIncludeRaw ||
    !parsingErrorUnwrapAndInputValidation ||
    !boundedBatchConcurrencyAndCallbackMetrics ||
    !noLegacyLlmChainImportHygiene;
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
        langchainCorePyprojectReady,
        targetFilesFound,
        lcelPipeWithStructuredOutputIncludeRaw,
        parsingErrorUnwrapAndInputValidation,
        boundedBatchConcurrencyAndCallbackMetrics,
        noLegacyLlmChainImportHygiene,
        strictPassed,
      },
      invariantRules: [
        { gate: "lcelPipeWithStructuredOutputIncludeRaw", label: "LCEL Runnable pipe using .with_structured_output(..., include_raw=True), .with_retry, and .with_fallbacks", matchedFiles: lcelPipeWithStructuredOutputIncludeRawFiles },
        { gate: "parsingErrorUnwrapAndInputValidation", label: "Explicit inspection of result.get('parsing_error') and RunnableLambda input boundary validation", matchedFiles: parsingErrorUnwrapAndInputValidationFiles },
        { gate: "boundedBatchConcurrencyAndCallbackMetrics", label: "Bounded chain.batch(..., config={'max_concurrency': ...}) with BaseCallbackHandler latency/error tracking", matchedFiles: boundedBatchConcurrencyAndCallbackMetricsFiles },
      ],
      antiPatternGuard: {
        gate: "noLegacyLlmChainImportHygiene",
        label: "No deprecated legacy LLMChain or initialize_agent imports",
        violations: antiPatternViolations,
      },
      recommendations,
    };
    process.stdout.write(`${JSON.stringify(schemaReport, null, 2)}\n`);
    return;
  }

  const report = {
    skill: SKILL_SLUG,
    langchainCorePyprojectReady,
    targetFilesFound,
    lcelPipeWithStructuredOutputIncludeRaw,
    parsingErrorUnwrapAndInputValidation,
    boundedBatchConcurrencyAndCallbackMetrics,
    noLegacyLlmChainImportHygiene,
    strictPassed,
    configsFound,
    targetFileCount: targetFiles.length,
    recommendations,
  };

  if (opts.json) {
    process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  } else {
    emitHuman(
      `[${SKILL_SLUG}] langchainCorePyprojectReady=${langchainCorePyprojectReady} targetFilesFound=${targetFilesFound} lcelPipeWithStructuredOutputIncludeRaw=${lcelPipeWithStructuredOutputIncludeRaw} parsingErrorUnwrapAndInputValidation=${parsingErrorUnwrapAndInputValidation} boundedBatchConcurrencyAndCallbackMetrics=${boundedBatchConcurrencyAndCallbackMetrics} noLegacyLlmChainImportHygiene=${noLegacyLlmChainImportHygiene} strictPassed=${strictPassed}`,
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
