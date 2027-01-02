#!/usr/bin/env node
// check-debugging.mjs — Bespoke workspace & architecture diagnostic inspector for `debugging` (Debugging)
// Stack: Python Diagnostics / Hypothesis-Driven Triage, Binary Bisection & Reproducers
// Repository Baseline Suite: BackerShow94/azure-devops-container-kit (edition c46ac2946bfb)
import fs from 'node:fs';
import path from 'node:path';
import minimist from 'minimist';

const SKILL_SLUG = "debugging";
const SKILL_TITLE = "Debugging";
const STACK_LABEL = "Python Diagnostics / Hypothesis-Driven Triage, Binary Bisection & Reproducers";
const SCRIPT_NAME = "check-debugging.mjs";
const REPO_BASELINE_SUITE = "BackerShow94/azure-devops-container-kit#debugging@c46ac2946bfb";
const REFERENCE_TARGET_FILE = "src/diagnostics/incident_triage.py";
const MAX_READ_BYTES = 256 * 1024;
const SKIP_DIRS = new Set(['node_modules', '.git', 'target', '.venv', 'venv', 'dist', 'build', '.next']);

const CONFIG_CANDIDATES = ["pyproject.toml", "requirements.txt"];
const SEARCH_DIRS = ["src/diagnostics", "src", "tests"];
const TARGET_EXTENSIONS = [".py"];

const CONFIG_MARKER_RE = /requires-python|diagnostics|triage/m;
const ENDPOINT_VERIFIED_BINARY_BISECTION_RE = /\bdef\s+find_first_bad_revision\b[\s\S]*?\bif\s+not\s+probe\s*\(\s*revisions\[0\]\s*\)\s*:[\s\S]*?\bmid\s*=\s*\(\s*lo\s*\+\s*hi\s*\)\s*\/\/\s*2\b/;
const EARLIEST_FAILING_SPAN_ROOT_CAUSE_ISOLATION_RE = /\bdef\s+identify_primary_fault_span\b[\s\S]*?\bs\.started_at_utc\s*,\s*s\.duration_ms\s*,\s*s\.span_id\b/;
const FALSIFIABLE_HYPOTHESIS_LEDGER_RE = /\bclass\s+HypothesisCheck\b[\s\S]*?\bsummarize_triage_ledger\b[\s\S]*?\"root_cause_narrowed\"\s*:\s*len\s*\(\s*confirmed\s*\)\s*==\s*1/;
const NO_BARE_EXCEPT_PASS_SWALLOWING_FAULTS_HYGIENE_ANTI_RE = /except\s*(?:Exception)?\s*:\s*\n\s*pass\b/;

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
  const debuggingTriagePyprojectReady = configsFound.length > 0 && CONFIG_MARKER_RE.test(combinedConfigText);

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

  const endpointVerifiedBinaryBisectionFiles = [];
  const earliestFailingSpanRootCauseIsolationFiles = [];
  const falsifiableHypothesisLedgerFiles = [];
  const antiPatternViolations = [];

  for (const file of targetFiles) {
    const res = readFileBounded(realCwd, file.full);
    if (!res.exists || res.error) continue;
    if (ENDPOINT_VERIFIED_BINARY_BISECTION_RE.test(res.text)) {
      endpointVerifiedBinaryBisectionFiles.push(file.rel);
    }
    if (EARLIEST_FAILING_SPAN_ROOT_CAUSE_ISOLATION_RE.test(res.text)) {
      earliestFailingSpanRootCauseIsolationFiles.push(file.rel);
    }
    if (FALSIFIABLE_HYPOTHESIS_LEDGER_RE.test(res.text)) {
      falsifiableHypothesisLedgerFiles.push(file.rel);
    }
    if (NO_BARE_EXCEPT_PASS_SWALLOWING_FAULTS_HYGIENE_ANTI_RE.test(res.text)) {
      antiPatternViolations.push(file.rel);
    }
  }

  const endpointVerifiedBinaryBisection = endpointVerifiedBinaryBisectionFiles.length > 0;
  const earliestFailingSpanRootCauseIsolation = earliestFailingSpanRootCauseIsolationFiles.length > 0;
  const falsifiableHypothesisLedger = falsifiableHypothesisLedgerFiles.length > 0;
  const noBareExceptPassSwallowingFaultsHygiene = antiPatternViolations.length === 0;

  const recommendations = [];
  if (!debuggingTriagePyprojectReady) {
    recommendations.push("Create pyproject.toml with requires-python >= 3.12 for the diagnostics and bisection toolkit.");
  }
  if (!targetFilesFound) {
    recommendations.push("Add Debugging implementation files (*.py) under src/diagnostics/, src/, tests/ (e.g. src/diagnostics/incident_triage.py).");
  } else {
    if (!endpointVerifiedBinaryBisection) {
      recommendations.push("A minimal standalone reproducer triggers the reported failure deterministically on demand.");
    }
    if (!earliestFailingSpanRootCauseIsolation) {
      recommendations.push("Competing root-cause hypotheses and their falsifying observations are documented before patching code.");
    }
    if (!falsifiableHypothesisLedger) {
      recommendations.push("Any bisection script exits cleanly (0 good, 1 bad, 125 untestable/skip) with bounded execution timeouts.");
    }
  }
  if (!noBareExceptPassSwallowingFaultsHygiene) {
    recommendations.push(`${"Never swallow exceptions with bare except: pass during incident triage or bisection."} (violations in: ${antiPatternViolations.join(', ')})`);
  }

  const strictFail =
    !debuggingTriagePyprojectReady ||
    !targetFilesFound ||
    !endpointVerifiedBinaryBisection ||
    !earliestFailingSpanRootCauseIsolation ||
    !falsifiableHypothesisLedger ||
    !noBareExceptPassSwallowingFaultsHygiene;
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
        debuggingTriagePyprojectReady,
        targetFilesFound,
        endpointVerifiedBinaryBisection,
        earliestFailingSpanRootCauseIsolation,
        falsifiableHypothesisLedger,
        noBareExceptPassSwallowingFaultsHygiene,
        strictPassed,
      },
      invariantRules: [
        { gate: "endpointVerifiedBinaryBisection", label: "find_first_bad_revision verifying known-good and failing endpoints before binary search", matchedFiles: endpointVerifiedBinaryBisectionFiles },
        { gate: "earliestFailingSpanRootCauseIsolation", label: "identify_primary_fault_span ordering failing spans by (started_at_utc, duration_ms, span_id)", matchedFiles: earliestFailingSpanRootCauseIsolationFiles },
        { gate: "falsifiableHypothesisLedger", label: "HypothesisCheck dataclass with summarize_triage_ledger narrowing confirmed vs eliminated hypotheses", matchedFiles: falsifiableHypothesisLedgerFiles },
      ],
      antiPatternGuard: {
        gate: "noBareExceptPassSwallowingFaultsHygiene",
        label: "No bare except: pass blocks that mask reproduction evidence",
        violations: antiPatternViolations,
      },
      recommendations,
    };
    process.stdout.write(`${JSON.stringify(schemaReport, null, 2)}\n`);
    return;
  }

  const report = {
    skill: SKILL_SLUG,
    debuggingTriagePyprojectReady,
    targetFilesFound,
    endpointVerifiedBinaryBisection,
    earliestFailingSpanRootCauseIsolation,
    falsifiableHypothesisLedger,
    noBareExceptPassSwallowingFaultsHygiene,
    strictPassed,
    configsFound,
    targetFileCount: targetFiles.length,
    recommendations,
  };

  if (opts.json) {
    process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  } else {
    emitHuman(
      `[${SKILL_SLUG}] debuggingTriagePyprojectReady=${debuggingTriagePyprojectReady} targetFilesFound=${targetFilesFound} endpointVerifiedBinaryBisection=${endpointVerifiedBinaryBisection} earliestFailingSpanRootCauseIsolation=${earliestFailingSpanRootCauseIsolation} falsifiableHypothesisLedger=${falsifiableHypothesisLedger} noBareExceptPassSwallowingFaultsHygiene=${noBareExceptPassSwallowingFaultsHygiene} strictPassed=${strictPassed}`,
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
