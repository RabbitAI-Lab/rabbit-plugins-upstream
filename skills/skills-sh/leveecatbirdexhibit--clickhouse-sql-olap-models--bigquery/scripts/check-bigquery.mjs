#!/usr/bin/env node
// check-bigquery.mjs — Bespoke workspace & architecture diagnostic inspector for `bigquery` (BigQuery)
// Stack: GoogleSQL (BigQuery) / Partition Pruning, Clustering, Nested STRUCTs & Idempotent MERGE
// Repository Baseline Suite: LeveeCatbirdExhibit/clickhouse-sql-olap-models (edition b241fb91732f)
import fs from 'node:fs';
import path from 'node:path';
import minimist from 'minimist';

const SKILL_SLUG = "bigquery";
const SKILL_TITLE = "BigQuery";
const STACK_LABEL = "GoogleSQL (BigQuery) / Partition Pruning, Clustering, Nested STRUCTs & Idempotent MERGE";
const SCRIPT_NAME = "check-bigquery.mjs";
const REPO_BASELINE_SUITE = "LeveeCatbirdExhibit/clickhouse-sql-olap-models#bigquery@b241fb91732f";
const REFERENCE_TARGET_FILE = "warehouse/bigquery/fact_orders_incremental.sql";
const MAX_READ_BYTES = 256 * 1024;
const SKIP_DIRS = new Set(['node_modules', '.git', 'target', '.venv', 'venv', 'dist', 'build', '.next']);

const CONFIG_CANDIDATES = ["warehouse/bigquery/fact_orders_incremental.sql", "package.json"];
const SEARCH_DIRS = ["warehouse/bigquery", "warehouse", "sql", "."];
const TARGET_EXTENSIONS = [".sql"];

const CONFIG_MARKER_RE = /PARTITION\s+BY\s+DATE|require_partition_filter\s*=\s*TRUE/m;
const PARTITION_BY_DATE_CLUSTER_BY_AND_REQUIRE_FILTER_RE = /PARTITION\s+BY\s+DATE\s*\(\s*event_ts\s*\)\s*\n\s*CLUSTER\s+BY\s+tenant_id[\s\S]*?\brequire_partition_filter\s*=\s*TRUE\b/;
const PARTITION_PRUNED_MERGE_WITH_QUALIFY_DEDUP_RE = /QUALIFY\s+ROW_NUMBER\(\)\s+OVER\s*\(\s*PARTITION\s+BY\s+order_id\s+ORDER\s+BY\s+updated_at\s+DESC\s*\)\s*=\s*1[\s\S]*?ON\s+T\.order_id\s*=\s*S\.order_id\s*\n\s*AND\s+T\.event_ts\s*>=/;
const SAFE_DIVIDE_APPROX_QUANTILES_AND_PARAM_QUERY_RE = /\bSAFE_DIVIDE\b[\s\S]*?\bAPPROX_QUANTILES\b[\s\S]*?\btenant_id\s*=\s*@tenant_id\b/;
const NO_SELECT_STAR_ON_BIG_QUERY_FACT_TABLE_HYGIENE_ANTI_RE = /\bSELECT\s+\*\s+FROM\s+analytics\./;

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
  const bigquerySqlWarehouseReady = configsFound.length > 0 && CONFIG_MARKER_RE.test(combinedConfigText);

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

  const partitionByDateClusterByAndRequireFilterFiles = [];
  const partitionPrunedMergeWithQualifyDedupFiles = [];
  const safeDivideApproxQuantilesAndParamQueryFiles = [];
  const antiPatternViolations = [];

  for (const file of targetFiles) {
    const res = readFileBounded(realCwd, file.full);
    if (!res.exists || res.error) continue;
    if (PARTITION_BY_DATE_CLUSTER_BY_AND_REQUIRE_FILTER_RE.test(res.text)) {
      partitionByDateClusterByAndRequireFilterFiles.push(file.rel);
    }
    if (PARTITION_PRUNED_MERGE_WITH_QUALIFY_DEDUP_RE.test(res.text)) {
      partitionPrunedMergeWithQualifyDedupFiles.push(file.rel);
    }
    if (SAFE_DIVIDE_APPROX_QUANTILES_AND_PARAM_QUERY_RE.test(res.text)) {
      safeDivideApproxQuantilesAndParamQueryFiles.push(file.rel);
    }
    if (NO_SELECT_STAR_ON_BIG_QUERY_FACT_TABLE_HYGIENE_ANTI_RE.test(res.text)) {
      antiPatternViolations.push(file.rel);
    }
  }

  const partitionByDateClusterByAndRequireFilter = partitionByDateClusterByAndRequireFilterFiles.length > 0;
  const partitionPrunedMergeWithQualifyDedup = partitionPrunedMergeWithQualifyDedupFiles.length > 0;
  const safeDivideApproxQuantilesAndParamQuery = safeDivideApproxQuantilesAndParamQueryFiles.length > 0;
  const noSelectStarOnBigQueryFactTableHygiene = antiPatternViolations.length === 0;

  const recommendations = [];
  if (!bigquerySqlWarehouseReady) {
    recommendations.push("Provide BigQuery GoogleSQL scripts under warehouse/bigquery/ with partition and cluster definitions.");
  }
  if (!targetFilesFound) {
    recommendations.push("Add BigQuery implementation files (*.sql) under warehouse/bigquery/, warehouse/, sql/ (e.g. warehouse/bigquery/fact_orders_incremental.sql).");
  } else {
    if (!partitionByDateClusterByAndRequireFilter) {
      recommendations.push("Fact tables declare PARTITION BY DATE(...), ordered CLUSTER BY keys, and OPTIONS(require_partition_filter = TRUE).");
    }
    if (!partitionPrunedMergeWithQualifyDedup) {
      recommendations.push("No production SQL query or view uses SELECT *; every statement projects exact required columns.");
    }
    if (!safeDivideApproxQuantilesAndParamQuery) {
      recommendations.push("Incremental MERGE statements include a target partition predicate in ON and deduplicate staging rows with QUALIFY ROW_NUMBER() = 1.");
    }
  }
  if (!noSelectStarOnBigQueryFactTableHygiene) {
    recommendations.push(`${"Project explicit required columns instead of SELECT * on columnar BigQuery tables."} (violations in: ${antiPatternViolations.join(', ')})`);
  }

  const strictFail =
    !bigquerySqlWarehouseReady ||
    !targetFilesFound ||
    !partitionByDateClusterByAndRequireFilter ||
    !partitionPrunedMergeWithQualifyDedup ||
    !safeDivideApproxQuantilesAndParamQuery ||
    !noSelectStarOnBigQueryFactTableHygiene;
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
        bigquerySqlWarehouseReady,
        targetFilesFound,
        partitionByDateClusterByAndRequireFilter,
        partitionPrunedMergeWithQualifyDedup,
        safeDivideApproxQuantilesAndParamQuery,
        noSelectStarOnBigQueryFactTableHygiene,
        strictPassed,
      },
      invariantRules: [
        { gate: "partitionByDateClusterByAndRequireFilter", label: "PARTITION BY DATE(event_ts), CLUSTER BY tenant_id, ..., and OPTIONS (require_partition_filter = TRUE)", matchedFiles: partitionByDateClusterByAndRequireFilterFiles },
        { gate: "partitionPrunedMergeWithQualifyDedup", label: "Incremental MERGE with target T.event_ts partition predicate in ON and QUALIFY ROW_NUMBER() OVER (...) = 1", matchedFiles: partitionPrunedMergeWithQualifyDedupFiles },
        { gate: "safeDivideApproxQuantilesAndParamQuery", label: "NUMERIC monetary column, SAFE_DIVIDE, APPROX_QUANTILES, and parameterized @tenant_id filter", matchedFiles: safeDivideApproxQuantilesAndParamQueryFiles },
      ],
      antiPatternGuard: {
        gate: "noSelectStarOnBigQueryFactTableHygiene",
        label: "Zero full-column SELECT * scans on BigQuery tables",
        violations: antiPatternViolations,
      },
      recommendations,
    };
    process.stdout.write(`${JSON.stringify(schemaReport, null, 2)}\n`);
    return;
  }

  const report = {
    skill: SKILL_SLUG,
    bigquerySqlWarehouseReady,
    targetFilesFound,
    partitionByDateClusterByAndRequireFilter,
    partitionPrunedMergeWithQualifyDedup,
    safeDivideApproxQuantilesAndParamQuery,
    noSelectStarOnBigQueryFactTableHygiene,
    strictPassed,
    configsFound,
    targetFileCount: targetFiles.length,
    recommendations,
  };

  if (opts.json) {
    process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  } else {
    emitHuman(
      `[${SKILL_SLUG}] bigquerySqlWarehouseReady=${bigquerySqlWarehouseReady} targetFilesFound=${targetFilesFound} partitionByDateClusterByAndRequireFilter=${partitionByDateClusterByAndRequireFilter} partitionPrunedMergeWithQualifyDedup=${partitionPrunedMergeWithQualifyDedup} safeDivideApproxQuantilesAndParamQuery=${safeDivideApproxQuantilesAndParamQuery} noSelectStarOnBigQueryFactTableHygiene=${noSelectStarOnBigQueryFactTableHygiene} strictPassed=${strictPassed}`,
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
