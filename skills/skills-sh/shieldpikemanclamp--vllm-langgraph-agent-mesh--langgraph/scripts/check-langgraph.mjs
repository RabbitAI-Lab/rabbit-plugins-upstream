#!/usr/bin/env node
// check-langgraph.mjs — Bespoke workspace & architecture diagnostic inspector for `langgraph` (LangGraph)
// Stack: Python / LangGraph (StateGraph, Checkpointing & interrupt Human Gates)
// Repository Baseline Suite: shieldpikemanclamp/vllm-langgraph-agent-mesh (edition 422c516c6f51)
import fs from 'node:fs';
import path from 'node:path';
import minimist from 'minimist';

const SKILL_SLUG = "langgraph";
const SKILL_TITLE = "LangGraph";
const STACK_LABEL = "Python / LangGraph (StateGraph, Checkpointing & interrupt Human Gates)";
const SCRIPT_NAME = "check-langgraph.mjs";
const REPO_BASELINE_SUITE = "shieldpikemanclamp/vllm-langgraph-agent-mesh#langgraph@422c516c6f51";
const REFERENCE_TARGET_FILE = "src/agents/langgraph_workflow.py";
const MAX_READ_BYTES = 256 * 1024;
const SKIP_DIRS = new Set(['node_modules', '.git', 'target', '.venv', 'venv', 'dist', 'build', '.next']);

const CONFIG_CANDIDATES = ["pyproject.toml", "requirements.txt", "uv.lock"];
const SEARCH_DIRS = ["src/agents", "src", "app"];
const TARGET_EXTENSIONS = [".py"];

const CONFIG_MARKER_RE = /\blanggraph\b/m;
const TYPED_DICT_STATE_WITH_OPERATOR_ADD_REDUCER_RE = /\bclass\s+DeploymentPlanState\s*\(\s*TypedDict\s*\)[\s\S]*?\bAnnotated\[list\[str\]\s*,\s*operator\.add\]/;
const BOUNDED_ITERATION_ROUTER_AND_RECURSION_LIMIT_RE = /state\[['\"]iteration['\"]\]\s*>=\s*state\[['\"]max_iterations['\"]\][\s\S]*?\"recursion_limit\"\s*:\s*12/;
const HUMAN_INTERRUPT_GATE_AND_CHECKPOINTER_RE = /\binterrupt\s*\([\s\S]*?\bbuilder\.compile\s*\(\s*checkpointer\s*=[\s\S]*?\bCommand\s*\(\s*resume\s*=/;
const NO_IN_PLACE_STATE_MUTATION_IN_NODES_HYGIENE_ANTI_RE = /state\[['\"]audit_log['\"]\]\.append\s*\(/;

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
  const langgraphPyprojectReady = configsFound.length > 0 && CONFIG_MARKER_RE.test(combinedConfigText);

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

  const typedDictStateWithOperatorAddReducerFiles = [];
  const boundedIterationRouterAndRecursionLimitFiles = [];
  const humanInterruptGateAndCheckpointerFiles = [];
  const antiPatternViolations = [];

  for (const file of targetFiles) {
    const res = readFileBounded(realCwd, file.full);
    if (!res.exists || res.error) continue;
    if (TYPED_DICT_STATE_WITH_OPERATOR_ADD_REDUCER_RE.test(res.text)) {
      typedDictStateWithOperatorAddReducerFiles.push(file.rel);
    }
    if (BOUNDED_ITERATION_ROUTER_AND_RECURSION_LIMIT_RE.test(res.text)) {
      boundedIterationRouterAndRecursionLimitFiles.push(file.rel);
    }
    if (HUMAN_INTERRUPT_GATE_AND_CHECKPOINTER_RE.test(res.text)) {
      humanInterruptGateAndCheckpointerFiles.push(file.rel);
    }
    if (NO_IN_PLACE_STATE_MUTATION_IN_NODES_HYGIENE_ANTI_RE.test(res.text)) {
      antiPatternViolations.push(file.rel);
    }
  }

  const typedDictStateWithOperatorAddReducer = typedDictStateWithOperatorAddReducerFiles.length > 0;
  const boundedIterationRouterAndRecursionLimit = boundedIterationRouterAndRecursionLimitFiles.length > 0;
  const humanInterruptGateAndCheckpointer = humanInterruptGateAndCheckpointerFiles.length > 0;
  const noInPlaceStateMutationInNodesHygiene = antiPatternViolations.length === 0;

  const recommendations = [];
  if (!langgraphPyprojectReady) {
    recommendations.push("Declare langgraph in pyproject.toml with requires-python >= 3.12.");
  }
  if (!targetFilesFound) {
    recommendations.push("Add LangGraph implementation files (*.py) under src/agents/, src/, app/ (e.g. src/agents/langgraph_workflow.py).");
  } else {
    if (!typedDictStateWithOperatorAddReducer) {
      recommendations.push("Graph state uses explicit TypedDict fields with serializable primitives and Annotated[..., operator.add] reducers for append logs.");
    }
    if (!boundedIterationRouterAndRecursionLimit) {
      recommendations.push("Every cyclic conditional router enforces both a domain max_iterations stop condition and a finite recursion_limit.");
    }
    if (!humanInterruptGateAndCheckpointer) {
      recommendations.push("Side-effect execution nodes sit strictly downstream of interrupt() approval gates and never duplicate mutations on resume replay.");
    }
  }
  if (!noInPlaceStateMutationInNodesHygiene) {
    recommendations.push(`${"Return partial state delta dicts from LangGraph nodes instead of mutating state lists in place."} (violations in: ${antiPatternViolations.join(', ')})`);
  }

  const strictFail =
    !langgraphPyprojectReady ||
    !targetFilesFound ||
    !typedDictStateWithOperatorAddReducer ||
    !boundedIterationRouterAndRecursionLimit ||
    !humanInterruptGateAndCheckpointer ||
    !noInPlaceStateMutationInNodesHygiene;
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
        langgraphPyprojectReady,
        targetFilesFound,
        typedDictStateWithOperatorAddReducer,
        boundedIterationRouterAndRecursionLimit,
        humanInterruptGateAndCheckpointer,
        noInPlaceStateMutationInNodesHygiene,
        strictPassed,
      },
      invariantRules: [
        { gate: "typedDictStateWithOperatorAddReducer", label: "TypedDict graph state with Annotated[list[str], operator.add] append-only audit reducer", matchedFiles: typedDictStateWithOperatorAddReducerFiles },
        { gate: "boundedIterationRouterAndRecursionLimit", label: "Conditional cycle guard state['iteration'] >= state['max_iterations'] and recursion_limit config", matchedFiles: boundedIterationRouterAndRecursionLimitFiles },
        { gate: "humanInterruptGateAndCheckpointer", label: "interrupt(...) human approval gate resumed via Command(resume=...) with compiled checkpointer", matchedFiles: humanInterruptGateAndCheckpointerFiles },
      ],
      antiPatternGuard: {
        gate: "noInPlaceStateMutationInNodesHygiene",
        label: "No in-place state['audit_log'].append(...) mutation inside LangGraph nodes",
        violations: antiPatternViolations,
      },
      recommendations,
    };
    process.stdout.write(`${JSON.stringify(schemaReport, null, 2)}\n`);
    return;
  }

  const report = {
    skill: SKILL_SLUG,
    langgraphPyprojectReady,
    targetFilesFound,
    typedDictStateWithOperatorAddReducer,
    boundedIterationRouterAndRecursionLimit,
    humanInterruptGateAndCheckpointer,
    noInPlaceStateMutationInNodesHygiene,
    strictPassed,
    configsFound,
    targetFileCount: targetFiles.length,
    recommendations,
  };

  if (opts.json) {
    process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  } else {
    emitHuman(
      `[${SKILL_SLUG}] langgraphPyprojectReady=${langgraphPyprojectReady} targetFilesFound=${targetFilesFound} typedDictStateWithOperatorAddReducer=${typedDictStateWithOperatorAddReducer} boundedIterationRouterAndRecursionLimit=${boundedIterationRouterAndRecursionLimit} humanInterruptGateAndCheckpointer=${humanInterruptGateAndCheckpointer} noInPlaceStateMutationInNodesHygiene=${noInPlaceStateMutationInNodesHygiene} strictPassed=${strictPassed}`,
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
