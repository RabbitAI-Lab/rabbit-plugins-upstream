#!/usr/bin/env node
// check-solidity-kit.mjs — Bespoke workspace & architecture diagnostic inspector for `solidity-kit` (Solidity Kit)
// Stack: Solidity 0.8.28 / SafeERC20, ReentrancyGuardTransient, Ownable2Step & CEI Escrow
// Repository Baseline Suite: grandpaladincare62/seo-copywriting-growth-skills (edition f67fa6da0462)
import fs from 'node:fs';
import path from 'node:path';
import minimist from 'minimist';

const SKILL_SLUG = "solidity-kit";
const SKILL_TITLE = "Solidity Kit";
const STACK_LABEL = "Solidity 0.8.28 / SafeERC20, ReentrancyGuardTransient, Ownable2Step & CEI Escrow";
const SCRIPT_NAME = "check-solidity-kit.mjs";
const REPO_BASELINE_SUITE = "grandpaladincare62/seo-copywriting-growth-skills#solidity-kit@f67fa6da0462";
const REFERENCE_TARGET_FILE = "contracts/TreasuryEscrowVault.sol";
const MAX_READ_BYTES = 256 * 1024;
const SKIP_DIRS = new Set(['node_modules', '.git', 'target', '.venv', 'venv', 'dist', 'build', '.next']);

const CONFIG_CANDIDATES = ["foundry.toml", "remappings.txt", "hardhat.config.ts"];
const SEARCH_DIRS = ["contracts", "src"];
const TARGET_EXTENSIONS = [".sol"];

const CONFIG_MARKER_RE = /solc|@openzeppelin\/contracts|optimizer/m;
const PINNED_PRAGMA_SAFE_ERC20_OWNABLE2_STEP_TRANSIENT_GUARD_RE = /pragma\s+solidity\s+0\.8\.28\s*;[\s\S]*?\bcontract\s+TreasuryEscrowVault\s+is\s+Ownable2Step\s*,\s*ReentrancyGuardTransient\b[\s\S]*?\busing\s+SafeERC20\s+for\s+IERC20\s*;/;
const STRICT_CEI_STATE_UPDATE_BEFORE_SAFE_TRANSFER_RE = /\bd\.status\s*=\s*DealStatus\.Released\s*;\s*\n\s*totalLocked\s*-=\s*d\.amount\s*;\s*\n\s*settlementToken\.safeTransfer\b[\s\S]*?\bd\.status\s*=\s*DealStatus\.Refunded\s*;\s*\n\s*totalLocked\s*-=\s*d\.amount\s*;\s*\n\s*settlementToken\.safeTransfer\b/;
const CUSTOM_ERRORS_AND_INDEXED_DEAL_EVENTS_RE = /\berror\s+UnauthorizedCaller\s*\(\s*\)\s*;[\s\S]*?\bevent\s+DealFunded\s*\(\s*uint256\s+indexed\s+dealId\b[\s\S]*?\bevent\s+DealReleased\b/;
const NO_UNCHECKED_IERC20_TRANSFER_IN_SOLIDITY_KIT_HYGIENE_ANTI_RE = /pragma\s+solidity\s*[\^><~]|\bsettlementToken\.transfer\s*\(/;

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
  const foundryOpenZeppelinConfigReady = configsFound.length > 0 && CONFIG_MARKER_RE.test(combinedConfigText);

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

  const pinnedPragmaSafeErc20Ownable2StepTransientGuardFiles = [];
  const strictCeiStateUpdateBeforeSafeTransferFiles = [];
  const customErrorsAndIndexedDealEventsFiles = [];
  const antiPatternViolations = [];

  for (const file of targetFiles) {
    const res = readFileBounded(realCwd, file.full);
    if (!res.exists || res.error) continue;
    if (PINNED_PRAGMA_SAFE_ERC20_OWNABLE2_STEP_TRANSIENT_GUARD_RE.test(res.text)) {
      pinnedPragmaSafeErc20Ownable2StepTransientGuardFiles.push(file.rel);
    }
    if (STRICT_CEI_STATE_UPDATE_BEFORE_SAFE_TRANSFER_RE.test(res.text)) {
      strictCeiStateUpdateBeforeSafeTransferFiles.push(file.rel);
    }
    if (CUSTOM_ERRORS_AND_INDEXED_DEAL_EVENTS_RE.test(res.text)) {
      customErrorsAndIndexedDealEventsFiles.push(file.rel);
    }
    if (NO_UNCHECKED_IERC20_TRANSFER_IN_SOLIDITY_KIT_HYGIENE_ANTI_RE.test(res.text)) {
      antiPatternViolations.push(file.rel);
    }
  }

  const pinnedPragmaSafeErc20Ownable2StepTransientGuard = pinnedPragmaSafeErc20Ownable2StepTransientGuardFiles.length > 0;
  const strictCeiStateUpdateBeforeSafeTransfer = strictCeiStateUpdateBeforeSafeTransferFiles.length > 0;
  const customErrorsAndIndexedDealEvents = customErrorsAndIndexedDealEventsFiles.length > 0;
  const noUncheckedIerc20TransferInSolidityKitHygiene = antiPatternViolations.length === 0;

  const recommendations = [];
  if (!foundryOpenZeppelinConfigReady) {
    recommendations.push("Configure foundry.toml with solc_version = \"0.8.28\" and @openzeppelin/contracts remappings.");
  }
  if (!targetFilesFound) {
    recommendations.push("Add Solidity Kit implementation files (*.sol) under contracts/, src/ (e.g. contracts/TreasuryEscrowVault.sol).");
  } else {
    if (!pinnedPragmaSafeErc20Ownable2StepTransientGuard) {
      recommendations.push("Contract pins exact pragma solidity 0.8.28;, uses SafeERC20, ReentrancyGuardTransient, and Ownable2Step.");
    }
    if (!strictCeiStateUpdateBeforeSafeTransfer) {
      recommendations.push("Every external state mutation updates d.status and totalLocked strictly BEFORE calling safeTransfer (CEI pattern).");
    }
    if (!customErrorsAndIndexedDealEvents) {
      recommendations.push("All validation errors use typed custom revert errors and emit indexed events on fund, release, and refund transitions.");
    }
  }
  if (!noUncheckedIerc20TransferInSolidityKitHygiene) {
    recommendations.push(`${"Always use SafeERC20 (.safeTransfer / .safeTransferFrom) after state mutations and pin exact pragma solidity 0.8.28."} (violations in: ${antiPatternViolations.join(', ')})`);
  }

  const strictFail =
    !foundryOpenZeppelinConfigReady ||
    !targetFilesFound ||
    !pinnedPragmaSafeErc20Ownable2StepTransientGuard ||
    !strictCeiStateUpdateBeforeSafeTransfer ||
    !customErrorsAndIndexedDealEvents ||
    !noUncheckedIerc20TransferInSolidityKitHygiene;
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
        foundryOpenZeppelinConfigReady,
        targetFilesFound,
        pinnedPragmaSafeErc20Ownable2StepTransientGuard,
        strictCeiStateUpdateBeforeSafeTransfer,
        customErrorsAndIndexedDealEvents,
        noUncheckedIerc20TransferInSolidityKitHygiene,
        strictPassed,
      },
      invariantRules: [
        { gate: "pinnedPragmaSafeErc20Ownable2StepTransientGuard", label: "Pinned pragma solidity 0.8.28 inheriting Ownable2Step and ReentrancyGuardTransient with using SafeERC20 for IERC20", matchedFiles: pinnedPragmaSafeErc20Ownable2StepTransientGuardFiles },
        { gate: "strictCeiStateUpdateBeforeSafeTransfer", label: "releaseDeal and refundExpired updating d.status and totalLocked -= d.amount strictly BEFORE settlementToken.safeTransfer", matchedFiles: strictCeiStateUpdateBeforeSafeTransferFiles },
        { gate: "customErrorsAndIndexedDealEvents", label: "Custom revert errors (ZeroAddress, InvalidAmount, UnauthorizedCaller, InvalidDealState) and indexed DealFunded/DealReleased/DealRefunded events", matchedFiles: customErrorsAndIndexedDealEventsFiles },
      ],
      antiPatternGuard: {
        gate: "noUncheckedIerc20TransferInSolidityKitHygiene",
        label: "No raw settlementToken.transfer(...) or floating pragma in Solidity Kit escrow contracts",
        violations: antiPatternViolations,
      },
      recommendations,
    };
    process.stdout.write(`${JSON.stringify(schemaReport, null, 2)}\n`);
    return;
  }

  const report = {
    skill: SKILL_SLUG,
    foundryOpenZeppelinConfigReady,
    targetFilesFound,
    pinnedPragmaSafeErc20Ownable2StepTransientGuard,
    strictCeiStateUpdateBeforeSafeTransfer,
    customErrorsAndIndexedDealEvents,
    noUncheckedIerc20TransferInSolidityKitHygiene,
    strictPassed,
    configsFound,
    targetFileCount: targetFiles.length,
    recommendations,
  };

  if (opts.json) {
    process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  } else {
    emitHuman(
      `[${SKILL_SLUG}] foundryOpenZeppelinConfigReady=${foundryOpenZeppelinConfigReady} targetFilesFound=${targetFilesFound} pinnedPragmaSafeErc20Ownable2StepTransientGuard=${pinnedPragmaSafeErc20Ownable2StepTransientGuard} strictCeiStateUpdateBeforeSafeTransfer=${strictCeiStateUpdateBeforeSafeTransfer} customErrorsAndIndexedDealEvents=${customErrorsAndIndexedDealEvents} noUncheckedIerc20TransferInSolidityKitHygiene=${noUncheckedIerc20TransferInSolidityKitHygiene} strictPassed=${strictPassed}`,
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
