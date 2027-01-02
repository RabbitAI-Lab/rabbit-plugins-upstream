#!/usr/bin/env node
// check-vector-database.mjs — Bespoke workspace & architecture diagnostic inspector for `vector-database` (Vector Database)
// Stack: Python / Hybrid Dense HNSW + Sparse BM25 Retrieval, Reciprocal Rank Fusion & ACL Pre-Filters
// Repository Baseline Suite: MuseumGeninSubway/python-rag-vector-search (edition 2ba3fa4d1b1e)
import fs from 'node:fs';
import path from 'node:path';
import minimist from 'minimist';

const SKILL_SLUG = "vector-database";
const SKILL_TITLE = "Vector Database";
const STACK_LABEL = "Python / Hybrid Dense HNSW + Sparse BM25 Retrieval, Reciprocal Rank Fusion & ACL Pre-Filters";
const SCRIPT_NAME = "check-vector-database.mjs";
const REPO_BASELINE_SUITE = "MuseumGeninSubway/python-rag-vector-search#vector-database@2ba3fa4d1b1e";
const REFERENCE_TARGET_FILE = "src/retrieval/hybrid_vector_index.py";
const MAX_READ_BYTES = 256 * 1024;
const SKIP_DIRS = new Set(['node_modules', '.git', 'target', '.venv', 'venv', 'dist', 'build', '.next']);

const CONFIG_CANDIDATES = ["pyproject.toml", "requirements.txt"];
const SEARCH_DIRS = ["src/retrieval", "src", "app"];
const TARGET_EXTENSIONS = [".py"];

const CONFIG_MARKER_RE = /requires-python|vector|retrieval/m;
const EMBEDDING_DIM_FINITE_AND_ZERO_NORM_GUARDS_RE = /\bEMBEDDING_DIM\s*=\s*1536\b[\s\S]*?\ball\s*\(\s*math\.isfinite\s*\(\s*val\s*\)\s+for\s+val\s+in\s+raw_vec\s*\)[\s\S]*?\bnorm\s*<=\s*1e-12\b/;
const MANDATORY_TENANT_ACL_PRE_FILTER_AND_EF_SEARCH_RE = /\bef_search\s*=\s*max\s*\(\s*candidate_limit\s*\*\s*2\s*,\s*100\s*\)[\s\S]*?\bdense\.search\s*\(\s*unit_vec\s*,\s*tenant_id\s*=\s*tenant_id\s*,\s*acl_groups\s*=\s*acl_groups/;
const WEIGHTED_RRF_FUSION_AND_DOC_DEDUPLICATION_RE = /\bRRF_K\s*=\s*60\b[\s\S]*?\bfused_score\s*<\s*min_rrf_score\b[\s\S]*?\bseen_docs\.add\s*\(\s*hit\.document_id\s*\)/;
const NO_UNFILTERED_ANN_VECTOR_SEARCH_HYGIENE_ANTI_RE = /dense\.search\s*\(\s*unit_vec\s*\)/;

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
  const vectorDbIndexPyprojectReady = configsFound.length > 0 && CONFIG_MARKER_RE.test(combinedConfigText);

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

  const embeddingDimFiniteAndZeroNormGuardsFiles = [];
  const mandatoryTenantAclPreFilterAndEfSearchFiles = [];
  const weightedRrfFusionAndDocDeduplicationFiles = [];
  const antiPatternViolations = [];

  for (const file of targetFiles) {
    const res = readFileBounded(realCwd, file.full);
    if (!res.exists || res.error) continue;
    if (EMBEDDING_DIM_FINITE_AND_ZERO_NORM_GUARDS_RE.test(res.text)) {
      embeddingDimFiniteAndZeroNormGuardsFiles.push(file.rel);
    }
    if (MANDATORY_TENANT_ACL_PRE_FILTER_AND_EF_SEARCH_RE.test(res.text)) {
      mandatoryTenantAclPreFilterAndEfSearchFiles.push(file.rel);
    }
    if (WEIGHTED_RRF_FUSION_AND_DOC_DEDUPLICATION_RE.test(res.text)) {
      weightedRrfFusionAndDocDeduplicationFiles.push(file.rel);
    }
    if (NO_UNFILTERED_ANN_VECTOR_SEARCH_HYGIENE_ANTI_RE.test(res.text)) {
      antiPatternViolations.push(file.rel);
    }
  }

  const embeddingDimFiniteAndZeroNormGuards = embeddingDimFiniteAndZeroNormGuardsFiles.length > 0;
  const mandatoryTenantAclPreFilterAndEfSearch = mandatoryTenantAclPreFilterAndEfSearchFiles.length > 0;
  const weightedRrfFusionAndDocDeduplication = weightedRrfFusionAndDocDeduplicationFiles.length > 0;
  const noUnfilteredAnnVectorSearchHygiene = antiPatternViolations.length === 0;

  const recommendations = [];
  if (!vectorDbIndexPyprojectReady) {
    recommendations.push("Create pyproject.toml with requires-python >= 3.12 for the hybrid vector retrieval module.");
  }
  if (!targetFilesFound) {
    recommendations.push("Add Vector Database implementation files (*.py) under src/retrieval/, src/, app/ (e.g. src/retrieval/hybrid_vector_index.py).");
  } else {
    if (!embeddingDimFiniteAndZeroNormGuards) {
      recommendations.push("Write and query paths validate exact EMBEDDING_DIM, math.isfinite, and non-zero normalize_l2 before touching the ANN index.");
    }
    if (!mandatoryTenantAclPreFilterAndEfSearch) {
      recommendations.push("Every query enforces mandatory tenant_id and acl_groups pre-filtering inside the vector and lexical backends.");
    }
    if (!weightedRrfFusionAndDocDeduplication) {
      recommendations.push("Collections/tables are strictly version-isolated by embedding model ID with zero cross-model vector mixing.");
    }
  }
  if (!noUnfilteredAnnVectorSearchHygiene) {
    recommendations.push(`${"Always pass mandatory tenant_id and acl_groups pre-filters into ANN vector search calls."} (violations in: ${antiPatternViolations.join(', ')})`);
  }

  const strictFail =
    !vectorDbIndexPyprojectReady ||
    !targetFilesFound ||
    !embeddingDimFiniteAndZeroNormGuards ||
    !mandatoryTenantAclPreFilterAndEfSearch ||
    !weightedRrfFusionAndDocDeduplication ||
    !noUnfilteredAnnVectorSearchHygiene;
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
        vectorDbIndexPyprojectReady,
        targetFilesFound,
        embeddingDimFiniteAndZeroNormGuards,
        mandatoryTenantAclPreFilterAndEfSearch,
        weightedRrfFusionAndDocDeduplication,
        noUnfilteredAnnVectorSearchHygiene,
        strictPassed,
      },
      invariantRules: [
        { gate: "embeddingDimFiniteAndZeroNormGuards", label: "Exact EMBEDDING_DIM = 1536 length validation, all(math.isfinite(val)), and norm <= 1e-12 zero-vector guard in normalize_l2", matchedFiles: embeddingDimFiniteAndZeroNormGuardsFiles },
        { gate: "mandatoryTenantAclPreFilterAndEfSearch", label: "Mandatory tenant_id and acl_groups pre-filters passed into dense.search(..., ef_search=max(candidate_limit * 2, 100))", matchedFiles: mandatoryTenantAclPreFilterAndEfSearchFiles },
        { gate: "weightedRrfFusionAndDocDeduplication", label: "Weighted Reciprocal Rank Fusion (RRF_K = 60), min_rrf_score floor, and seen_docs document_id deduplication", matchedFiles: weightedRrfFusionAndDocDeduplicationFiles },
      ],
      antiPatternGuard: {
        gate: "noUnfilteredAnnVectorSearchHygiene",
        label: "No unfiltered dense.search(unit_vec) calls omitting tenant_id",
        violations: antiPatternViolations,
      },
      recommendations,
    };
    process.stdout.write(`${JSON.stringify(schemaReport, null, 2)}\n`);
    return;
  }

  const report = {
    skill: SKILL_SLUG,
    vectorDbIndexPyprojectReady,
    targetFilesFound,
    embeddingDimFiniteAndZeroNormGuards,
    mandatoryTenantAclPreFilterAndEfSearch,
    weightedRrfFusionAndDocDeduplication,
    noUnfilteredAnnVectorSearchHygiene,
    strictPassed,
    configsFound,
    targetFileCount: targetFiles.length,
    recommendations,
  };

  if (opts.json) {
    process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  } else {
    emitHuman(
      `[${SKILL_SLUG}] vectorDbIndexPyprojectReady=${vectorDbIndexPyprojectReady} targetFilesFound=${targetFilesFound} embeddingDimFiniteAndZeroNormGuards=${embeddingDimFiniteAndZeroNormGuards} mandatoryTenantAclPreFilterAndEfSearch=${mandatoryTenantAclPreFilterAndEfSearch} weightedRrfFusionAndDocDeduplication=${weightedRrfFusionAndDocDeduplication} noUnfilteredAnnVectorSearchHygiene=${noUnfilteredAnnVectorSearchHygiene} strictPassed=${strictPassed}`,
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
