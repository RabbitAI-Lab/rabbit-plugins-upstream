#!/usr/bin/env node
// check-planetscale.mjs — Bespoke workspace & architecture diagnostic inspector for `planetscale` (PlanetScale)
// Stack: JSON (Vitess VSchema) / Sharded Primary Vindexes, Sequence Tables & Non-Blocking DDL
// Repository Baseline Suite: JailerObelisk/turso-planetscale-edge-db (edition 2b9ac0d5263f)
import fs from 'node:fs';
import path from 'node:path';
import minimist from 'minimist';

const SKILL_SLUG = "planetscale";
const SKILL_TITLE = "PlanetScale";
const STACK_LABEL = "JSON (Vitess VSchema) / Sharded Primary Vindexes, Sequence Tables & Non-Blocking DDL";
const SCRIPT_NAME = "check-planetscale.mjs";
const REPO_BASELINE_SUITE = "JailerObelisk/turso-planetscale-edge-db#planetscale@2b9ac0d5263f";
const REFERENCE_TARGET_FILE = "db/planetscale/vschema.json";
const MAX_READ_BYTES = 256 * 1024;
const SKIP_DIRS = new Set(['node_modules', '.git', 'target', '.venv', 'venv', 'dist', 'build', '.next']);

const CONFIG_CANDIDATES = ["db/planetscale/vschema.json", "vschema.json", "package.json"];
const SEARCH_DIRS = ["db/planetscale", "db", "."];
const TARGET_EXTENSIONS = [".json"];

const CONFIG_MARKER_RE = /\"sharded\"\s*:\s*true[\s\S]*?\"vindexes\"\s*:/m;
const SHARDED_TENANT_XXHASH_PRIMARY_VINDEX_RE = /\"sharded\"\s*:\s*true[\s\S]*?\"tenant_xxhash\"\s*:\s*\{\s*\"type\"\s*:\s*\"xxhash\"\s*\}[\s\S]*?\"column\"\s*:\s*\"tenant_id\"\s*,\s*\"name\"\s*:\s*\"tenant_xxhash\"/;
const CONSISTENT_LOOKUP_UNIQUE_WITH_OWNER_RE = /\"type\"\s*:\s*\"consistent_lookup_unique\"[\s\S]*?\"owner\"\s*:\s*\"users\"[\s\S]*?\"owner\"\s*:\s*\"orders\"/;
const VITESS_SEQUENCE_TABLE_AUTO_INCREMENT_RE = /\"auto_increment\"\s*:\s*\{\s*\"column\"\s*:\s*\"id\"\s*,\s*\"sequence\"\s*:\s*\"unsharded\.orders_seq\"\s*\}/;
const NO_UNOWNED_LOOKUP_VINDEX_IN_PLANET_SCALE_HYGIENE_ANTI_RE = /\"type\"\s*:\s*\"lookup_nonunique_unowned\"/;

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
  const vitessVschemaJsonReady = configsFound.length > 0 && CONFIG_MARKER_RE.test(combinedConfigText);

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

  const shardedTenantXxhashPrimaryVindexFiles = [];
  const consistentLookupUniqueWithOwnerFiles = [];
  const vitessSequenceTableAutoIncrementFiles = [];
  const antiPatternViolations = [];

  for (const file of targetFiles) {
    const res = readFileBounded(realCwd, file.full);
    if (!res.exists || res.error) continue;
    if (SHARDED_TENANT_XXHASH_PRIMARY_VINDEX_RE.test(res.text)) {
      shardedTenantXxhashPrimaryVindexFiles.push(file.rel);
    }
    if (CONSISTENT_LOOKUP_UNIQUE_WITH_OWNER_RE.test(res.text)) {
      consistentLookupUniqueWithOwnerFiles.push(file.rel);
    }
    if (VITESS_SEQUENCE_TABLE_AUTO_INCREMENT_RE.test(res.text)) {
      vitessSequenceTableAutoIncrementFiles.push(file.rel);
    }
    if (NO_UNOWNED_LOOKUP_VINDEX_IN_PLANET_SCALE_HYGIENE_ANTI_RE.test(res.text)) {
      antiPatternViolations.push(file.rel);
    }
  }

  const shardedTenantXxhashPrimaryVindex = shardedTenantXxhashPrimaryVindexFiles.length > 0;
  const consistentLookupUniqueWithOwner = consistentLookupUniqueWithOwnerFiles.length > 0;
  const vitessSequenceTableAutoIncrement = vitessSequenceTableAutoIncrementFiles.length > 0;
  const noUnownedLookupVindexInPlanetScaleHygiene = antiPatternViolations.length === 0;

  const recommendations = [];
  if (!vitessVschemaJsonReady) {
    recommendations.push("Provide a valid Vitess vschema.json under db/planetscale/vschema.json.");
  }
  if (!targetFilesFound) {
    recommendations.push("Add PlanetScale implementation files (*.json) under db/planetscale/, db/, workspace root (e.g. db/planetscale/vschema.json).");
  } else {
    if (!shardedTenantXxhashPrimaryVindex) {
      recommendations.push("vschema.json parses cleanly and co-locates all tenant-scoped tables under a shared tenant_xxhash primary vindex.");
    }
    if (!consistentLookupUniqueWithOwner) {
      recommendations.push("Secondary lookup vindexes use consistent_lookup_unique with explicit owner bindings to prevent stale lookup drift.");
    }
    if (!vitessSequenceTableAutoIncrement) {
      recommendations.push("Sharded tables requiring monotonic numeric IDs bind auto_increment to dedicated unsharded Vitess sequence tables.");
    }
  }
  if (!noUnownedLookupVindexInPlanetScaleHygiene) {
    recommendations.push(`${"Use consistent_lookup_unique (or consistent_lookup) with an explicit owner table in Vitess vschema.json."} (violations in: ${antiPatternViolations.join(', ')})`);
  }

  const strictFail =
    !vitessVschemaJsonReady ||
    !targetFilesFound ||
    !shardedTenantXxhashPrimaryVindex ||
    !consistentLookupUniqueWithOwner ||
    !vitessSequenceTableAutoIncrement ||
    !noUnownedLookupVindexInPlanetScaleHygiene;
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
        vitessVschemaJsonReady,
        targetFilesFound,
        shardedTenantXxhashPrimaryVindex,
        consistentLookupUniqueWithOwner,
        vitessSequenceTableAutoIncrement,
        noUnownedLookupVindexInPlanetScaleHygiene,
        strictPassed,
      },
      invariantRules: [
        { gate: "shardedTenantXxhashPrimaryVindex", label: "\"sharded\": true with shared tenant_xxhash (type: \"xxhash\") primary column_vindexes across tenant tables", matchedFiles: shardedTenantXxhashPrimaryVindexFiles },
        { gate: "consistentLookupUniqueWithOwner", label: "consistent_lookup_unique secondary vindexes backed by unsharded lookup tables and explicit owner bindings", matchedFiles: consistentLookupUniqueWithOwnerFiles },
        { gate: "vitessSequenceTableAutoIncrement", label: "Sharded orders table binding auto_increment to unsharded.orders_seq Vitess sequence table", matchedFiles: vitessSequenceTableAutoIncrementFiles },
      ],
      antiPatternGuard: {
        gate: "noUnownedLookupVindexInPlanetScaleHygiene",
        label: "No non-consistent lookup vindex without owner on sharded PlanetScale tables",
        violations: antiPatternViolations,
      },
      recommendations,
    };
    process.stdout.write(`${JSON.stringify(schemaReport, null, 2)}\n`);
    return;
  }

  const report = {
    skill: SKILL_SLUG,
    vitessVschemaJsonReady,
    targetFilesFound,
    shardedTenantXxhashPrimaryVindex,
    consistentLookupUniqueWithOwner,
    vitessSequenceTableAutoIncrement,
    noUnownedLookupVindexInPlanetScaleHygiene,
    strictPassed,
    configsFound,
    targetFileCount: targetFiles.length,
    recommendations,
  };

  if (opts.json) {
    process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  } else {
    emitHuman(
      `[${SKILL_SLUG}] vitessVschemaJsonReady=${vitessVschemaJsonReady} targetFilesFound=${targetFilesFound} shardedTenantXxhashPrimaryVindex=${shardedTenantXxhashPrimaryVindex} consistentLookupUniqueWithOwner=${consistentLookupUniqueWithOwner} vitessSequenceTableAutoIncrement=${vitessSequenceTableAutoIncrement} noUnownedLookupVindexInPlanetScaleHygiene=${noUnownedLookupVindexInPlanetScaleHygiene} strictPassed=${strictPassed}`,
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
