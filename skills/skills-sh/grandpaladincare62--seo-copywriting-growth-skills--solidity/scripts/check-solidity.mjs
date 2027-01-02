#!/usr/bin/env node
// check-solidity.mjs — Bespoke workspace & architecture diagnostic inspector for `solidity` (Solidity)
// Stack: Solidity 0.8.28 / CEI Reentrancy Hardening, EIP-712 Permits, Custom Errors & Pull Payments
// Repository Baseline Suite: grandpaladincare62/seo-copywriting-growth-skills (edition 741e68c77e50)
import fs from 'node:fs';
import path from 'node:path';
import minimist from 'minimist';

const SKILL_SLUG = "solidity";
const SKILL_TITLE = "Solidity";
const STACK_LABEL = "Solidity 0.8.28 / CEI Reentrancy Hardening, EIP-712 Permits, Custom Errors & Pull Payments";
const SCRIPT_NAME = "check-solidity.mjs";
const REPO_BASELINE_SUITE = "grandpaladincare62/seo-copywriting-growth-skills#solidity@741e68c77e50";
const REFERENCE_TARGET_FILE = "contracts/EscrowMilestoneSettlement.sol";
const MAX_READ_BYTES = 256 * 1024;
const SKIP_DIRS = new Set(['node_modules', '.git', 'target', '.venv', 'venv', 'dist', 'build', '.next']);

const CONFIG_CANDIDATES = ["foundry.toml", "remappings.txt", "hardhat.config.ts"];
const SEARCH_DIRS = ["contracts", "src"];
const TARGET_EXTENSIONS = [".sol"];

const CONFIG_MARKER_RE = /solc|optimizer|fuzz/m;
const PINNED_PRAGMA_AND_FORK_SAFE_DOMAIN_SEPARATOR_RE = /pragma\s+solidity\s+0\.8\.28\s*;[\s\S]*?\bfunction\s+DOMAIN_SEPARATOR\s*\(\s*\)[\s\S]*?\bblock\.chainid\s*==\s*cachedChainId\b/;
const SECP256K1_HALF_MALLEABILITY_AND_NONCE_GUARD_RE = /\bSECP256K1N_HALF\b[\s\S]*?\bnonces\[arbiter\]\+\+[\s\S]*?\brecovered\s*==\s*address\s*\(\s*0\s*\)/;
const PULL_PAYMENT_CEI_WITHDRAW_RE = /\bclaimable\[msg\.sender\]\s*=\s*0\s*;[\s\S]*?\btotalClaimable\s*-=\s*amount\s*;[\s\S]*?\.call\{value:\s*amount\}\s*\(\s*\"\"\s*\)/;
const NO_FLOATING_PRAGMA_OR_TRANSFER2300_GAS_HYGIENE_ANTI_RE = /pragma\s+solidity\s*[\^><~]|\.(?:transfer|send)\s*\(\s*amount\s*\)/;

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
  const foundrySolidityConfigReady = configsFound.length > 0 && CONFIG_MARKER_RE.test(combinedConfigText);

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

  const pinnedPragmaAndForkSafeDomainSeparatorFiles = [];
  const secp256k1HalfMalleabilityAndNonceGuardFiles = [];
  const pullPaymentCeiWithdrawFiles = [];
  const antiPatternViolations = [];

  for (const file of targetFiles) {
    const res = readFileBounded(realCwd, file.full);
    if (!res.exists || res.error) continue;
    if (PINNED_PRAGMA_AND_FORK_SAFE_DOMAIN_SEPARATOR_RE.test(res.text)) {
      pinnedPragmaAndForkSafeDomainSeparatorFiles.push(file.rel);
    }
    if (SECP256K1_HALF_MALLEABILITY_AND_NONCE_GUARD_RE.test(res.text)) {
      secp256k1HalfMalleabilityAndNonceGuardFiles.push(file.rel);
    }
    if (PULL_PAYMENT_CEI_WITHDRAW_RE.test(res.text)) {
      pullPaymentCeiWithdrawFiles.push(file.rel);
    }
    if (NO_FLOATING_PRAGMA_OR_TRANSFER2300_GAS_HYGIENE_ANTI_RE.test(res.text)) {
      antiPatternViolations.push(file.rel);
    }
  }

  const pinnedPragmaAndForkSafeDomainSeparator = pinnedPragmaAndForkSafeDomainSeparatorFiles.length > 0;
  const secp256k1HalfMalleabilityAndNonceGuard = secp256k1HalfMalleabilityAndNonceGuardFiles.length > 0;
  const pullPaymentCeiWithdraw = pullPaymentCeiWithdrawFiles.length > 0;
  const noFloatingPragmaOrTransfer2300GasHygiene = antiPatternViolations.length === 0;

  const recommendations = [];
  if (!foundrySolidityConfigReady) {
    recommendations.push("Configure foundry.toml with pinned solc_version = \"0.8.28\", optimizer, and [fuzz] settings.");
  }
  if (!targetFilesFound) {
    recommendations.push("Add Solidity implementation files (*.sol) under contracts/, src/ (e.g. contracts/EscrowMilestoneSettlement.sol).");
  } else {
    if (!pinnedPragmaAndForkSafeDomainSeparator) {
      recommendations.push("Exact pragma (pragma solidity 0.8.28;) is pinned with zero floating version carets.");
    }
    if (!secp256k1HalfMalleabilityAndNonceGuard) {
      recommendations.push("DOMAIN_SEPARATOR() binds block.chainid and address(this) and dynamically recomputes after chain forks.");
    }
    if (!pullPaymentCeiWithdraw) {
      recommendations.push("Every ecrecover path validates v, lower-half s <= SECP256K1N_HALF, non-zero signer, deadline, and monotonic nonce increment.");
    }
  }
  if (!noFloatingPragmaOrTransfer2300GasHygiene) {
    recommendations.push(`${"Pin pragma solidity 0.8.28 and use pull-payment CEI with .call{value: amount}(\"\") instead of .transfer()."} (violations in: ${antiPatternViolations.join(', ')})`);
  }

  const strictFail =
    !foundrySolidityConfigReady ||
    !targetFilesFound ||
    !pinnedPragmaAndForkSafeDomainSeparator ||
    !secp256k1HalfMalleabilityAndNonceGuard ||
    !pullPaymentCeiWithdraw ||
    !noFloatingPragmaOrTransfer2300GasHygiene;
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
        foundrySolidityConfigReady,
        targetFilesFound,
        pinnedPragmaAndForkSafeDomainSeparator,
        secp256k1HalfMalleabilityAndNonceGuard,
        pullPaymentCeiWithdraw,
        noFloatingPragmaOrTransfer2300GasHygiene,
        strictPassed,
      },
      invariantRules: [
        { gate: "pinnedPragmaAndForkSafeDomainSeparator", label: "Pinned pragma solidity 0.8.28 and chain-split-safe EIP-712 DOMAIN_SEPARATOR() checking block.chainid == cachedChainId", matchedFiles: pinnedPragmaAndForkSafeDomainSeparatorFiles },
        { gate: "secp256k1HalfMalleabilityAndNonceGuard", label: "EIP-712 signature check enforcing uint256(s) <= SECP256K1N_HALF, v in {27, 28}, nonces[arbiter]++, and recovered != address(0)", matchedFiles: secp256k1HalfMalleabilityAndNonceGuardFiles },
        { gate: "pullPaymentCeiWithdraw", label: "Pull-payment withdraw zeroing claimable[msg.sender] = 0 and decrementing totalClaimable before .call{value: amount}(\"\")", matchedFiles: pullPaymentCeiWithdrawFiles },
      ],
      antiPatternGuard: {
        gate: "noFloatingPragmaOrTransfer2300GasHygiene",
        label: "No floating ^0.8.0 pragma or deprecated .transfer(amount) / .send(amount) 2300-gas stipends",
        violations: antiPatternViolations,
      },
      recommendations,
    };
    process.stdout.write(`${JSON.stringify(schemaReport, null, 2)}\n`);
    return;
  }

  const report = {
    skill: SKILL_SLUG,
    foundrySolidityConfigReady,
    targetFilesFound,
    pinnedPragmaAndForkSafeDomainSeparator,
    secp256k1HalfMalleabilityAndNonceGuard,
    pullPaymentCeiWithdraw,
    noFloatingPragmaOrTransfer2300GasHygiene,
    strictPassed,
    configsFound,
    targetFileCount: targetFiles.length,
    recommendations,
  };

  if (opts.json) {
    process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  } else {
    emitHuman(
      `[${SKILL_SLUG}] foundrySolidityConfigReady=${foundrySolidityConfigReady} targetFilesFound=${targetFilesFound} pinnedPragmaAndForkSafeDomainSeparator=${pinnedPragmaAndForkSafeDomainSeparator} secp256k1HalfMalleabilityAndNonceGuard=${secp256k1HalfMalleabilityAndNonceGuard} pullPaymentCeiWithdraw=${pullPaymentCeiWithdraw} noFloatingPragmaOrTransfer2300GasHygiene=${noFloatingPragmaOrTransfer2300GasHygiene} strictPassed=${strictPassed}`,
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
