#!/usr/bin/env node
// check-numpy.mjs — Bespoke workspace & architecture diagnostic inspector for `numpy` (NumPy)
// Stack: Python / NumPy 2.x Contiguous Vectorized Arrays
// Repository Baseline Suite: DetectiveMound86/pandas-numpy-ml-pipelines (edition b2b9c635f4ba)
import fs from 'node:fs';
import path from 'node:path';
import minimist from 'minimist';

const SKILL_SLUG = "numpy";
const SKILL_TITLE = "NumPy";
const STACK_LABEL = "Python / NumPy 2.x Contiguous Vectorized Arrays";
const SCRIPT_NAME = "check-numpy.mjs";
const REPO_BASELINE_SUITE = "DetectiveMound86/pandas-numpy-ml-pipelines#numpy@b2b9c635f4ba";
const REFERENCE_TARGET_FILE = "src/numerics/pairwise_cosine.py";
const MAX_READ_BYTES = 256 * 1024;
const SKIP_DIRS = new Set(['node_modules', '.git', 'target', '.venv', 'venv', 'dist', 'build', '.next']);

const CONFIG_CANDIDATES = ["pyproject.toml", "requirements.txt", "uv.lock"];
const SEARCH_DIRS = ["src/numerics", "src", "app"];
const TARGET_EXTENSIONS = [".py"];

const CONFIG_MARKER_RE = /\bnumpy\b/m;
const CONTIGUOUS_FLOAT64_AND_FINITE_GUARDS_RE = /\bnp\.ascontiguousarray\b[\s\S]*?\barr\.ndim\s*!=\s*2\b[\s\S]*?\bnp\.isfinite\b/;
const PREALLOCATED_OUT_BUFFERS_AND_TILED_MATMUL_RE = /\bnp\.divide\b[^)]*\bout\s*=\s*out\b[\s\S]*?\bnp\.matmul\b[^)]*\bout\s*=\s*result\b/;
const ISOLATED_DEFAULT_RNG_SEEDING_RE = /\bnp\.random\.default_rng\s*\(\s*seed\s*\)/;
const NO_LEGACY_RANDOM_SEED_OR_DEPRECATED_ALIASES_HYGIENE_ANTI_RE = /\bnp\.random\.seed\s*\(|\bnp\.(?:float_|int_|bool8)\b/;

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
  const numpy2PyprojectReady = configsFound.length > 0 && CONFIG_MARKER_RE.test(combinedConfigText);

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

  const contiguousFloat64AndFiniteGuardsFiles = [];
  const preallocatedOutBuffersAndTiledMatmulFiles = [];
  const isolatedDefaultRngSeedingFiles = [];
  const antiPatternViolations = [];

  for (const file of targetFiles) {
    const res = readFileBounded(realCwd, file.full);
    if (!res.exists || res.error) continue;
    if (CONTIGUOUS_FLOAT64_AND_FINITE_GUARDS_RE.test(res.text)) {
      contiguousFloat64AndFiniteGuardsFiles.push(file.rel);
    }
    if (PREALLOCATED_OUT_BUFFERS_AND_TILED_MATMUL_RE.test(res.text)) {
      preallocatedOutBuffersAndTiledMatmulFiles.push(file.rel);
    }
    if (ISOLATED_DEFAULT_RNG_SEEDING_RE.test(res.text)) {
      isolatedDefaultRngSeedingFiles.push(file.rel);
    }
    if (NO_LEGACY_RANDOM_SEED_OR_DEPRECATED_ALIASES_HYGIENE_ANTI_RE.test(res.text)) {
      antiPatternViolations.push(file.rel);
    }
  }

  const contiguousFloat64AndFiniteGuards = contiguousFloat64AndFiniteGuardsFiles.length > 0;
  const preallocatedOutBuffersAndTiledMatmul = preallocatedOutBuffersAndTiledMatmulFiles.length > 0;
  const isolatedDefaultRngSeeding = isolatedDefaultRngSeedingFiles.length > 0;
  const noLegacyRandomSeedOrDeprecatedAliasesHygiene = antiPatternViolations.length === 0;

  const recommendations = [];
  if (!numpy2PyprojectReady) {
    recommendations.push("Declare numpy>=2.1 in pyproject.toml with requires-python >= 3.12.");
  }
  if (!targetFilesFound) {
    recommendations.push("Add NumPy implementation files (*.py) under src/numerics/, src/, app/ (e.g. src/numerics/pairwise_cosine.py).");
  } else {
    if (!contiguousFloat64AndFiniteGuards) {
      recommendations.push("Every numerical entrypoint asserts ndim, matching shapes, explicit target dtype, and np.isfinite bounds.");
    }
    if (!preallocatedOutBuffersAndTiledMatmul) {
      recommendations.push("Random sampling uses isolated np.random.default_rng(seed) instances with zero legacy np.random.seed calls.");
    }
    if (!isolatedDefaultRngSeeding) {
      recommendations.push("Enforce explicit ndim, shape, and dtype contracts (np.ascontiguousarray(..., dtype=np.float64)) at kernel boundaries so strided slices or unexpected integer arrays never silently degrade BLAS performance or overflow.");
    }
  }
  if (!noLegacyRandomSeedOrDeprecatedAliasesHygiene) {
    recommendations.push(`${"Replace global np.random.seed() and removed NumPy 1.x aliases with isolated np.random.default_rng(seed) and explicit dtypes."} (violations in: ${antiPatternViolations.join(', ')})`);
  }

  const strictFail =
    !numpy2PyprojectReady ||
    !targetFilesFound ||
    !contiguousFloat64AndFiniteGuards ||
    !preallocatedOutBuffersAndTiledMatmul ||
    !isolatedDefaultRngSeeding ||
    !noLegacyRandomSeedOrDeprecatedAliasesHygiene;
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
        numpy2PyprojectReady,
        targetFilesFound,
        contiguousFloat64AndFiniteGuards,
        preallocatedOutBuffersAndTiledMatmul,
        isolatedDefaultRngSeeding,
        noLegacyRandomSeedOrDeprecatedAliasesHygiene,
        strictPassed,
      },
      invariantRules: [
        { gate: "contiguousFloat64AndFiniteGuards", label: "np.ascontiguousarray(..., dtype=np.float64), 2D ndim validation, and np.all(np.isfinite(...)) guards", matchedFiles: contiguousFloat64AndFiniteGuardsFiles },
        { gate: "preallocatedOutBuffersAndTiledMatmul", label: "Preallocated out= buffers in np.divide, np.matmul, and np.clip for zero-allocation hot paths", matchedFiles: preallocatedOutBuffersAndTiledMatmulFiles },
        { gate: "isolatedDefaultRngSeeding", label: "Isolated np.random.default_rng(seed) generator instances", matchedFiles: isolatedDefaultRngSeedingFiles },
      ],
      antiPatternGuard: {
        gate: "noLegacyRandomSeedOrDeprecatedAliasesHygiene",
        label: "No global np.random.seed() or removed NumPy 2.0 aliases (np.float_, np.int_)",
        violations: antiPatternViolations,
      },
      recommendations,
    };
    process.stdout.write(`${JSON.stringify(schemaReport, null, 2)}\n`);
    return;
  }

  const report = {
    skill: SKILL_SLUG,
    numpy2PyprojectReady,
    targetFilesFound,
    contiguousFloat64AndFiniteGuards,
    preallocatedOutBuffersAndTiledMatmul,
    isolatedDefaultRngSeeding,
    noLegacyRandomSeedOrDeprecatedAliasesHygiene,
    strictPassed,
    configsFound,
    targetFileCount: targetFiles.length,
    recommendations,
  };

  if (opts.json) {
    process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  } else {
    emitHuman(
      `[${SKILL_SLUG}] numpy2PyprojectReady=${numpy2PyprojectReady} targetFilesFound=${targetFilesFound} contiguousFloat64AndFiniteGuards=${contiguousFloat64AndFiniteGuards} preallocatedOutBuffersAndTiledMatmul=${preallocatedOutBuffersAndTiledMatmul} isolatedDefaultRngSeeding=${isolatedDefaultRngSeeding} noLegacyRandomSeedOrDeprecatedAliasesHygiene=${noLegacyRandomSeedOrDeprecatedAliasesHygiene} strictPassed=${strictPassed}`,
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
