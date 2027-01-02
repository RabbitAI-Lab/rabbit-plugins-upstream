#!/usr/bin/env node
// check-llm.mjs — Bespoke workspace & architecture diagnostic inspector for `llm` (LLM)
// Stack: Python / LLM Evaluation Harness, Schema Grading & CI Quality Gates
// Repository Baseline Suite: shieldpikemanclamp/vllm-langgraph-agent-mesh (edition d8e46f385803)
import fs from 'node:fs';
import path from 'node:path';
import minimist from 'minimist';

const SKILL_SLUG = "llm";
const SKILL_TITLE = "LLM";
const STACK_LABEL = "Python / LLM Evaluation Harness, Schema Grading & CI Quality Gates";
const SCRIPT_NAME = "check-llm.mjs";
const REPO_BASELINE_SUITE = "shieldpikemanclamp/vllm-langgraph-agent-mesh#llm@d8e46f385803";
const REFERENCE_TARGET_FILE = "src/llm/eval_harness.py";
const MAX_READ_BYTES = 256 * 1024;
const SKIP_DIRS = new Set(['node_modules', '.git', 'target', '.venv', 'venv', 'dist', 'build', '.next']);

const CONFIG_CANDIDATES = ["pyproject.toml", "requirements.txt"];
const SEARCH_DIRS = ["src/llm", "src", "tests"];
const TARGET_EXTENSIONS = [".py"];

const CONFIG_MARKER_RE = /requires-python|llm|eval/m;
const EVAL_CASE_AND_RELEASE_GATE_THRESHOLDS_RE = /\bclass\s+EvalCase\b[\s\S]*?\bclass\s+GateThresholds\b[\s\S]*?\bmin_grounding_rate\b/;
const PREFLIGHT_CONTEXT_BUDGET_AND_JSON_GRADER_RE = /\bestimate_token_budget\b[\s\S]*?\bpreflight_context_budget_exceeded\b[\s\S]*?\bcitations_grounded\b/;
const LATENCY_PERCENTILES_AND_SUITE_GATE_RE = /\bpercentile\s*\(\s*latencies\s*,\s*95\.0\s*\)[\s\S]*?\bfailed_cases\b/;
const NO_ZERO_THRESHOLD_PASS_ALL_EVAL_HYGIENE_ANTI_RE = /\bmin_(?:schema|grounding)_rate\s*:\s*float\s*=\s*0\.0\b/;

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
  const llmEvalPyprojectReady = configsFound.length > 0 && CONFIG_MARKER_RE.test(combinedConfigText);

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

  const evalCaseAndReleaseGateThresholdsFiles = [];
  const preflightContextBudgetAndJsonGraderFiles = [];
  const latencyPercentilesAndSuiteGateFiles = [];
  const antiPatternViolations = [];

  for (const file of targetFiles) {
    const res = readFileBounded(realCwd, file.full);
    if (!res.exists || res.error) continue;
    if (EVAL_CASE_AND_RELEASE_GATE_THRESHOLDS_RE.test(res.text)) {
      evalCaseAndReleaseGateThresholdsFiles.push(file.rel);
    }
    if (PREFLIGHT_CONTEXT_BUDGET_AND_JSON_GRADER_RE.test(res.text)) {
      preflightContextBudgetAndJsonGraderFiles.push(file.rel);
    }
    if (LATENCY_PERCENTILES_AND_SUITE_GATE_RE.test(res.text)) {
      latencyPercentilesAndSuiteGateFiles.push(file.rel);
    }
    if (NO_ZERO_THRESHOLD_PASS_ALL_EVAL_HYGIENE_ANTI_RE.test(res.text)) {
      antiPatternViolations.push(file.rel);
    }
  }

  const evalCaseAndReleaseGateThresholds = evalCaseAndReleaseGateThresholdsFiles.length > 0;
  const preflightContextBudgetAndJsonGrader = preflightContextBudgetAndJsonGraderFiles.length > 0;
  const latencyPercentilesAndSuiteGate = latencyPercentilesAndSuiteGateFiles.length > 0;
  const noZeroThresholdPassAllEvalHygiene = antiPatternViolations.length === 0;

  const recommendations = [];
  if (!llmEvalPyprojectReady) {
    recommendations.push("Create pyproject.toml with requires-python >= 3.12 for the LLM evaluation harness.");
  }
  if (!targetFilesFound) {
    recommendations.push("Add LLM implementation files (*.py) under src/llm/, src/, tests/ (e.g. src/llm/eval_harness.py).");
  } else {
    if (!evalCaseAndReleaseGateThresholds) {
      recommendations.push("Golden evaluation suites cover nominal queries, malformed/adversarial inputs, and abstention boundaries with pinned model snapshots.");
    }
    if (!preflightContextBudgetAndJsonGrader) {
      recommendations.push("Every grader checks structured JSON schema validity and citation grounding programmatically rather than relying solely on subjective scoring.");
    }
    if (!latencyPercentilesAndSuiteGate) {
      recommendations.push("CI release thresholds (min_schema_rate, min_label_accuracy, min_grounding_rate, max_p95_latency_ms) are explicitly declared and fail closed.");
    }
  }
  if (!noZeroThresholdPassAllEvalHygiene) {
    recommendations.push(`${"Keep min_schema_rate and min_grounding_rate strictly >= 0.90 so broken model outputs fail CI."} (violations in: ${antiPatternViolations.join(', ')})`);
  }

  const strictFail =
    !llmEvalPyprojectReady ||
    !targetFilesFound ||
    !evalCaseAndReleaseGateThresholds ||
    !preflightContextBudgetAndJsonGrader ||
    !latencyPercentilesAndSuiteGate ||
    !noZeroThresholdPassAllEvalHygiene;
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
        llmEvalPyprojectReady,
        targetFilesFound,
        evalCaseAndReleaseGateThresholds,
        preflightContextBudgetAndJsonGrader,
        latencyPercentilesAndSuiteGate,
        noZeroThresholdPassAllEvalHygiene,
        strictPassed,
      },
      invariantRules: [
        { gate: "evalCaseAndReleaseGateThresholds", label: "EvalCase with allowed_source_ids and GateThresholds (min_schema_rate, min_label_accuracy, min_grounding_rate, max_p95_latency_ms)", matchedFiles: evalCaseAndReleaseGateThresholdsFiles },
        { gate: "preflightContextBudgetAndJsonGrader", label: "Preflight estimate_token_budget guard and deterministic json.loads schema + citation grounding checks", matchedFiles: preflightContextBudgetAndJsonGraderFiles },
        { gate: "latencyPercentilesAndSuiteGate", label: "p50/p95/p99 latency percentile calculation and fail-closed passed boolean evaluation", matchedFiles: latencyPercentilesAndSuiteGateFiles },
      ],
      antiPatternGuard: {
        gate: "noZeroThresholdPassAllEvalHygiene",
        label: "No zeroed min_schema_rate = 0.0 or min_grounding_rate = 0.0 evaluation thresholds",
        violations: antiPatternViolations,
      },
      recommendations,
    };
    process.stdout.write(`${JSON.stringify(schemaReport, null, 2)}\n`);
    return;
  }

  const report = {
    skill: SKILL_SLUG,
    llmEvalPyprojectReady,
    targetFilesFound,
    evalCaseAndReleaseGateThresholds,
    preflightContextBudgetAndJsonGrader,
    latencyPercentilesAndSuiteGate,
    noZeroThresholdPassAllEvalHygiene,
    strictPassed,
    configsFound,
    targetFileCount: targetFiles.length,
    recommendations,
  };

  if (opts.json) {
    process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  } else {
    emitHuman(
      `[${SKILL_SLUG}] llmEvalPyprojectReady=${llmEvalPyprojectReady} targetFilesFound=${targetFilesFound} evalCaseAndReleaseGateThresholds=${evalCaseAndReleaseGateThresholds} preflightContextBudgetAndJsonGrader=${preflightContextBudgetAndJsonGrader} latencyPercentilesAndSuiteGate=${latencyPercentilesAndSuiteGate} noZeroThresholdPassAllEvalHygiene=${noZeroThresholdPassAllEvalHygiene} strictPassed=${strictPassed}`,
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
