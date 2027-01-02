#!/usr/bin/env node
// check-sql.mjs — Bespoke workspace & architecture diagnostic inspector for `sql` (SQL)
// Stack: PostgreSQL SQL / Keyset Seek Pagination, FOR UPDATE SKIP LOCKED & Window Analytics
// Repository Baseline Suite: Pentagonfliorder/drizzle-supabase-postgres-skills (edition 2cda30f28096)
import fs from 'node:fs';
import path from 'node:path';
import minimist from 'minimist';

const SKILL_SLUG = "sql";
const SKILL_TITLE = "SQL";
const STACK_LABEL = "PostgreSQL SQL / Keyset Seek Pagination, FOR UPDATE SKIP LOCKED & Window Analytics";
const SCRIPT_NAME = "check-sql.mjs";
const REPO_BASELINE_SUITE = "Pentagonfliorder/drizzle-supabase-postgres-skills#sql@2cda30f28096";
const REFERENCE_TARGET_FILE = "db/postgres/keyset_and_outbox.sql";
const MAX_READ_BYTES = 256 * 1024;
const SKIP_DIRS = new Set(['node_modules', '.git', 'target', '.venv', 'venv', 'dist', 'build', '.next']);

const CONFIG_CANDIDATES = ["db/postgres/keyset_and_outbox.sql", "schema.sql", "package.json"];
const SEARCH_DIRS = ["db/postgres", "db", "migrations", "."];
const TARGET_EXTENSIONS = [".sql"];

const CONFIG_MARKER_RE = /CREATE\s+INDEX\s+CONCURRENTLY|FOR\s+UPDATE\s+SKIP\s+LOCKED|lock_timeout/m;
const LOCK_TIMEOUT_AND_CONCURRENT_COVERING_INDEX_RE = /SET\s+lock_timeout\s*=\s*'2s'\s*;[\s\S]*?CREATE\s+INDEX\s+CONCURRENTLY\s+IF\s+NOT\s+EXISTS[\s\S]*?\bINCLUDE\s*\(/;
const COMPOSITE_KEYSET_PAGINATION_QUERY_RE = /\(\s*created_at\s*,\s*id\s*\)\s*<\s*\(\s*\$2::timestamptz\s*,\s*\$3::uuid\s*\)[\s\S]*?LIMIT\s+LEAST\s*\(\s*GREATEST\s*\(\s*\$4::int\s*,\s*1\s*\)\s*,\s*100\s*\)/;
const FOR_UPDATE_SKIP_LOCKED_OUTBOX_AND_WINDOW_ANALYTICS_RE = /FOR\s+UPDATE\s+SKIP\s+LOCKED[\s\S]*?RETURNING\s+e\.id[\s\S]*?RANGE\s+BETWEEN\s+INTERVAL\s+'6 days'\s+PRECEDING\s+AND\s+CURRENT\s+ROW/;
const NO_DEEP_OFFSET_PAGINATION_IN_SQL_HYGIENE_ANTI_RE = /\bOFFSET\s+\$\d+/;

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
  const postgresSqlManifestReady = configsFound.length > 0 && CONFIG_MARKER_RE.test(combinedConfigText);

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

  const lockTimeoutAndConcurrentCoveringIndexFiles = [];
  const compositeKeysetPaginationQueryFiles = [];
  const forUpdateSkipLockedOutboxAndWindowAnalyticsFiles = [];
  const antiPatternViolations = [];

  for (const file of targetFiles) {
    const res = readFileBounded(realCwd, file.full);
    if (!res.exists || res.error) continue;
    if (LOCK_TIMEOUT_AND_CONCURRENT_COVERING_INDEX_RE.test(res.text)) {
      lockTimeoutAndConcurrentCoveringIndexFiles.push(file.rel);
    }
    if (COMPOSITE_KEYSET_PAGINATION_QUERY_RE.test(res.text)) {
      compositeKeysetPaginationQueryFiles.push(file.rel);
    }
    if (FOR_UPDATE_SKIP_LOCKED_OUTBOX_AND_WINDOW_ANALYTICS_RE.test(res.text)) {
      forUpdateSkipLockedOutboxAndWindowAnalyticsFiles.push(file.rel);
    }
    if (NO_DEEP_OFFSET_PAGINATION_IN_SQL_HYGIENE_ANTI_RE.test(res.text)) {
      antiPatternViolations.push(file.rel);
    }
  }

  const lockTimeoutAndConcurrentCoveringIndex = lockTimeoutAndConcurrentCoveringIndexFiles.length > 0;
  const compositeKeysetPaginationQuery = compositeKeysetPaginationQueryFiles.length > 0;
  const forUpdateSkipLockedOutboxAndWindowAnalytics = forUpdateSkipLockedOutboxAndWindowAnalyticsFiles.length > 0;
  const noDeepOffsetPaginationInSqlHygiene = antiPatternViolations.length === 0;

  const recommendations = [];
  if (!postgresSqlManifestReady) {
    recommendations.push("Provide PostgreSQL migration/query SQL files under db/postgres/ or migrations/.");
  }
  if (!targetFilesFound) {
    recommendations.push("Add SQL implementation files (*.sql) under db/postgres/, db/, migrations/ (e.g. db/postgres/keyset_and_outbox.sql).");
  } else {
    if (!lockTimeoutAndConcurrentCoveringIndex) {
      recommendations.push("All list endpoints use composite keyset pagination ((created_at, id) < ($2, $3)) with bounded LIMIT instead of deep OFFSET.");
    }
    if (!compositeKeysetPaginationQuery) {
      recommendations.push("Queue and outbox claim queries use FOR UPDATE SKIP LOCKED inside a single CTE ... UPDATE ... RETURNING statement.");
    }
    if (!forUpdateSkipLockedOutboxAndWindowAnalytics) {
      recommendations.push("Production index DDL uses CREATE INDEX CONCURRENTLY preceded by an explicit SET lock_timeout guard.");
    }
  }
  if (!noDeepOffsetPaginationInSqlHygiene) {
    recommendations.push(`${"Replace OFFSET pagination with composite keyset seek predicates ((created_at, id) < ($2, $3))."} (violations in: ${antiPatternViolations.join(', ')})`);
  }

  const strictFail =
    !postgresSqlManifestReady ||
    !targetFilesFound ||
    !lockTimeoutAndConcurrentCoveringIndex ||
    !compositeKeysetPaginationQuery ||
    !forUpdateSkipLockedOutboxAndWindowAnalytics ||
    !noDeepOffsetPaginationInSqlHygiene;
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
        postgresSqlManifestReady,
        targetFilesFound,
        lockTimeoutAndConcurrentCoveringIndex,
        compositeKeysetPaginationQuery,
        forUpdateSkipLockedOutboxAndWindowAnalytics,
        noDeepOffsetPaginationInSqlHygiene,
        strictPassed,
      },
      invariantRules: [
        { gate: "lockTimeoutAndConcurrentCoveringIndex", label: "SET lock_timeout = '2s' preceding CREATE INDEX CONCURRENTLY IF NOT EXISTS with INCLUDE and partial WHERE clause", matchedFiles: lockTimeoutAndConcurrentCoveringIndexFiles },
        { gate: "compositeKeysetPaginationQuery", label: "Composite tuple keyset seek predicate (created_at, id) < ($2::timestamptz, $3::uuid) with bounded LIMIT LEAST(..., 100)", matchedFiles: compositeKeysetPaginationQueryFiles },
        { gate: "forUpdateSkipLockedOutboxAndWindowAnalytics", label: "Single-statement CTE outbox claim using FOR UPDATE SKIP LOCKED + UPDATE ... RETURNING and SUM(...) OVER window frame", matchedFiles: forUpdateSkipLockedOutboxAndWindowAnalyticsFiles },
      ],
      antiPatternGuard: {
        gate: "noDeepOffsetPaginationInSqlHygiene",
        label: "Zero deep OFFSET pagination clauses in production PostgreSQL list queries",
        violations: antiPatternViolations,
      },
      recommendations,
    };
    process.stdout.write(`${JSON.stringify(schemaReport, null, 2)}\n`);
    return;
  }

  const report = {
    skill: SKILL_SLUG,
    postgresSqlManifestReady,
    targetFilesFound,
    lockTimeoutAndConcurrentCoveringIndex,
    compositeKeysetPaginationQuery,
    forUpdateSkipLockedOutboxAndWindowAnalytics,
    noDeepOffsetPaginationInSqlHygiene,
    strictPassed,
    configsFound,
    targetFileCount: targetFiles.length,
    recommendations,
  };

  if (opts.json) {
    process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  } else {
    emitHuman(
      `[${SKILL_SLUG}] postgresSqlManifestReady=${postgresSqlManifestReady} targetFilesFound=${targetFilesFound} lockTimeoutAndConcurrentCoveringIndex=${lockTimeoutAndConcurrentCoveringIndex} compositeKeysetPaginationQuery=${compositeKeysetPaginationQuery} forUpdateSkipLockedOutboxAndWindowAnalytics=${forUpdateSkipLockedOutboxAndWindowAnalytics} noDeepOffsetPaginationInSqlHygiene=${noDeepOffsetPaginationInSqlHygiene} strictPassed=${strictPassed}`,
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
