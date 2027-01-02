#!/usr/bin/env node
// check-billing.mjs — Bespoke workspace & architecture diagnostic inspector for `billing` (Billing)
// Stack: Python / Usage-Based Metering, Proration Math, Entitlement State Machine & Dunning Ledgers
// Repository Baseline Suite: CircumferenceSpark/stripe-supabase-saas-starter (edition a7473a2f36ae)
import fs from 'node:fs';
import path from 'node:path';
import minimist from 'minimist';

const SKILL_SLUG = "billing";
const SKILL_TITLE = "Billing";
const STACK_LABEL = "Python / Usage-Based Metering, Proration Math, Entitlement State Machine & Dunning Ledgers";
const SCRIPT_NAME = "check-billing.mjs";
const REPO_BASELINE_SUITE = "CircumferenceSpark/stripe-supabase-saas-starter#billing@a7473a2f36ae";
const REFERENCE_TARGET_FILE = "src/billing/metered_proration_engine.py";
const MAX_READ_BYTES = 256 * 1024;
const SKIP_DIRS = new Set(['node_modules', '.git', 'target', '.venv', 'venv', 'dist', 'build', '.next']);

const CONFIG_CANDIDATES = ["pyproject.toml", "requirements.txt"];
const SEARCH_DIRS = ["src/billing", "src", "app"];
const TARGET_EXTENSIONS = [".py"];

const CONFIG_MARKER_RE = /requires-python|billing|proration/m;
const SUBSCRIPTION_FSM_TERMINAL_CANCELED_STATE_RE = /\bALLOWED_TRANSITIONS\b[\s\S]*?\"canceled\"\s*:\s*frozenset\s*\(\s*\)[\s\S]*?\bdef\s+transition_subscription_status\b/;
const DECIMAL_SECOND_RESOLUTION_PRORATION_RE = /\bdef\s+prorate_plan_change\b[\s\S]*?\bDecimal\s*\(\s*period_end_ts\s*-\s*change_ts\s*\)[\s\S]*?\bROUND_HALF_UP\b/;
const EVENT_ID_DEDUPLICATED_GRADUATED_TIERS_RE = /\bdef\s+price_graduated_tiers\b[\s\S]*?\bseen_event_ids\b[\s\S]*?\btier\.up_to_units\b/;
const NO_FLOAT_PRORATION_RATIO_IN_BILLING_HYGIENE_ANTI_RE = /\bfloat\s*\(\s*(?:old_period_cents|new_period_cents)\s*\)/;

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
  const billingProrationPyprojectReady = configsFound.length > 0 && CONFIG_MARKER_RE.test(combinedConfigText);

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

  const subscriptionFsmTerminalCanceledStateFiles = [];
  const decimalSecondResolutionProrationFiles = [];
  const eventIdDeduplicatedGraduatedTiersFiles = [];
  const antiPatternViolations = [];

  for (const file of targetFiles) {
    const res = readFileBounded(realCwd, file.full);
    if (!res.exists || res.error) continue;
    if (SUBSCRIPTION_FSM_TERMINAL_CANCELED_STATE_RE.test(res.text)) {
      subscriptionFsmTerminalCanceledStateFiles.push(file.rel);
    }
    if (DECIMAL_SECOND_RESOLUTION_PRORATION_RE.test(res.text)) {
      decimalSecondResolutionProrationFiles.push(file.rel);
    }
    if (EVENT_ID_DEDUPLICATED_GRADUATED_TIERS_RE.test(res.text)) {
      eventIdDeduplicatedGraduatedTiersFiles.push(file.rel);
    }
    if (NO_FLOAT_PRORATION_RATIO_IN_BILLING_HYGIENE_ANTI_RE.test(res.text)) {
      antiPatternViolations.push(file.rel);
    }
  }

  const subscriptionFsmTerminalCanceledState = subscriptionFsmTerminalCanceledStateFiles.length > 0;
  const decimalSecondResolutionProration = decimalSecondResolutionProrationFiles.length > 0;
  const eventIdDeduplicatedGraduatedTiers = eventIdDeduplicatedGraduatedTiersFiles.length > 0;
  const noFloatProrationRatioInBillingHygiene = antiPatternViolations.length === 0;

  const recommendations = [];
  if (!billingProrationPyprojectReady) {
    recommendations.push("Create pyproject.toml with requires-python >= 3.12 for the billing proration and metering engine.");
  }
  if (!targetFilesFound) {
    recommendations.push("Add Billing implementation files (*.py) under src/billing/, src/, app/ (e.g. src/billing/metered_proration_engine.py).");
  } else {
    if (!subscriptionFsmTerminalCanceledState) {
      recommendations.push("Mid-cycle plan changes use exact Decimal second-level ratios quantized once via ROUND_HALF_UP into integer minor units.");
    }
    if (!decimalSecondResolutionProration) {
      recommendations.push("Usage metering deduplicates strictly by caller event_id and rejects negative quantities or closed-period backdates.");
    }
    if (!eventIdDeduplicatedGraduatedTiers) {
      recommendations.push("Graduated pricing brackets enforce monotonic up_to_units ceilings and cover unbounded overflow with a final None cap.");
    }
  }
  if (!noFloatProrationRatioInBillingHygiene) {
    recommendations.push(`${"Use exact Decimal arithmetic quantized with ROUND_HALF_UP into integer minor units for all billing proration."} (violations in: ${antiPatternViolations.join(', ')})`);
  }

  const strictFail =
    !billingProrationPyprojectReady ||
    !targetFilesFound ||
    !subscriptionFsmTerminalCanceledState ||
    !decimalSecondResolutionProration ||
    !eventIdDeduplicatedGraduatedTiers ||
    !noFloatProrationRatioInBillingHygiene;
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
        billingProrationPyprojectReady,
        targetFilesFound,
        subscriptionFsmTerminalCanceledState,
        decimalSecondResolutionProration,
        eventIdDeduplicatedGraduatedTiers,
        noFloatProrationRatioInBillingHygiene,
        strictPassed,
      },
      invariantRules: [
        { gate: "subscriptionFsmTerminalCanceledState", label: "ALLOWED_TRANSITIONS state machine with 'canceled': frozenset() preventing resurrection of canceled subscriptions", matchedFiles: subscriptionFsmTerminalCanceledStateFiles },
        { gate: "decimalSecondResolutionProration", label: "prorate_plan_change computing exact Decimal second-level ratios quantized with ROUND_HALF_UP into integer cents", matchedFiles: decimalSecondResolutionProrationFiles },
        { gate: "eventIdDeduplicatedGraduatedTiers", label: "price_graduated_tiers deduplicating usage by seen_event_ids and pricing across UsageTier brackets", matchedFiles: eventIdDeduplicatedGraduatedTiersFiles },
      ],
      antiPatternGuard: {
        gate: "noFloatProrationRatioInBillingHygiene",
        label: "Zero floating-point float(old_period_cents) * (rem / total) proration math",
        violations: antiPatternViolations,
      },
      recommendations,
    };
    process.stdout.write(`${JSON.stringify(schemaReport, null, 2)}\n`);
    return;
  }

  const report = {
    skill: SKILL_SLUG,
    billingProrationPyprojectReady,
    targetFilesFound,
    subscriptionFsmTerminalCanceledState,
    decimalSecondResolutionProration,
    eventIdDeduplicatedGraduatedTiers,
    noFloatProrationRatioInBillingHygiene,
    strictPassed,
    configsFound,
    targetFileCount: targetFiles.length,
    recommendations,
  };

  if (opts.json) {
    process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  } else {
    emitHuman(
      `[${SKILL_SLUG}] billingProrationPyprojectReady=${billingProrationPyprojectReady} targetFilesFound=${targetFilesFound} subscriptionFsmTerminalCanceledState=${subscriptionFsmTerminalCanceledState} decimalSecondResolutionProration=${decimalSecondResolutionProration} eventIdDeduplicatedGraduatedTiers=${eventIdDeduplicatedGraduatedTiers} noFloatProrationRatioInBillingHygiene=${noFloatProrationRatioInBillingHygiene} strictPassed=${strictPassed}`,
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
