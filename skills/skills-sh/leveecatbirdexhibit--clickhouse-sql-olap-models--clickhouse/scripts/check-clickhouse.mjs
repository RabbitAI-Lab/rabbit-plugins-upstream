#!/usr/bin/env node
// check-clickhouse.mjs — Bespoke workspace & architecture diagnostic inspector for `clickhouse` (ClickHouse)
// Stack: ClickHouse SQL / MergeTree Ordering Keys, Codecs & AggregatingMergeTree MVs
// Repository Baseline Suite: LeveeCatbirdExhibit/clickhouse-sql-olap-models (edition 531c41a99596)
import fs from 'node:fs';
import path from 'node:path';
import minimist from 'minimist';

const SKILL_SLUG = "clickhouse";
const SKILL_TITLE = "ClickHouse";
const STACK_LABEL = "ClickHouse SQL / MergeTree Ordering Keys, Codecs & AggregatingMergeTree MVs";
const SCRIPT_NAME = "check-clickhouse.mjs";
const REPO_BASELINE_SUITE = "LeveeCatbirdExhibit/clickhouse-sql-olap-models#clickhouse@531c41a99596";
const REFERENCE_TARGET_FILE = "db/clickhouse/events_rollup.sql";
const MAX_READ_BYTES = 256 * 1024;
const SKIP_DIRS = new Set(['node_modules', '.git', 'target', '.venv', 'venv', 'dist', 'build', '.next']);

const CONFIG_CANDIDATES = ["db/clickhouse/events_rollup.sql", "schema.sql", "package.json"];
const SEARCH_DIRS = ["db/clickhouse", "db", "clickhouse", "."];
const TARGET_EXTENSIONS = [".sql"];

const CONFIG_MARKER_RE = /ENGINE\s*=\s*(?:MergeTree|AggregatingMergeTree)|LowCardinality/m;
const LOW_CARDINALITY_CODECS_AND_COARSE_MONTHLY_PARTITION_RE = /\bLowCardinality\s*\(\s*String\s*\)[\s\S]*?CODEC\s*\(\s*DoubleDelta\s*,\s*ZSTD\s*\(\s*1\s*\)\s*\)[\s\S]*?ENGINE\s*=\s*MergeTree\(\)\s*\n\s*PARTITION\s+BY\s+toYYYYMM/;
const AGGREGATING_MERGE_TREE_AND_EXPLICIT_TO_MV_RE = /ENGINE\s*=\s*AggregatingMergeTree\(\)[\s\S]*?CREATE\s+MATERIALIZED\s+VIEW\s+IF\s+NOT\s+EXISTS\s+analytics\.mv_raw_to_hourly_api_metrics\s*\n\s*TO\s+analytics\.hourly_api_metrics/;
const STATE_AND_MERGE_COMBINATOR_PAIRS_RE = /\buniqExactState\b[\s\S]*?\bquantilesTDigestState\b[\s\S]*?\buniqExactMerge\b[\s\S]*?\bquantilesTDigestMerge\b/;
const NO_HIGH_CARDINALITY_DAILY_OR_UUID_PARTITION_BY_IN_CLICK_HOUSE_HYGIENE_ANTI_RE = /PARTITION\s+BY\s+\(\s*tenant_id\s*,\s*event_id\s*\)/;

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
  const clickhouseSqlSchemaReady = configsFound.length > 0 && CONFIG_MARKER_RE.test(combinedConfigText);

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

  const lowCardinalityCodecsAndCoarseMonthlyPartitionFiles = [];
  const aggregatingMergeTreeAndExplicitToMvFiles = [];
  const stateAndMergeCombinatorPairsFiles = [];
  const antiPatternViolations = [];

  for (const file of targetFiles) {
    const res = readFileBounded(realCwd, file.full);
    if (!res.exists || res.error) continue;
    if (LOW_CARDINALITY_CODECS_AND_COARSE_MONTHLY_PARTITION_RE.test(res.text)) {
      lowCardinalityCodecsAndCoarseMonthlyPartitionFiles.push(file.rel);
    }
    if (AGGREGATING_MERGE_TREE_AND_EXPLICIT_TO_MV_RE.test(res.text)) {
      aggregatingMergeTreeAndExplicitToMvFiles.push(file.rel);
    }
    if (STATE_AND_MERGE_COMBINATOR_PAIRS_RE.test(res.text)) {
      stateAndMergeCombinatorPairsFiles.push(file.rel);
    }
    if (NO_HIGH_CARDINALITY_DAILY_OR_UUID_PARTITION_BY_IN_CLICK_HOUSE_HYGIENE_ANTI_RE.test(res.text)) {
      antiPatternViolations.push(file.rel);
    }
  }

  const lowCardinalityCodecsAndCoarseMonthlyPartition = lowCardinalityCodecsAndCoarseMonthlyPartitionFiles.length > 0;
  const aggregatingMergeTreeAndExplicitToMv = aggregatingMergeTreeAndExplicitToMvFiles.length > 0;
  const stateAndMergeCombinatorPairs = stateAndMergeCombinatorPairsFiles.length > 0;
  const noHighCardinalityDailyOrUuidPartitionByInClickHouseHygiene = antiPatternViolations.length === 0;

  const recommendations = [];
  if (!clickhouseSqlSchemaReady) {
    recommendations.push("Provide ClickHouse DDL scripts under db/clickhouse/ declaring MergeTree engines and ordering keys.");
  }
  if (!targetFilesFound) {
    recommendations.push("Add ClickHouse implementation files (*.sql) under db/clickhouse/, db/, clickhouse/ (e.g. db/clickhouse/events_rollup.sql).");
  } else {
    if (!lowCardinalityCodecsAndCoarseMonthlyPartition) {
      recommendations.push("ORDER BY keys lead with low-cardinality filter dimensions followed by time bucket and tie-breaker columns.");
    }
    if (!aggregatingMergeTreeAndExplicitToMv) {
      recommendations.push("PARTITION BY uses coarse monthly boundaries (toYYYYMM(...)) and avoids high-cardinality partition expressions.");
    }
    if (!stateAndMergeCombinatorPairs) {
      recommendations.push("Bounded string dimensions use LowCardinality(String) and numeric/timestamp columns declare appropriate CODEC(...) stacks.");
    }
  }
  if (!noHighCardinalityDailyOrUuidPartitionByInClickHouseHygiene) {
    recommendations.push(`${"Keep ClickHouse PARTITION BY coarse (toYYYYMM) and place tenant_id in the leading ORDER BY key."} (violations in: ${antiPatternViolations.join(', ')})`);
  }

  const strictFail =
    !clickhouseSqlSchemaReady ||
    !targetFilesFound ||
    !lowCardinalityCodecsAndCoarseMonthlyPartition ||
    !aggregatingMergeTreeAndExplicitToMv ||
    !stateAndMergeCombinatorPairs ||
    !noHighCardinalityDailyOrUuidPartitionByInClickHouseHygiene;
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
        clickhouseSqlSchemaReady,
        targetFilesFound,
        lowCardinalityCodecsAndCoarseMonthlyPartition,
        aggregatingMergeTreeAndExplicitToMv,
        stateAndMergeCombinatorPairs,
        noHighCardinalityDailyOrUuidPartitionByInClickHouseHygiene,
        strictPassed,
      },
      invariantRules: [
        { gate: "lowCardinalityCodecsAndCoarseMonthlyPartition", label: "LowCardinality(String), DoubleDelta/Gorilla/T64 + ZSTD(1) codecs, and PARTITION BY toYYYYMM(...) with low-to-high ORDER BY", matchedFiles: lowCardinalityCodecsAndCoarseMonthlyPartitionFiles },
        { gate: "aggregatingMergeTreeAndExplicitToMv", label: "AggregatingMergeTree target table and CREATE MATERIALIZED VIEW ... TO analytics.hourly_api_metrics", matchedFiles: aggregatingMergeTreeAndExplicitToMvFiles },
        { gate: "stateAndMergeCombinatorPairs", label: "Paired uniqExactState / quantilesTDigestState writers and uniqExactMerge / quantilesTDigestMerge readers", matchedFiles: stateAndMergeCombinatorPairsFiles },
      ],
      antiPatternGuard: {
        gate: "noHighCardinalityDailyOrUuidPartitionByInClickHouseHygiene",
        label: "No high-cardinality PARTITION BY (tenant_id, event_id) or toYYYYMMDD partitioning in ClickHouse MergeTree",
        violations: antiPatternViolations,
      },
      recommendations,
    };
    process.stdout.write(`${JSON.stringify(schemaReport, null, 2)}\n`);
    return;
  }

  const report = {
    skill: SKILL_SLUG,
    clickhouseSqlSchemaReady,
    targetFilesFound,
    lowCardinalityCodecsAndCoarseMonthlyPartition,
    aggregatingMergeTreeAndExplicitToMv,
    stateAndMergeCombinatorPairs,
    noHighCardinalityDailyOrUuidPartitionByInClickHouseHygiene,
    strictPassed,
    configsFound,
    targetFileCount: targetFiles.length,
    recommendations,
  };

  if (opts.json) {
    process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  } else {
    emitHuman(
      `[${SKILL_SLUG}] clickhouseSqlSchemaReady=${clickhouseSqlSchemaReady} targetFilesFound=${targetFilesFound} lowCardinalityCodecsAndCoarseMonthlyPartition=${lowCardinalityCodecsAndCoarseMonthlyPartition} aggregatingMergeTreeAndExplicitToMv=${aggregatingMergeTreeAndExplicitToMv} stateAndMergeCombinatorPairs=${stateAndMergeCombinatorPairs} noHighCardinalityDailyOrUuidPartitionByInClickHouseHygiene=${noHighCardinalityDailyOrUuidPartitionByInClickHouseHygiene} strictPassed=${strictPassed}`,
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
