#!/usr/bin/env node
// check-rag.mjs — Bespoke workspace & architecture diagnostic inspector for `rag` (RAG)
// Stack: Python / Hybrid BM25 + Dense Vector Retrieval & Reciprocal Rank Fusion
// Repository Baseline Suite: MuseumGeninSubway/threejs-gsap-animation-skills (edition a5d2bdb51323)
import fs from 'node:fs';
import path from 'node:path';
import minimist from 'minimist';

const SKILL_SLUG = "rag";
const SKILL_TITLE = "RAG";
const STACK_LABEL = "Python / Hybrid BM25 + Dense Vector Retrieval & Reciprocal Rank Fusion";
const SCRIPT_NAME = "check-rag.mjs";
const REPO_BASELINE_SUITE = "MuseumGeninSubway/threejs-gsap-animation-skills#rag@a5d2bdb51323";
const REFERENCE_TARGET_FILE = "src/rag/hybrid_retriever.py";
const MAX_READ_BYTES = 256 * 1024;
const SKIP_DIRS = new Set(['node_modules', '.git', 'target', '.venv', 'venv', 'dist', 'build', '.next']);

const CONFIG_CANDIDATES = ["pyproject.toml", "requirements.txt"];
const SEARCH_DIRS = ["src/rag", "src", "app"];
const TARGET_EXTENSIONS = [".py"];

const CONFIG_MARKER_RE = /requires-python|rag|retriever/m;
const TENANT_AND_ACL_PRE_FILTER_BEFORE_SCORING_RE = /\bdef\s+_authorized_chunks\b[\s\S]*?\bc\.tenant_id\s*==\s*tenant_id\b[\s\S]*?\bc\.acl_groups\s*&\s*principal_groups\b/;
const BM25_AND_COSINE_HYBRID_SCORING_RE = /\bdef\s+_bm25_rank\b[\s\S]*?\b_cosine_similarity\b/;
const RECIPROCAL_RANK_FUSION_AND_MIN_SCORE_FLOOR_RE = /\bRRF_K\s*=\s*60\b[\s\S]*?\bscore\s*>=\s*min_rrf_score\b/;
const NO_POST_RETRIEVAL_TENANT_FILTER_LEAK_HYGIENE_ANTI_RE = /\bfused\[:top_k\][\s\S]{0,80}if\s+p\.tenant_id\s*==/;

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
  const ragRetrieverPyprojectReady = configsFound.length > 0 && CONFIG_MARKER_RE.test(combinedConfigText);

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

  const tenantAndAclPreFilterBeforeScoringFiles = [];
  const bm25AndCosineHybridScoringFiles = [];
  const reciprocalRankFusionAndMinScoreFloorFiles = [];
  const antiPatternViolations = [];

  for (const file of targetFiles) {
    const res = readFileBounded(realCwd, file.full);
    if (!res.exists || res.error) continue;
    if (TENANT_AND_ACL_PRE_FILTER_BEFORE_SCORING_RE.test(res.text)) {
      tenantAndAclPreFilterBeforeScoringFiles.push(file.rel);
    }
    if (BM25_AND_COSINE_HYBRID_SCORING_RE.test(res.text)) {
      bm25AndCosineHybridScoringFiles.push(file.rel);
    }
    if (RECIPROCAL_RANK_FUSION_AND_MIN_SCORE_FLOOR_RE.test(res.text)) {
      reciprocalRankFusionAndMinScoreFloorFiles.push(file.rel);
    }
    if (NO_POST_RETRIEVAL_TENANT_FILTER_LEAK_HYGIENE_ANTI_RE.test(res.text)) {
      antiPatternViolations.push(file.rel);
    }
  }

  const tenantAndAclPreFilterBeforeScoring = tenantAndAclPreFilterBeforeScoringFiles.length > 0;
  const bm25AndCosineHybridScoring = bm25AndCosineHybridScoringFiles.length > 0;
  const reciprocalRankFusionAndMinScoreFloor = reciprocalRankFusionAndMinScoreFloorFiles.length > 0;
  const noPostRetrievalTenantFilterLeakHygiene = antiPatternViolations.length === 0;

  const recommendations = [];
  if (!ragRetrieverPyprojectReady) {
    recommendations.push("Create pyproject.toml with requires-python >= 3.12 for the hybrid RAG retrieval pipeline.");
  }
  if (!targetFilesFound) {
    recommendations.push("Add RAG implementation files (*.py) under src/rag/, src/, app/ (e.g. src/rag/hybrid_retriever.py).");
  } else {
    if (!tenantAndAclPreFilterBeforeScoring) {
      recommendations.push("Tenant (tenant_id) and ACL group filtering execute strictly before BM25 and dense similarity scoring.");
    }
    if (!bm25AndCosineHybridScoring) {
      recommendations.push("Hybrid ranking combines lexical BM25 and dense cosine similarity via Reciprocal Rank Fusion (RRF_K = 60) with deterministic tie-breaking.");
    }
    if (!reciprocalRankFusionAndMinScoreFloor) {
      recommendations.push("Retrieval enforces a calibrated min_rrf_score floor so low-relevance queries trigger abstention rather than ungrounded generation.");
    }
  }
  if (!noPostRetrievalTenantFilterLeakHygiene) {
    recommendations.push(`${"Filter by tenant_id and acl_groups strictly BEFORE scoring and slicing top_k results."} (violations in: ${antiPatternViolations.join(', ')})`);
  }

  const strictFail =
    !ragRetrieverPyprojectReady ||
    !targetFilesFound ||
    !tenantAndAclPreFilterBeforeScoring ||
    !bm25AndCosineHybridScoring ||
    !reciprocalRankFusionAndMinScoreFloor ||
    !noPostRetrievalTenantFilterLeakHygiene;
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
        ragRetrieverPyprojectReady,
        targetFilesFound,
        tenantAndAclPreFilterBeforeScoring,
        bm25AndCosineHybridScoring,
        reciprocalRankFusionAndMinScoreFloor,
        noPostRetrievalTenantFilterLeakHygiene,
        strictPassed,
      },
      invariantRules: [
        { gate: "tenantAndAclPreFilterBeforeScoring", label: "Pre-filtering chunks by tenant_id and acl_groups & principal_groups before BM25 or dense scoring", matchedFiles: tenantAndAclPreFilterBeforeScoringFiles },
        { gate: "bm25AndCosineHybridScoring", label: "Lexical BM25 scoring (_bm25_rank) combined with _cosine_similarity dense ranking", matchedFiles: bm25AndCosineHybridScoringFiles },
        { gate: "reciprocalRankFusionAndMinScoreFloor", label: "Reciprocal Rank Fusion (RRF_K = 60) with min_rrf_score abstention floor and deterministic tie-breaking", matchedFiles: reciprocalRankFusionAndMinScoreFloorFiles },
      ],
      antiPatternGuard: {
        gate: "noPostRetrievalTenantFilterLeakHygiene",
        label: "No post-ANN tenant filtering after top_k slicing",
        violations: antiPatternViolations,
      },
      recommendations,
    };
    process.stdout.write(`${JSON.stringify(schemaReport, null, 2)}\n`);
    return;
  }

  const report = {
    skill: SKILL_SLUG,
    ragRetrieverPyprojectReady,
    targetFilesFound,
    tenantAndAclPreFilterBeforeScoring,
    bm25AndCosineHybridScoring,
    reciprocalRankFusionAndMinScoreFloor,
    noPostRetrievalTenantFilterLeakHygiene,
    strictPassed,
    configsFound,
    targetFileCount: targetFiles.length,
    recommendations,
  };

  if (opts.json) {
    process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  } else {
    emitHuman(
      `[${SKILL_SLUG}] ragRetrieverPyprojectReady=${ragRetrieverPyprojectReady} targetFilesFound=${targetFilesFound} tenantAndAclPreFilterBeforeScoring=${tenantAndAclPreFilterBeforeScoring} bm25AndCosineHybridScoring=${bm25AndCosineHybridScoring} reciprocalRankFusionAndMinScoreFloor=${reciprocalRankFusionAndMinScoreFloor} noPostRetrievalTenantFilterLeakHygiene=${noPostRetrievalTenantFilterLeakHygiene} strictPassed=${strictPassed}`,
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
