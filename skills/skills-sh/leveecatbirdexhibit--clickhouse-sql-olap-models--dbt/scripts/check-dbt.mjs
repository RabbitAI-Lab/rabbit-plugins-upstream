#!/usr/bin/env node
// check-dbt.mjs — Bespoke workspace & architecture diagnostic inspector for `dbt` (dbt)
// Stack: dbt Core SQL (Jinja) / Incremental Merge Strategy, Enforced Contracts & Staging-Mart DAGs
// Repository Baseline Suite: LeveeCatbirdExhibit/clickhouse-sql-olap-models (edition 599b58c027eb)
import fs from 'node:fs';
import path from 'node:path';
import minimist from 'minimist';

const SKILL_SLUG = "dbt";
const SKILL_TITLE = "dbt";
const STACK_LABEL = "dbt Core SQL (Jinja) / Incremental Merge Strategy, Enforced Contracts & Staging-Mart DAGs";
const SCRIPT_NAME = "check-dbt.mjs";
const REPO_BASELINE_SUITE = "LeveeCatbirdExhibit/clickhouse-sql-olap-models#dbt@599b58c027eb";
const REFERENCE_TARGET_FILE = "models/marts/finance/fct_subscription_invoices.sql";
const MAX_READ_BYTES = 256 * 1024;
const SKIP_DIRS = new Set(['node_modules', '.git', 'target', '.venv', 'venv', 'dist', 'build', '.next']);

const CONFIG_CANDIDATES = ["dbt_project.yml", "packages.yml", "models/marts/finance/fct_subscription_invoices.sql"];
const SEARCH_DIRS = ["models/marts", "models", "."];
const TARGET_EXTENSIONS = [".sql"];

const CONFIG_MARKER_RE = /materialized\s*=\s*'incremental'|name:\s*['\"]?[a-z0-9_]+/m;
const INCREMENTAL_MERGE_AND_ENFORCED_CONTRACT_CONFIG_RE = /materialized\s*=\s*'incremental'[\s\S]*?incremental_strategy\s*=\s*'merge'[\s\S]*?unique_key\s*=\s*'invoice_sk'[\s\S]*?contract\s*=\s*\{\s*'enforced'\s*:\s*true\s*\}[\s\S]*?incremental_predicates\s*=/;
const REF_MACRO_AND_IS_INCREMENTAL_LOOKBACK_WINDOW_RE = /\{\{\s*ref\s*\(\s*'stg_billing__invoices'\s*\)\s*\}\}[\s\S]*?\{%\s*if\s+is_incremental\(\)\s*%\}[\s\S]*?interval\s+3\s+day/;
const DETERMINISTIC_SHA256_SURROGATE_KEY_RE = /to_hex\s*\(\s*sha256\s*\(\s*concat\s*\(\s*i\.tenant_id\s*,\s*'\|'\s*,\s*i\.invoice_id\s*\)\s*\)\s*\)\s+as\s+invoice_sk/;
const NO_HARDCODED_DATABASE_SCHEMA_TABLE_IN_DBT_MODEL_HYGIENE_ANTI_RE = /\bfrom\s+prod_warehouse\.raw_billing\./;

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
  const dbtProjectAndModelReady = configsFound.length > 0 && CONFIG_MARKER_RE.test(combinedConfigText);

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

  const incrementalMergeAndEnforcedContractConfigFiles = [];
  const refMacroAndIsIncrementalLookbackWindowFiles = [];
  const deterministicSha256SurrogateKeyFiles = [];
  const antiPatternViolations = [];

  for (const file of targetFiles) {
    const res = readFileBounded(realCwd, file.full);
    if (!res.exists || res.error) continue;
    if (INCREMENTAL_MERGE_AND_ENFORCED_CONTRACT_CONFIG_RE.test(res.text)) {
      incrementalMergeAndEnforcedContractConfigFiles.push(file.rel);
    }
    if (REF_MACRO_AND_IS_INCREMENTAL_LOOKBACK_WINDOW_RE.test(res.text)) {
      refMacroAndIsIncrementalLookbackWindowFiles.push(file.rel);
    }
    if (DETERMINISTIC_SHA256_SURROGATE_KEY_RE.test(res.text)) {
      deterministicSha256SurrogateKeyFiles.push(file.rel);
    }
    if (NO_HARDCODED_DATABASE_SCHEMA_TABLE_IN_DBT_MODEL_HYGIENE_ANTI_RE.test(res.text)) {
      antiPatternViolations.push(file.rel);
    }
  }

  const incrementalMergeAndEnforcedContractConfig = incrementalMergeAndEnforcedContractConfigFiles.length > 0;
  const refMacroAndIsIncrementalLookbackWindow = refMacroAndIsIncrementalLookbackWindowFiles.length > 0;
  const deterministicSha256SurrogateKey = deterministicSha256SurrogateKeyFiles.length > 0;
  const noHardcodedDatabaseSchemaTableInDbtModelHygiene = antiPatternViolations.length === 0;

  const recommendations = [];
  if (!dbtProjectAndModelReady) {
    recommendations.push("Configure dbt_project.yml and incremental mart models under models/marts/.");
  }
  if (!targetFilesFound) {
    recommendations.push("Add dbt implementation files (*.sql) under models/marts/, models/, workspace root (e.g. models/marts/finance/fct_subscription_invoices.sql).");
  } else {
    if (!incrementalMergeAndEnforcedContractConfig) {
      recommendations.push("Model references upstream datasets exclusively via {{ ref(...) }} (and raw tables solely via {{ source(...) }} in staging).");
    }
    if (!refMacroAndIsIncrementalLookbackWindow) {
      recommendations.push("Incremental {{ config(...) }} declares incremental_strategy='merge', unique_key, partition_by, cluster_by, and on_schema_change.");
    }
    if (!deterministicSha256SurrogateKey) {
      recommendations.push("Mart model enforces contract={'enforced': true} with explicit column types and deterministic surrogate keys (invoice_sk).");
    }
  }
  if (!noHardcodedDatabaseSchemaTableInDbtModelHygiene) {
    recommendations.push(`${"Reference upstream tables exclusively through {{ ref('...') }} or {{ source('...') }} in dbt models."} (violations in: ${antiPatternViolations.join(', ')})`);
  }

  const strictFail =
    !dbtProjectAndModelReady ||
    !targetFilesFound ||
    !incrementalMergeAndEnforcedContractConfig ||
    !refMacroAndIsIncrementalLookbackWindow ||
    !deterministicSha256SurrogateKey ||
    !noHardcodedDatabaseSchemaTableInDbtModelHygiene;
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
        dbtProjectAndModelReady,
        targetFilesFound,
        incrementalMergeAndEnforcedContractConfig,
        refMacroAndIsIncrementalLookbackWindow,
        deterministicSha256SurrogateKey,
        noHardcodedDatabaseSchemaTableInDbtModelHygiene,
        strictPassed,
      },
      invariantRules: [
        { gate: "incrementalMergeAndEnforcedContractConfig", label: "config(materialized='incremental', incremental_strategy='merge', unique_key='invoice_sk', contract={'enforced': true}, incremental_predicates=[...])", matchedFiles: incrementalMergeAndEnforcedContractConfigFiles },
        { gate: "refMacroAndIsIncrementalLookbackWindow", label: "Upstream {{ ref('...') }} lineage and {% if is_incremental() %} 3-day lookback window", matchedFiles: refMacroAndIsIncrementalLookbackWindowFiles },
        { gate: "deterministicSha256SurrogateKey", label: "Deterministic SHA-256 surrogate key to_hex(sha256(concat(i.tenant_id, '|', i.invoice_id))) as invoice_sk", matchedFiles: deterministicSha256SurrogateKeyFiles },
      ],
      antiPatternGuard: {
        gate: "noHardcodedDatabaseSchemaTableInDbtModelHygiene",
        label: "No hardcoded raw database.schema.table references bypassing {{ ref(...) }} or {{ source(...) }}",
        violations: antiPatternViolations,
      },
      recommendations,
    };
    process.stdout.write(`${JSON.stringify(schemaReport, null, 2)}\n`);
    return;
  }

  const report = {
    skill: SKILL_SLUG,
    dbtProjectAndModelReady,
    targetFilesFound,
    incrementalMergeAndEnforcedContractConfig,
    refMacroAndIsIncrementalLookbackWindow,
    deterministicSha256SurrogateKey,
    noHardcodedDatabaseSchemaTableInDbtModelHygiene,
    strictPassed,
    configsFound,
    targetFileCount: targetFiles.length,
    recommendations,
  };

  if (opts.json) {
    process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  } else {
    emitHuman(
      `[${SKILL_SLUG}] dbtProjectAndModelReady=${dbtProjectAndModelReady} targetFilesFound=${targetFilesFound} incrementalMergeAndEnforcedContractConfig=${incrementalMergeAndEnforcedContractConfig} refMacroAndIsIncrementalLookbackWindow=${refMacroAndIsIncrementalLookbackWindow} deterministicSha256SurrogateKey=${deterministicSha256SurrogateKey} noHardcodedDatabaseSchemaTableInDbtModelHygiene=${noHardcodedDatabaseSchemaTableInDbtModelHygiene} strictPassed=${strictPassed}`,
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
