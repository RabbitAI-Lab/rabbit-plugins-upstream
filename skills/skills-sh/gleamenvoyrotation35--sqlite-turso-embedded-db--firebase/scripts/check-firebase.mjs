#!/usr/bin/env node
// check-firebase.mjs — Bespoke workspace & architecture diagnostic inspector for `firebase` (Firebase)
// Stack: Firestore Rules v2 / Custom Claims, Field-Diff Guards & Default-Deny Authorization
// Repository Baseline Suite: GleamEnvoyRotation35/sqlite-turso-embedded-db (edition 122f8a211d84)
import fs from 'node:fs';
import path from 'node:path';
import minimist from 'minimist';

const SKILL_SLUG = "firebase";
const SKILL_TITLE = "Firebase";
const STACK_LABEL = "Firestore Rules v2 / Custom Claims, Field-Diff Guards & Default-Deny Authorization";
const SCRIPT_NAME = "check-firebase.mjs";
const REPO_BASELINE_SUITE = "GleamEnvoyRotation35/sqlite-turso-embedded-db#firebase@122f8a211d84";
const REFERENCE_TARGET_FILE = "firebase/firestore.rules";
const MAX_READ_BYTES = 256 * 1024;
const SKIP_DIRS = new Set(['node_modules', '.git', 'target', '.venv', 'venv', 'dist', 'build', '.next']);

const CONFIG_CANDIDATES = ["firebase/firestore.rules", "firestore.rules", "firebase.json"];
const SEARCH_DIRS = ["firebase", ".", "rules"];
const TARGET_EXTENSIONS = [".rules"];

const CONFIG_MARKER_RE = /rules_version\s*=\s*'2'|\"firestore\"\s*:/m;
const RULES_VERSION2_AND_VERIFIED_ORG_CLAIM_HELPERS_RE = /rules_version\s*=\s*'2'\s*;[\s\S]*?request\.auth\s*!=\s*null\s*&&\s*request\.auth\.token\.email_verified\s*==\s*true[\s\S]*?request\.auth\.token\.org_id\s*==\s*orgId/;
const HAS_ONLY_SCHEMA_AND_AFFECTED_KEYS_DIFF_GUARD_RE = /\bdata\.keys\(\)\.hasOnly\b[\s\S]*?\brequest\.time\b[\s\S]*?\bresource\.data\.diff\s*\(\s*request\.resource\.data\s*\)\.affectedKeys\(\)/;
const READ_ONLY_AUDIT_LOGS_AND_ROOT_DEFAULT_DENY_RE = /match\s+\/orgs\/\{orgId\}\/auditLogs\/\{logId\}[\s\S]*?allow\s+create,\s*update,\s*delete:\s*if\s+false;[\s\S]*?match\s+\/\{document=\*\*\}\s*\{\s*allow\s+read,\s*write:\s*if\s+false;/;
const NO_OPEN_WILDCARD_ALLOW_READ_WRITE_TRUE_IN_FIRESTORE_HYGIENE_ANTI_RE = /allow\s+read\s*,\s*write\s*:\s*if\s+true\s*;/;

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
  const firestoreRulesAndConfigReady = configsFound.length > 0 && CONFIG_MARKER_RE.test(combinedConfigText);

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

  const rulesVersion2AndVerifiedOrgClaimHelpersFiles = [];
  const hasOnlySchemaAndAffectedKeysDiffGuardFiles = [];
  const readOnlyAuditLogsAndRootDefaultDenyFiles = [];
  const antiPatternViolations = [];

  for (const file of targetFiles) {
    const res = readFileBounded(realCwd, file.full);
    if (!res.exists || res.error) continue;
    if (RULES_VERSION2_AND_VERIFIED_ORG_CLAIM_HELPERS_RE.test(res.text)) {
      rulesVersion2AndVerifiedOrgClaimHelpersFiles.push(file.rel);
    }
    if (HAS_ONLY_SCHEMA_AND_AFFECTED_KEYS_DIFF_GUARD_RE.test(res.text)) {
      hasOnlySchemaAndAffectedKeysDiffGuardFiles.push(file.rel);
    }
    if (READ_ONLY_AUDIT_LOGS_AND_ROOT_DEFAULT_DENY_RE.test(res.text)) {
      readOnlyAuditLogsAndRootDefaultDenyFiles.push(file.rel);
    }
    if (NO_OPEN_WILDCARD_ALLOW_READ_WRITE_TRUE_IN_FIRESTORE_HYGIENE_ANTI_RE.test(res.text)) {
      antiPatternViolations.push(file.rel);
    }
  }

  const rulesVersion2AndVerifiedOrgClaimHelpers = rulesVersion2AndVerifiedOrgClaimHelpersFiles.length > 0;
  const hasOnlySchemaAndAffectedKeysDiffGuard = hasOnlySchemaAndAffectedKeysDiffGuardFiles.length > 0;
  const readOnlyAuditLogsAndRootDefaultDeny = readOnlyAuditLogsAndRootDefaultDenyFiles.length > 0;
  const noOpenWildcardAllowReadWriteTrueInFirestoreHygiene = antiPatternViolations.length === 0;

  const recommendations = [];
  if (!firestoreRulesAndConfigReady) {
    recommendations.push("Configure firebase.json and firebase/firestore.rules with rules_version = '2'.");
  }
  if (!targetFilesFound) {
    recommendations.push("Add Firebase implementation files (*.rules) under firebase/, workspace root, rules/ (e.g. firebase/firestore.rules).");
  } else {
    if (!rulesVersion2AndVerifiedOrgClaimHelpers) {
      recommendations.push("firestore.rules pins rules_version = '2'; and closes with a root match /{document=**} { allow read, write: if false; } default-deny block.");
    }
    if (!hasOnlySchemaAndAffectedKeysDiffGuard) {
      recommendations.push("Every tenant collection checks request.auth != null, email_verified == true, and signed custom claims (org_id, role).");
    }
    if (!readOnlyAuditLogsAndRootDefaultDeny) {
      recommendations.push("Create and update rules validate exact key allowlists (hasOnly), field types, string lengths, and request.time server timestamps.");
    }
  }
  if (!noOpenWildcardAllowReadWriteTrueInFirestoreHygiene) {
    recommendations.push(`${"Never allow open wildcard read/write in Firestore rules; keep root match /{document=**} set to allow read, write: if false."} (violations in: ${antiPatternViolations.join(', ')})`);
  }

  const strictFail =
    !firestoreRulesAndConfigReady ||
    !targetFilesFound ||
    !rulesVersion2AndVerifiedOrgClaimHelpers ||
    !hasOnlySchemaAndAffectedKeysDiffGuard ||
    !readOnlyAuditLogsAndRootDefaultDeny ||
    !noOpenWildcardAllowReadWriteTrueInFirestoreHygiene;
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
        firestoreRulesAndConfigReady,
        targetFilesFound,
        rulesVersion2AndVerifiedOrgClaimHelpers,
        hasOnlySchemaAndAffectedKeysDiffGuard,
        readOnlyAuditLogsAndRootDefaultDeny,
        noOpenWildcardAllowReadWriteTrueInFirestoreHygiene,
        strictPassed,
      },
      invariantRules: [
        { gate: "rulesVersion2AndVerifiedOrgClaimHelpers", label: "rules_version = '2' with request.auth != null, email_verified == true, and request.auth.token.org_id == orgId", matchedFiles: rulesVersion2AndVerifiedOrgClaimHelpersFiles },
        { gate: "hasOnlySchemaAndAffectedKeysDiffGuard", label: "data.keys().hasOnly([...]) schema validation, request.time check, and resource.data.diff(request.resource.data).affectedKeys()", matchedFiles: hasOnlySchemaAndAffectedKeysDiffGuardFiles },
        { gate: "readOnlyAuditLogsAndRootDefaultDeny", label: "Client-immutable auditLogs (allow create, update, delete: if false) and root match /{document=**} default-deny", matchedFiles: readOnlyAuditLogsAndRootDefaultDenyFiles },
      ],
      antiPatternGuard: {
        gate: "noOpenWildcardAllowReadWriteTrueInFirestoreHygiene",
        label: "Zero match /{document=**} { allow read, write: if true; } open access rules",
        violations: antiPatternViolations,
      },
      recommendations,
    };
    process.stdout.write(`${JSON.stringify(schemaReport, null, 2)}\n`);
    return;
  }

  const report = {
    skill: SKILL_SLUG,
    firestoreRulesAndConfigReady,
    targetFilesFound,
    rulesVersion2AndVerifiedOrgClaimHelpers,
    hasOnlySchemaAndAffectedKeysDiffGuard,
    readOnlyAuditLogsAndRootDefaultDeny,
    noOpenWildcardAllowReadWriteTrueInFirestoreHygiene,
    strictPassed,
    configsFound,
    targetFileCount: targetFiles.length,
    recommendations,
  };

  if (opts.json) {
    process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  } else {
    emitHuman(
      `[${SKILL_SLUG}] firestoreRulesAndConfigReady=${firestoreRulesAndConfigReady} targetFilesFound=${targetFilesFound} rulesVersion2AndVerifiedOrgClaimHelpers=${rulesVersion2AndVerifiedOrgClaimHelpers} hasOnlySchemaAndAffectedKeysDiffGuard=${hasOnlySchemaAndAffectedKeysDiffGuard} readOnlyAuditLogsAndRootDefaultDeny=${readOnlyAuditLogsAndRootDefaultDeny} noOpenWildcardAllowReadWriteTrueInFirestoreHygiene=${noOpenWildcardAllowReadWriteTrueInFirestoreHygiene} strictPassed=${strictPassed}`,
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
