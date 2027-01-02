#!/usr/bin/env node
// check-supabase-kit.mjs — Bespoke workspace & architecture diagnostic inspector for `supabase-kit` (Supabase Kit)
// Stack: PostgreSQL / Supabase RLS, (SELECT auth.uid()) InitPlan & Pinned Security Definer
// Repository Baseline Suite: Pentagonfliorder/drizzle-supabase-postgres-skills (edition 7ef070808c46)
import fs from 'node:fs';
import path from 'node:path';
import minimist from 'minimist';

const SKILL_SLUG = "supabase-kit";
const SKILL_TITLE = "Supabase Kit";
const STACK_LABEL = "PostgreSQL / Supabase RLS, (SELECT auth.uid()) InitPlan & Pinned Security Definer";
const SCRIPT_NAME = "check-supabase-kit.mjs";
const REPO_BASELINE_SUITE = "Pentagonfliorder/drizzle-supabase-postgres-skills#supabase-kit@7ef070808c46";
const REFERENCE_TARGET_FILE = "supabase/migrations/20261227_tenant_rls_policies.sql";
const MAX_READ_BYTES = 256 * 1024;
const SKIP_DIRS = new Set(['node_modules', '.git', 'target', '.venv', 'venv', 'dist', 'build', '.next']);

const CONFIG_CANDIDATES = ["supabase/config.toml", "supabase/migrations/20261227_tenant_rls_policies.sql", "package.json"];
const SEARCH_DIRS = ["supabase/migrations", "supabase", "migrations", "db"];
const TARGET_EXTENSIONS = [".sql"];

const CONFIG_MARKER_RE = /ENABLE\s+ROW\s+LEVEL\s+SECURITY|project_id|\[api\]/m;
const ENABLE_AND_FORCE_ROW_LEVEL_SECURITY_WITH_INDEXES_RE = /CREATE\s+INDEX\s+IF\s+NOT\s+EXISTS\s+idx_memberships_user_tenant[\s\S]*?ENABLE\s+ROW\s+LEVEL\s+SECURITY\s*;\s*\n\s*ALTER\s+TABLE\s+public\.tenant_memberships\s+FORCE\s+ROW\s+LEVEL\s+SECURITY\s*;/;
const SECURITY_DEFINER_PINNED_SEARCH_PATH_AND_REVOKE_ANON_RE = /\bSECURITY\s+DEFINER\s*\n\s*SET\s+search_path\s*=\s*''[\s\S]*?\(\s*SELECT\s+auth\.uid\(\)\s*\)[\s\S]*?REVOKE\s+ALL\s+ON\s+FUNCTION\s+public\.is_tenant_member\(uuid\)\s+FROM\s+PUBLIC,\s*anon\s*;/;
const PER_COMMAND_AUTHENTICATED_POLICIES_WITH_CHECK_RE = /FOR\s+SELECT\s+TO\s+authenticated[\s\S]*?FOR\s+INSERT\s+TO\s+authenticated\s*\n\s*WITH\s+CHECK[\s\S]*?FOR\s+UPDATE\s+TO\s+authenticated/;
const NO_UNPINNED_SECURITY_DEFINER_OR_BARE_AUTH_UID_IN_RLS_HYGIENE_ANTI_RE = /FOR\s+(?:ALL|INSERT|UPDATE|DELETE)\s+TO\s+anon\s+USING\s*\(\s*true\s*\)/;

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
  const supabaseConfigAndMigrationReady = configsFound.length > 0 && CONFIG_MARKER_RE.test(combinedConfigText);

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

  const enableAndForceRowLevelSecurityWithIndexesFiles = [];
  const securityDefinerPinnedSearchPathAndRevokeAnonFiles = [];
  const perCommandAuthenticatedPoliciesWithCheckFiles = [];
  const antiPatternViolations = [];

  for (const file of targetFiles) {
    const res = readFileBounded(realCwd, file.full);
    if (!res.exists || res.error) continue;
    if (ENABLE_AND_FORCE_ROW_LEVEL_SECURITY_WITH_INDEXES_RE.test(res.text)) {
      enableAndForceRowLevelSecurityWithIndexesFiles.push(file.rel);
    }
    if (SECURITY_DEFINER_PINNED_SEARCH_PATH_AND_REVOKE_ANON_RE.test(res.text)) {
      securityDefinerPinnedSearchPathAndRevokeAnonFiles.push(file.rel);
    }
    if (PER_COMMAND_AUTHENTICATED_POLICIES_WITH_CHECK_RE.test(res.text)) {
      perCommandAuthenticatedPoliciesWithCheckFiles.push(file.rel);
    }
    if (NO_UNPINNED_SECURITY_DEFINER_OR_BARE_AUTH_UID_IN_RLS_HYGIENE_ANTI_RE.test(res.text)) {
      antiPatternViolations.push(file.rel);
    }
  }

  const enableAndForceRowLevelSecurityWithIndexes = enableAndForceRowLevelSecurityWithIndexesFiles.length > 0;
  const securityDefinerPinnedSearchPathAndRevokeAnon = securityDefinerPinnedSearchPathAndRevokeAnonFiles.length > 0;
  const perCommandAuthenticatedPoliciesWithCheck = perCommandAuthenticatedPoliciesWithCheckFiles.length > 0;
  const noUnpinnedSecurityDefinerOrBareAuthUidInRlsHygiene = antiPatternViolations.length === 0;

  const recommendations = [];
  if (!supabaseConfigAndMigrationReady) {
    recommendations.push("Provide supabase/config.toml and RLS migration SQL files under supabase/migrations/.");
  }
  if (!targetFilesFound) {
    recommendations.push("Add Supabase Kit implementation files (*.sql) under supabase/migrations/, supabase/, migrations/ (e.g. supabase/migrations/20261227_tenant_rls_policies.sql).");
  } else {
    if (!enableAndForceRowLevelSecurityWithIndexes) {
      recommendations.push("Every tenant table enables ENABLE ROW LEVEL SECURITY and FORCE ROW LEVEL SECURITY with explicit per-command policies scoped TO authenticated.");
    }
    if (!securityDefinerPinnedSearchPathAndRevokeAnon) {
      recommendations.push("All auth.uid() checks wrap in (SELECT auth.uid()) initPlans and SECURITY DEFINER helpers pin SET search_path = '' with REVOKE ... FROM PUBLIC, anon.");
    }
    if (!perCommandAuthenticatedPoliciesWithCheck) {
      recommendations.push("Composite indexes back every policy lookup column ((user_id, tenant_id) and (tenant_id, updated_at DESC)).");
    }
  }
  if (!noUnpinnedSecurityDefinerOrBareAuthUidInRlsHygiene) {
    recommendations.push(`${"Scope tenant policies TO authenticated, wrap (SELECT auth.uid()) in an initPlan, and pin SET search_path = '' on SECURITY DEFINER functions."} (violations in: ${antiPatternViolations.join(', ')})`);
  }

  const strictFail =
    !supabaseConfigAndMigrationReady ||
    !targetFilesFound ||
    !enableAndForceRowLevelSecurityWithIndexes ||
    !securityDefinerPinnedSearchPathAndRevokeAnon ||
    !perCommandAuthenticatedPoliciesWithCheck ||
    !noUnpinnedSecurityDefinerOrBareAuthUidInRlsHygiene;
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
        supabaseConfigAndMigrationReady,
        targetFilesFound,
        enableAndForceRowLevelSecurityWithIndexes,
        securityDefinerPinnedSearchPathAndRevokeAnon,
        perCommandAuthenticatedPoliciesWithCheck,
        noUnpinnedSecurityDefinerOrBareAuthUidInRlsHygiene,
        strictPassed,
      },
      invariantRules: [
        { gate: "enableAndForceRowLevelSecurityWithIndexes", label: "Composite lookup indexes ((user_id, tenant_id), (tenant_id, updated_at DESC)) and both ENABLE ROW LEVEL SECURITY + FORCE ROW LEVEL SECURITY", matchedFiles: enableAndForceRowLevelSecurityWithIndexesFiles },
        { gate: "securityDefinerPinnedSearchPathAndRevokeAnon", label: "SECURITY DEFINER helper pinning SET search_path = '' with (SELECT auth.uid()) initPlan and REVOKE ALL ... FROM PUBLIC, anon", matchedFiles: securityDefinerPinnedSearchPathAndRevokeAnonFiles },
        { gate: "perCommandAuthenticatedPoliciesWithCheck", label: "Explicit FOR SELECT / FOR INSERT / FOR UPDATE policies scoped TO authenticated with USING and WITH CHECK clauses", matchedFiles: perCommandAuthenticatedPoliciesWithCheckFiles },
      ],
      antiPatternGuard: {
        gate: "noUnpinnedSecurityDefinerOrBareAuthUidInRlsHygiene",
        label: "No USING (true) permissive policies or SECURITY DEFINER functions missing SET search_path = ''",
        violations: antiPatternViolations,
      },
      recommendations,
    };
    process.stdout.write(`${JSON.stringify(schemaReport, null, 2)}\n`);
    return;
  }

  const report = {
    skill: SKILL_SLUG,
    supabaseConfigAndMigrationReady,
    targetFilesFound,
    enableAndForceRowLevelSecurityWithIndexes,
    securityDefinerPinnedSearchPathAndRevokeAnon,
    perCommandAuthenticatedPoliciesWithCheck,
    noUnpinnedSecurityDefinerOrBareAuthUidInRlsHygiene,
    strictPassed,
    configsFound,
    targetFileCount: targetFiles.length,
    recommendations,
  };

  if (opts.json) {
    process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  } else {
    emitHuman(
      `[${SKILL_SLUG}] supabaseConfigAndMigrationReady=${supabaseConfigAndMigrationReady} targetFilesFound=${targetFilesFound} enableAndForceRowLevelSecurityWithIndexes=${enableAndForceRowLevelSecurityWithIndexes} securityDefinerPinnedSearchPathAndRevokeAnon=${securityDefinerPinnedSearchPathAndRevokeAnon} perCommandAuthenticatedPoliciesWithCheck=${perCommandAuthenticatedPoliciesWithCheck} noUnpinnedSecurityDefinerOrBareAuthUidInRlsHygiene=${noUnpinnedSecurityDefinerOrBareAuthUidInRlsHygiene} strictPassed=${strictPassed}`,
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
