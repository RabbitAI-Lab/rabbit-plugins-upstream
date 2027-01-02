#!/usr/bin/env node
// check-langchain-kit.mjs — Bespoke workspace & architecture diagnostic inspector for `langchain-kit` (LangChain Kit)
// Stack: Python / LangChain LCEL Runnables, Strict Structured Outputs & Model Fallbacks
// Repository Baseline Suite: MuseumGeninSubway/python-rag-vector-search (edition 707e1ef45ee6)
import fs from 'node:fs';
import path from 'node:path';
import minimist from 'minimist';

const SKILL_SLUG = "langchain-kit";
const SKILL_TITLE = "LangChain Kit";
const STACK_LABEL = "Python / LangChain LCEL Runnables, Strict Structured Outputs & Model Fallbacks";
const SCRIPT_NAME = "check-langchain-kit.mjs";
const REPO_BASELINE_SUITE = "MuseumGeninSubway/python-rag-vector-search#langchain-kit@707e1ef45ee6";
const REFERENCE_TARGET_FILE = "src/chains/structured_rag_chain.py";
const MAX_READ_BYTES = 256 * 1024;
const SKIP_DIRS = new Set(['node_modules', '.git', 'target', '.venv', 'venv', 'dist', 'build', '.next']);

const CONFIG_CANDIDATES = ["pyproject.toml", "requirements.txt", "uv.lock"];
const SEARCH_DIRS = ["src/chains", "src", "app"];
const TARGET_EXTENSIONS = [".py"];

const CONFIG_MARKER_RE = /\blangchain[-_]core\b[\s\S]*?\bpydantic\b|\bpydantic\b[\s\S]*?\blangchain[-_]core\b/m;
const FROZEN_EXTRA_FORBID_GROUNDED_ANSWER_MODEL_RE = /\bclass\s+GroundedAnswer\s*\(\s*BaseModel\s*\)[\s\S]*?\bConfigDict\s*\(\s*extra\s*=\s*\"forbid\"\s*,\s*frozen\s*=\s*True\s*\)[\s\S]*?\binsufficient_context\s*:\s*bool\b/;
const BUDGETED_SOURCE_XML_CONTEXT_FORMATTER_RE = /\bMAX_CONTEXT_CHARS\s*=\s*8_000\b[\s\S]*?\bMAX_DOCS\s*=\s*6\b[\s\S]*?<source\s+id=/;
const JSON_SCHEMA_STRICT_RETRY_AND_FALLBACKS_RE = /\.with_structured_output\s*\(\s*\n\s*GroundedAnswer\s*,\s*method\s*=\s*\"json_schema\"\s*,\s*strict\s*=\s*True\b[\s\S]*?\.with_retry\b[\s\S]*?\.with_fallbacks\s*\(\s*\[\s*fallback_structured\s*\]\s*\)/;
const NO_UNBOUNDED_DOCUMENT_CONCAT_IN_RAG_CHAIN_HYGIENE_ANTI_RE = /\"\\n\"\.join\s*\(\s*d\.page_content\s+for\s+d\s+in\s+docs\s*\)/;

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
  const langchainKitPyprojectReady = configsFound.length > 0 && CONFIG_MARKER_RE.test(combinedConfigText);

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

  const frozenExtraForbidGroundedAnswerModelFiles = [];
  const budgetedSourceXmlContextFormatterFiles = [];
  const jsonSchemaStrictRetryAndFallbacksFiles = [];
  const antiPatternViolations = [];

  for (const file of targetFiles) {
    const res = readFileBounded(realCwd, file.full);
    if (!res.exists || res.error) continue;
    if (FROZEN_EXTRA_FORBID_GROUNDED_ANSWER_MODEL_RE.test(res.text)) {
      frozenExtraForbidGroundedAnswerModelFiles.push(file.rel);
    }
    if (BUDGETED_SOURCE_XML_CONTEXT_FORMATTER_RE.test(res.text)) {
      budgetedSourceXmlContextFormatterFiles.push(file.rel);
    }
    if (JSON_SCHEMA_STRICT_RETRY_AND_FALLBACKS_RE.test(res.text)) {
      jsonSchemaStrictRetryAndFallbacksFiles.push(file.rel);
    }
    if (NO_UNBOUNDED_DOCUMENT_CONCAT_IN_RAG_CHAIN_HYGIENE_ANTI_RE.test(res.text)) {
      antiPatternViolations.push(file.rel);
    }
  }

  const frozenExtraForbidGroundedAnswerModel = frozenExtraForbidGroundedAnswerModelFiles.length > 0;
  const budgetedSourceXmlContextFormatter = budgetedSourceXmlContextFormatterFiles.length > 0;
  const jsonSchemaStrictRetryAndFallbacks = jsonSchemaStrictRetryAndFallbacksFiles.length > 0;
  const noUnboundedDocumentConcatInRagChainHygiene = antiPatternViolations.length === 0;

  const recommendations = [];
  if (!langchainKitPyprojectReady) {
    recommendations.push("Declare langchain-core and pydantic in pyproject.toml with requires-python >= 3.12.");
  }
  if (!targetFilesFound) {
    recommendations.push("Add LangChain Kit implementation files (*.py) under src/chains/, src/, app/ (e.g. src/chains/structured_rag_chain.py).");
  } else {
    if (!frozenExtraForbidGroundedAnswerModel) {
      recommendations.push("Chain stages compose via LCEL (RunnableLambda | ChatPromptTemplate) with .with_structured_output(..., strict=True).");
    }
    if (!budgetedSourceXmlContextFormatter) {
      recommendations.push("Retrieved context formatting enforces deterministic MAX_DOCS and MAX_CONTEXT_CHARS budgets with explicit <source id=...> delimiters.");
    }
    if (!jsonSchemaStrictRetryAndFallbacks) {
      recommendations.push("Primary model configures exponential jitter retries and delegates outages to .with_fallbacks([...]) with pinned timeout ceilings.");
    }
  }
  if (!noUnboundedDocumentConcatInRagChainHygiene) {
    recommendations.push(`${"Always cap retrieved documents to MAX_DOCS and MAX_CONTEXT_CHARS inside format_budgeted_context."} (violations in: ${antiPatternViolations.join(', ')})`);
  }

  const strictFail =
    !langchainKitPyprojectReady ||
    !targetFilesFound ||
    !frozenExtraForbidGroundedAnswerModel ||
    !budgetedSourceXmlContextFormatter ||
    !jsonSchemaStrictRetryAndFallbacks ||
    !noUnboundedDocumentConcatInRagChainHygiene;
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
        langchainKitPyprojectReady,
        targetFilesFound,
        frozenExtraForbidGroundedAnswerModel,
        budgetedSourceXmlContextFormatter,
        jsonSchemaStrictRetryAndFallbacks,
        noUnboundedDocumentConcatInRagChainHygiene,
        strictPassed,
      },
      invariantRules: [
        { gate: "frozenExtraForbidGroundedAnswerModel", label: "GroundedAnswer Pydantic v2 model with ConfigDict(extra='forbid', frozen=True), bounded citations, and insufficient_context flag", matchedFiles: frozenExtraForbidGroundedAnswerModelFiles },
        { gate: "budgetedSourceXmlContextFormatter", label: "format_budgeted_context enforcing MAX_DOCS and MAX_CONTEXT_CHARS budgets with <source id=\"...\"> XML delimiters", matchedFiles: budgetedSourceXmlContextFormatterFiles },
        { gate: "jsonSchemaStrictRetryAndFallbacks", label: "with_structured_output(GroundedAnswer, method='json_schema', strict=True).with_retry(...).with_fallbacks([fallback_structured])", matchedFiles: jsonSchemaStrictRetryAndFallbacksFiles },
      ],
      antiPatternGuard: {
        gate: "noUnboundedDocumentConcatInRagChainHygiene",
        label: "No unbounded '\\n'.join(d.page_content for d in docs) without character and document count caps",
        violations: antiPatternViolations,
      },
      recommendations,
    };
    process.stdout.write(`${JSON.stringify(schemaReport, null, 2)}\n`);
    return;
  }

  const report = {
    skill: SKILL_SLUG,
    langchainKitPyprojectReady,
    targetFilesFound,
    frozenExtraForbidGroundedAnswerModel,
    budgetedSourceXmlContextFormatter,
    jsonSchemaStrictRetryAndFallbacks,
    noUnboundedDocumentConcatInRagChainHygiene,
    strictPassed,
    configsFound,
    targetFileCount: targetFiles.length,
    recommendations,
  };

  if (opts.json) {
    process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  } else {
    emitHuman(
      `[${SKILL_SLUG}] langchainKitPyprojectReady=${langchainKitPyprojectReady} targetFilesFound=${targetFilesFound} frozenExtraForbidGroundedAnswerModel=${frozenExtraForbidGroundedAnswerModel} budgetedSourceXmlContextFormatter=${budgetedSourceXmlContextFormatter} jsonSchemaStrictRetryAndFallbacks=${jsonSchemaStrictRetryAndFallbacks} noUnboundedDocumentConcatInRagChainHygiene=${noUnboundedDocumentConcatInRagChainHygiene} strictPassed=${strictPassed}`,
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
