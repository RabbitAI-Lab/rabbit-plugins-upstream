#!/usr/bin/env node
// check-azure.mjs — Bespoke workspace & architecture diagnostic inspector for `azure` (Azure)
// Stack: Azure Bicep / Entra Managed Identity, Key Vault RBAC & Container Apps
// Repository Baseline Suite: BackerShow94/azure-devops-container-kit (edition 441b8c279cc1)
import fs from 'node:fs';
import path from 'node:path';
import minimist from 'minimist';

const SKILL_SLUG = "azure";
const SKILL_TITLE = "Azure";
const STACK_LABEL = "Azure Bicep / Entra Managed Identity, Key Vault RBAC & Container Apps";
const SCRIPT_NAME = "check-azure.mjs";
const REPO_BASELINE_SUITE = "BackerShow94/azure-devops-container-kit#azure@441b8c279cc1";
const REFERENCE_TARGET_FILE = "infra/azure/container-app-env.bicep";
const MAX_READ_BYTES = 256 * 1024;
const SKIP_DIRS = new Set(['node_modules', '.git', 'target', '.venv', 'venv', 'dist', 'build', '.next']);

const CONFIG_CANDIDATES = ["infra/azure/container-app-env.bicep", "main.bicep", "bicepconfig.json"];
const SEARCH_DIRS = ["infra/azure", "infra", "bicep", "."];
const TARGET_EXTENSIONS = [".bicep"];

const CONFIG_MARKER_RE = /targetScope|Microsoft\.KeyVault|Microsoft\.App\/containerApps/m;
const USER_ASSIGNED_IDENTITY_AND_SCOPED_RBAC_RE = /Microsoft\.ManagedIdentity\/userAssignedIdentities@[\s\S]*?Microsoft\.Authorization\/roleAssignments@[\s\S]*?scope:\s*keyVault/;
const HARDENED_KEY_VAULT_RBAC_AND_PURGE_PROTECTION_RE = /\benableRbacAuthorization:\s*true\b[\s\S]*?\benableSoftDelete:\s*true\b[\s\S]*?\benablePurgeProtection:\s*true\b[\s\S]*?\bpublicNetworkAccess:\s*'Disabled'/;
const INTERNAL_VNET_CONTAINER_APP_WITH_KEY_VAULT_SECRET_REF_RE = /\binternal:\s*true\b[\s\S]*?\bkeyVaultUrl:\s*dbSecretUri\b[\s\S]*?\bidentity:\s*workloadIdentity\.id\b/;
const NO_PUBLIC_KEY_VAULT_OR_ACCESS_POLICIES_HYGIENE_ANTI_RE = /\bpublicNetworkAccess\s*:\s*'Enabled'|\benableRbacAuthorization\s*:\s*false\b/;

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
  const azureBicepConfigReady = configsFound.length > 0 && CONFIG_MARKER_RE.test(combinedConfigText);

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

  const userAssignedIdentityAndScopedRbacFiles = [];
  const hardenedKeyVaultRbacAndPurgeProtectionFiles = [];
  const internalVnetContainerAppWithKeyVaultSecretRefFiles = [];
  const antiPatternViolations = [];

  for (const file of targetFiles) {
    const res = readFileBounded(realCwd, file.full);
    if (!res.exists || res.error) continue;
    if (USER_ASSIGNED_IDENTITY_AND_SCOPED_RBAC_RE.test(res.text)) {
      userAssignedIdentityAndScopedRbacFiles.push(file.rel);
    }
    if (HARDENED_KEY_VAULT_RBAC_AND_PURGE_PROTECTION_RE.test(res.text)) {
      hardenedKeyVaultRbacAndPurgeProtectionFiles.push(file.rel);
    }
    if (INTERNAL_VNET_CONTAINER_APP_WITH_KEY_VAULT_SECRET_REF_RE.test(res.text)) {
      internalVnetContainerAppWithKeyVaultSecretRefFiles.push(file.rel);
    }
    if (NO_PUBLIC_KEY_VAULT_OR_ACCESS_POLICIES_HYGIENE_ANTI_RE.test(res.text)) {
      antiPatternViolations.push(file.rel);
    }
  }

  const userAssignedIdentityAndScopedRbac = userAssignedIdentityAndScopedRbacFiles.length > 0;
  const hardenedKeyVaultRbacAndPurgeProtection = hardenedKeyVaultRbacAndPurgeProtectionFiles.length > 0;
  const internalVnetContainerAppWithKeyVaultSecretRef = internalVnetContainerAppWithKeyVaultSecretRefFiles.length > 0;
  const noPublicKeyVaultOrAccessPoliciesHygiene = antiPatternViolations.length === 0;

  const recommendations = [];
  if (!azureBicepConfigReady) {
    recommendations.push("Provide Azure Bicep templates (*.bicep) and bicepconfig.json with core analyzers enabled.");
  }
  if (!targetFilesFound) {
    recommendations.push("Add Azure implementation files (*.bicep) under infra/azure/, infra/, bicep/ (e.g. infra/azure/container-app-env.bicep).");
  } else {
    if (!userAssignedIdentityAndScopedRbac) {
      recommendations.push("All Azure workloads authenticate with User-Assigned Managed Identities and narrow resource-scoped RBAC roles rather than static keys.");
    }
    if (!hardenedKeyVaultRbacAndPurgeProtection) {
      recommendations.push("Key Vault declarations enable enableRbacAuthorization, enableSoftDelete, enablePurgeProtection, and disabled public network access.");
    }
    if (!internalVnetContainerAppWithKeyVaultSecretRef) {
      recommendations.push("az bicep build and az bicep lint pass cleanly with pinned provider API versions and governance tags on every resource.");
    }
  }
  if (!noPublicKeyVaultOrAccessPoliciesHygiene) {
    recommendations.push(`${"Enforce enableRbacAuthorization: true and publicNetworkAccess: 'Disabled' on Azure Key Vault resources."} (violations in: ${antiPatternViolations.join(', ')})`);
  }

  const strictFail =
    !azureBicepConfigReady ||
    !targetFilesFound ||
    !userAssignedIdentityAndScopedRbac ||
    !hardenedKeyVaultRbacAndPurgeProtection ||
    !internalVnetContainerAppWithKeyVaultSecretRef ||
    !noPublicKeyVaultOrAccessPoliciesHygiene;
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
        azureBicepConfigReady,
        targetFilesFound,
        userAssignedIdentityAndScopedRbac,
        hardenedKeyVaultRbacAndPurgeProtection,
        internalVnetContainerAppWithKeyVaultSecretRef,
        noPublicKeyVaultOrAccessPoliciesHygiene,
        strictPassed,
      },
      invariantRules: [
        { gate: "userAssignedIdentityAndScopedRbac", label: "User-Assigned Managed Identity (Microsoft.ManagedIdentity/userAssignedIdentities) with Key Vault scoped roleAssignments", matchedFiles: userAssignedIdentityAndScopedRbacFiles },
        { gate: "hardenedKeyVaultRbacAndPurgeProtection", label: "Key Vault with enableRbacAuthorization: true, enableSoftDelete: true, enablePurgeProtection: true, and publicNetworkAccess: 'Disabled'", matchedFiles: hardenedKeyVaultRbacAndPurgeProtectionFiles },
        { gate: "internalVnetContainerAppWithKeyVaultSecretRef", label: "Zone-redundant internal Container Apps environment referencing Key Vault secrets via workloadIdentity.id", matchedFiles: internalVnetContainerAppWithKeyVaultSecretRefFiles },
      ],
      antiPatternGuard: {
        gate: "noPublicKeyVaultOrAccessPoliciesHygiene",
        label: "No publicNetworkAccess: 'Enabled' or legacy accessPolicies on Azure Key Vaults",
        violations: antiPatternViolations,
      },
      recommendations,
    };
    process.stdout.write(`${JSON.stringify(schemaReport, null, 2)}\n`);
    return;
  }

  const report = {
    skill: SKILL_SLUG,
    azureBicepConfigReady,
    targetFilesFound,
    userAssignedIdentityAndScopedRbac,
    hardenedKeyVaultRbacAndPurgeProtection,
    internalVnetContainerAppWithKeyVaultSecretRef,
    noPublicKeyVaultOrAccessPoliciesHygiene,
    strictPassed,
    configsFound,
    targetFileCount: targetFiles.length,
    recommendations,
  };

  if (opts.json) {
    process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  } else {
    emitHuman(
      `[${SKILL_SLUG}] azureBicepConfigReady=${azureBicepConfigReady} targetFilesFound=${targetFilesFound} userAssignedIdentityAndScopedRbac=${userAssignedIdentityAndScopedRbac} hardenedKeyVaultRbacAndPurgeProtection=${hardenedKeyVaultRbacAndPurgeProtection} internalVnetContainerAppWithKeyVaultSecretRef=${internalVnetContainerAppWithKeyVaultSecretRef} noPublicKeyVaultOrAccessPoliciesHygiene=${noPublicKeyVaultOrAccessPoliciesHygiene} strictPassed=${strictPassed}`,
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
