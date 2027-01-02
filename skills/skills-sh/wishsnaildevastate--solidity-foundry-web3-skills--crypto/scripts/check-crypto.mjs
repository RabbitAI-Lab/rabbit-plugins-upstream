#!/usr/bin/env node
// check-crypto.mjs — Bespoke workspace & architecture diagnostic inspector for `crypto` (Crypto)
// Stack: Python / Decimal Orderbook Risk Engine, Slippage Bounds & HMAC-SHA256 Exchange Signing
// Repository Baseline Suite: wishsnaildevastate/solidity-foundry-web3-skills (edition 2d2d353639e9)
import fs from 'node:fs';
import path from 'node:path';
import minimist from 'minimist';

const SKILL_SLUG = "crypto";
const SKILL_TITLE = "Crypto";
const STACK_LABEL = "Python / Decimal Orderbook Risk Engine, Slippage Bounds & HMAC-SHA256 Exchange Signing";
const SCRIPT_NAME = "check-crypto.mjs";
const REPO_BASELINE_SUITE = "wishsnaildevastate/solidity-foundry-web3-skills#crypto@2d2d353639e9";
const REFERENCE_TARGET_FILE = "src/crypto/orderbook_risk_engine.py";
const MAX_READ_BYTES = 256 * 1024;
const SKIP_DIRS = new Set(['node_modules', '.git', 'target', '.venv', 'venv', 'dist', 'build', '.next']);

const CONFIG_CANDIDATES = ["pyproject.toml", "requirements.txt"];
const SEARCH_DIRS = ["src/crypto", "src", "app"];
const TARGET_EXTENSIONS = [".py"];

const CONFIG_MARKER_RE = /requires-python|crypto|orderbook/m;
const DECIMAL_ROUND_DOWN_STEP_QUANTIZATION_RE = /\bfrom\s+decimal\s+import\s+Decimal\s*,\s*ROUND_DOWN\b[\s\S]*?\bdef\s+quantize_step\b[\s\S]*?\brounding\s*=\s*ROUND_DOWN\b/;
const SNAPSHOT_FRESHNESS_AND_SLIPPAGE_BPS_CEILING_RE = /\bcurrent_ms\s*-\s*snapshot_ts_ms\s*>\s*max_age_ms\b[\s\S]*?\bslippage_bps\s*>\s*max_slippage_bps\b/;
const RECV_WINDOW_BOUNDED_HMAC_EXCHANGE_SIGNING_RE = /500\s*<=\s*recv_window_ms\s*<=\s*10_000[\s\S]*?\bhmac\.new\s*\(\s*secret\.encode\s*\(\s*'utf-8'\s*\)/;
const NO_BINARY_FLOAT_ORDERBOOK_MATH_HYGIENE_ANTI_RE = /\bfloat\s*\(\s*(?:lvl\.price|lvl\.quantity|target_qty)\s*\)/;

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
  const cryptoRiskEnginePyprojectReady = configsFound.length > 0 && CONFIG_MARKER_RE.test(combinedConfigText);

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

  const decimalRoundDownStepQuantizationFiles = [];
  const snapshotFreshnessAndSlippageBpsCeilingFiles = [];
  const recvWindowBoundedHmacExchangeSigningFiles = [];
  const antiPatternViolations = [];

  for (const file of targetFiles) {
    const res = readFileBounded(realCwd, file.full);
    if (!res.exists || res.error) continue;
    if (DECIMAL_ROUND_DOWN_STEP_QUANTIZATION_RE.test(res.text)) {
      decimalRoundDownStepQuantizationFiles.push(file.rel);
    }
    if (SNAPSHOT_FRESHNESS_AND_SLIPPAGE_BPS_CEILING_RE.test(res.text)) {
      snapshotFreshnessAndSlippageBpsCeilingFiles.push(file.rel);
    }
    if (RECV_WINDOW_BOUNDED_HMAC_EXCHANGE_SIGNING_RE.test(res.text)) {
      recvWindowBoundedHmacExchangeSigningFiles.push(file.rel);
    }
    if (NO_BINARY_FLOAT_ORDERBOOK_MATH_HYGIENE_ANTI_RE.test(res.text)) {
      antiPatternViolations.push(file.rel);
    }
  }

  const decimalRoundDownStepQuantization = decimalRoundDownStepQuantizationFiles.length > 0;
  const snapshotFreshnessAndSlippageBpsCeiling = snapshotFreshnessAndSlippageBpsCeilingFiles.length > 0;
  const recvWindowBoundedHmacExchangeSigning = recvWindowBoundedHmacExchangeSigningFiles.length > 0;
  const noBinaryFloatOrderbookMathHygiene = antiPatternViolations.length === 0;

  const recommendations = [];
  if (!cryptoRiskEnginePyprojectReady) {
    recommendations.push("Create pyproject.toml with requires-python >= 3.12 for the Decimal orderbook risk engine.");
  }
  if (!targetFilesFound) {
    recommendations.push("Add Crypto implementation files (*.py) under src/crypto/, src/, app/ (e.g. src/crypto/orderbook_risk_engine.py).");
  } else {
    if (!decimalRoundDownStepQuantization) {
      recommendations.push("All prices, quantities, fees, and slippage calculations use string-parsed Decimal with zero float conversions.");
    }
    if (!snapshotFreshnessAndSlippageBpsCeiling) {
      recommendations.push("Outbound prices and quantities quantize cleanly to exchange tickSize/stepSize via ROUND_DOWN.");
    }
    if (!recvWindowBoundedHmacExchangeSigning) {
      recommendations.push("Orderbook snapshots fail closed whenever now_ms - snapshot_ts_ms > max_age_ms or depth is insufficient.");
    }
  }
  if (!noBinaryFloatOrderbookMathHygiene) {
    recommendations.push(`${"Never convert orderbook prices or quantities to binary float; use exact Decimal arithmetic throughout."} (violations in: ${antiPatternViolations.join(', ')})`);
  }

  const strictFail =
    !cryptoRiskEnginePyprojectReady ||
    !targetFilesFound ||
    !decimalRoundDownStepQuantization ||
    !snapshotFreshnessAndSlippageBpsCeiling ||
    !recvWindowBoundedHmacExchangeSigning ||
    !noBinaryFloatOrderbookMathHygiene;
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
        cryptoRiskEnginePyprojectReady,
        targetFilesFound,
        decimalRoundDownStepQuantization,
        snapshotFreshnessAndSlippageBpsCeiling,
        recvWindowBoundedHmacExchangeSigning,
        noBinaryFloatOrderbookMathHygiene,
        strictPassed,
      },
      invariantRules: [
        { gate: "decimalRoundDownStepQuantization", label: "Exact Decimal math with ROUND_DOWN tick/step quantization in quantize_step", matchedFiles: decimalRoundDownStepQuantizationFiles },
        { gate: "snapshotFreshnessAndSlippageBpsCeiling", label: "Stale orderbook guard (current_ms - snapshot_ts_ms > max_age_ms) and VWAP slippage_bps > max_slippage_bps check", matchedFiles: snapshotFreshnessAndSlippageBpsCeilingFiles },
        { gate: "recvWindowBoundedHmacExchangeSigning", label: "sign_exchange_query enforcing 500 <= recv_window_ms <= 10_000 and HMAC-SHA256 canonical query signing", matchedFiles: recvWindowBoundedHmacExchangeSigningFiles },
      ],
      antiPatternGuard: {
        gate: "noBinaryFloatOrderbookMathHygiene",
        label: "Zero float(...) conversions on orderbook prices, quantities, or slippage calculations",
        violations: antiPatternViolations,
      },
      recommendations,
    };
    process.stdout.write(`${JSON.stringify(schemaReport, null, 2)}\n`);
    return;
  }

  const report = {
    skill: SKILL_SLUG,
    cryptoRiskEnginePyprojectReady,
    targetFilesFound,
    decimalRoundDownStepQuantization,
    snapshotFreshnessAndSlippageBpsCeiling,
    recvWindowBoundedHmacExchangeSigning,
    noBinaryFloatOrderbookMathHygiene,
    strictPassed,
    configsFound,
    targetFileCount: targetFiles.length,
    recommendations,
  };

  if (opts.json) {
    process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  } else {
    emitHuman(
      `[${SKILL_SLUG}] cryptoRiskEnginePyprojectReady=${cryptoRiskEnginePyprojectReady} targetFilesFound=${targetFilesFound} decimalRoundDownStepQuantization=${decimalRoundDownStepQuantization} snapshotFreshnessAndSlippageBpsCeiling=${snapshotFreshnessAndSlippageBpsCeiling} recvWindowBoundedHmacExchangeSigning=${recvWindowBoundedHmacExchangeSigning} noBinaryFloatOrderbookMathHygiene=${noBinaryFloatOrderbookMathHygiene} strictPassed=${strictPassed}`,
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
