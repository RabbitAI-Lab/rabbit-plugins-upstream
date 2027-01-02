#!/usr/bin/env node
// check-agile.mjs — Bespoke workspace & architecture diagnostic inspector for `agile` (Agile)
// Stack: Engineering Delivery YAML / Vertical Slicing, WIP Limits, DoD Gates & DORA Metrics
// Repository Baseline Suite: CongressmanInertia/k8s-helm-playbooks (edition acc21ceef915)
import fs from 'node:fs';
import path from 'node:path';
import minimist from 'minimist';

const SKILL_SLUG = "agile";
const SKILL_TITLE = "Agile";
const STACK_LABEL = "Engineering Delivery YAML / Vertical Slicing, WIP Limits, DoD Gates & DORA Metrics";
const SCRIPT_NAME = "check-agile.mjs";
const REPO_BASELINE_SUITE = "CongressmanInertia/k8s-helm-playbooks#agile@acc21ceef915";
const REFERENCE_TARGET_FILE = "planning/sprint-delivery-cadence.yaml";
const MAX_READ_BYTES = 256 * 1024;
const SKIP_DIRS = new Set(['node_modules', '.git', 'target', '.venv', 'venv', 'dist', 'build', '.next']);

const CONFIG_CANDIDATES = ["planning/sprint-delivery-cadence.yaml", ".github/ISSUE_TEMPLATE/vertical-slice.yml"];
const SEARCH_DIRS = ["planning", ".github", "."];
const TARGET_EXTENSIONS = [".yaml", ".yml"];

const CONFIG_MARKER_RE = /wip_limits\s*:|capacity_allocation_pct\s*:|definition_of_done\s*:/m;
const WIP_LIMITS_AND_RELIABILITY_CAPACITY_BUFFER_RE = /\bwip_limits:[\s\S]*?\bin_progress_max:\s*\d+[\s\S]*?\breliability_and_tech_debt:\s*20\b[\s\S]*?\bunplanned_support_buffer:\s*10\b/;
const VERTICAL_SLICING_AND_DOR_DOD_GATES_RE = /\bmax_story_cycle_days:\s*3\b[\s\S]*?\bsplit_horizontal_layer_tickets:\s*false\b[\s\S]*?\bdefinition_of_ready:[\s\S]*?\bdefinition_of_done:/;
const DORA_TARGETS_AND_RETROSPECTIVE_POLICY_RE = /\bflow_and_dora_targets:[\s\S]*?\bchange_failure_rate_pct_max:\s*5\.0\b[\s\S]*?\bretrospective_policy:/;
const NO_ZERO_RELIABILITY_BUFFER_OR_HORIZONTAL_SLICES_HYGIENE_ANTI_RE = /\breliability_and_tech_debt:\s*0\b|\bsplit_horizontal_layer_tickets:\s*true\b/;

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
  const agileCadenceYamlReady = configsFound.length > 0 && CONFIG_MARKER_RE.test(combinedConfigText);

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

  const wipLimitsAndReliabilityCapacityBufferFiles = [];
  const verticalSlicingAndDorDodGatesFiles = [];
  const doraTargetsAndRetrospectivePolicyFiles = [];
  const antiPatternViolations = [];

  for (const file of targetFiles) {
    const res = readFileBounded(realCwd, file.full);
    if (!res.exists || res.error) continue;
    if (WIP_LIMITS_AND_RELIABILITY_CAPACITY_BUFFER_RE.test(res.text)) {
      wipLimitsAndReliabilityCapacityBufferFiles.push(file.rel);
    }
    if (VERTICAL_SLICING_AND_DOR_DOD_GATES_RE.test(res.text)) {
      verticalSlicingAndDorDodGatesFiles.push(file.rel);
    }
    if (DORA_TARGETS_AND_RETROSPECTIVE_POLICY_RE.test(res.text)) {
      doraTargetsAndRetrospectivePolicyFiles.push(file.rel);
    }
    if (NO_ZERO_RELIABILITY_BUFFER_OR_HORIZONTAL_SLICES_HYGIENE_ANTI_RE.test(res.text)) {
      antiPatternViolations.push(file.rel);
    }
  }

  const wipLimitsAndReliabilityCapacityBuffer = wipLimitsAndReliabilityCapacityBufferFiles.length > 0;
  const verticalSlicingAndDorDodGates = verticalSlicingAndDorDodGatesFiles.length > 0;
  const doraTargetsAndRetrospectivePolicy = doraTargetsAndRetrospectivePolicyFiles.length > 0;
  const noZeroReliabilityBufferOrHorizontalSlicesHygiene = antiPatternViolations.length === 0;

  const recommendations = [];
  if (!agileCadenceYamlReady) {
    recommendations.push("Provide planning/sprint-delivery-cadence.yaml defining WIP limits, capacity allocation, and DoR/DoD gates.");
  }
  if (!targetFilesFound) {
    recommendations.push("Add Agile implementation files (*.yaml, *.yml) under planning/, .github/, workspace root (e.g. planning/sprint-delivery-cadence.yaml).");
  } else {
    if (!wipLimitsAndReliabilityCapacityBuffer) {
      recommendations.push("Capacity allocation explicitly reserves 15-25% for reliability, debt, and unplanned buffer alongside hard WIP limits.");
    }
    if (!verticalSlicingAndDorDodGates) {
      recommendations.push("Every committed sprint story satisfies Definition of Ready with testable acceptance criteria and <= 3 day vertical slice sizing.");
    }
    if (!doraTargetsAndRetrospectivePolicy) {
      recommendations.push("Definition of Done requires CI verification, peer review, telemetry/runbook updates, and live deployment verification.");
    }
  }
  if (!noZeroReliabilityBufferOrHorizontalSlicesHygiene) {
    recommendations.push(`${"Reserve 15-25% capacity for reliability/tech-debt and slice stories vertically rather than horizontally."} (violations in: ${antiPatternViolations.join(', ')})`);
  }

  const strictFail =
    !agileCadenceYamlReady ||
    !targetFilesFound ||
    !wipLimitsAndReliabilityCapacityBuffer ||
    !verticalSlicingAndDorDodGates ||
    !doraTargetsAndRetrospectivePolicy ||
    !noZeroReliabilityBufferOrHorizontalSlicesHygiene;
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
        agileCadenceYamlReady,
        targetFilesFound,
        wipLimitsAndReliabilityCapacityBuffer,
        verticalSlicingAndDorDodGates,
        doraTargetsAndRetrospectivePolicy,
        noZeroReliabilityBufferOrHorizontalSlicesHygiene,
        strictPassed,
      },
      invariantRules: [
        { gate: "wipLimitsAndReliabilityCapacityBuffer", label: "Explicit wip_limits (in_progress_max, in_review_max) and capacity_allocation_pct with reliability_and_tech_debt + unplanned_support_buffer", matchedFiles: wipLimitsAndReliabilityCapacityBufferFiles },
        { gate: "verticalSlicingAndDorDodGates", label: "max_story_cycle_days: 3, split_horizontal_layer_tickets: false, definition_of_ready, and definition_of_done", matchedFiles: verticalSlicingAndDorDodGatesFiles },
        { gate: "doraTargetsAndRetrospectivePolicy", label: "flow_and_dora_targets (cycle_time_p85_days_max, change_failure_rate_pct_max, mttr_minutes_max) and retrospective_policy", matchedFiles: doraTargetsAndRetrospectivePolicyFiles },
      ],
      antiPatternGuard: {
        gate: "noZeroReliabilityBufferOrHorizontalSlicesHygiene",
        label: "No reliability_and_tech_debt: 0 or split_horizontal_layer_tickets: true",
        violations: antiPatternViolations,
      },
      recommendations,
    };
    process.stdout.write(`${JSON.stringify(schemaReport, null, 2)}\n`);
    return;
  }

  const report = {
    skill: SKILL_SLUG,
    agileCadenceYamlReady,
    targetFilesFound,
    wipLimitsAndReliabilityCapacityBuffer,
    verticalSlicingAndDorDodGates,
    doraTargetsAndRetrospectivePolicy,
    noZeroReliabilityBufferOrHorizontalSlicesHygiene,
    strictPassed,
    configsFound,
    targetFileCount: targetFiles.length,
    recommendations,
  };

  if (opts.json) {
    process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  } else {
    emitHuman(
      `[${SKILL_SLUG}] agileCadenceYamlReady=${agileCadenceYamlReady} targetFilesFound=${targetFilesFound} wipLimitsAndReliabilityCapacityBuffer=${wipLimitsAndReliabilityCapacityBuffer} verticalSlicingAndDorDodGates=${verticalSlicingAndDorDodGates} doraTargetsAndRetrospectivePolicy=${doraTargetsAndRetrospectivePolicy} noZeroReliabilityBufferOrHorizontalSlicesHygiene=${noZeroReliabilityBufferOrHorizontalSlicesHygiene} strictPassed=${strictPassed}`,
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
