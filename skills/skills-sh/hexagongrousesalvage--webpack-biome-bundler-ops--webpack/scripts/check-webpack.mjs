#!/usr/bin/env node
// check-webpack.mjs — Bespoke workspace & architecture diagnostic inspector for `webpack` (Webpack)
// Stack: Webpack 5 / Deterministic contenthash, Persistent Filesystem Cache, splitChunks & Asset Modules
// Repository Baseline Suite: hexagongrousesalvage/webpack-biome-bundler-ops (edition 75021587146b)
import fs from 'node:fs';
import path from 'node:path';
import minimist from 'minimist';

const SKILL_SLUG = "webpack";
const SKILL_TITLE = "Webpack";
const STACK_LABEL = "Webpack 5 / Deterministic contenthash, Persistent Filesystem Cache, splitChunks & Asset Modules";
const SCRIPT_NAME = "check-webpack.mjs";
const REPO_BASELINE_SUITE = "hexagongrousesalvage/webpack-biome-bundler-ops#webpack@75021587146b";
const REFERENCE_TARGET_FILE = "build/webpack.prod.mjs";
const MAX_READ_BYTES = 256 * 1024;
const SKIP_DIRS = new Set(['node_modules', '.git', 'target', '.venv', 'venv', 'dist', 'build', '.next']);

const CONFIG_CANDIDATES = ["build/webpack.prod.mjs", "webpack.config.mjs", "package.json"];
const EXPECTED_PACKAGES = ["webpack", "swc-loader"];
const SEARCH_DIRS = ["build", ".", "config"];
const TARGET_EXTENSIONS = [".mjs", ".js", ".ts"];

const CONFIG_MARKER_RE = /"webpack"\s*:|contenthash/m;
const CONTENTHASH_AND_DETERMINISTIC_IDS_RE = /\[contenthash:8\][\s\S]*?\bclean\s*:\s*true\b[\s\S]*?\bmoduleIds\s*:\s*\"deterministic\"[\s\S]*?\bruntimeChunk\s*:\s*\"single\"/;
const PERSISTENT_FILESYSTEM_CACHE_WITH_BUILD_DEPS_RE = /type\s*:\s*\"filesystem\"[\s\S]*?\bbuildDependencies\s*:\s*\{\s*config\s*:\s*\[\s*__filename\s*\]/;
const STRICT_PERFORMANCE_BUDGETS_AND_ASSET_MODULES_RE = /\btype\s*:\s*\"asset\"[\s\S]*?\bhints\s*:\s*\"error\"[\s\S]*?\bmaxEntrypointSize\b[\s\S]*?\bmaxAssetSize\b/;
const NO_EVAL_DEVTOOL_IN_PRODUCTION_WEBPACK_HYGIENE_ANTI_RE = /devtool\s*:\s*['\"](?:eval|inline-source-map)['\"]/;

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

function stripJsonComments(raw) {
  let noComments = '';
  let inString = false;
  for (let i = 0; i < raw.length; i += 1) {
    const ch = raw[i];
    const next = raw[i + 1];
    if (inString) {
      noComments += ch;
      if (ch === '\\' && i + 1 < raw.length) {
        noComments += raw[i + 1];
        i += 1;
      } else if (ch === '"') {
        inString = false;
      }
      continue;
    }
    if (ch === '"') {
      inString = true;
      noComments += ch;
      continue;
    }
    if (ch === '/' && next === '/') {
      while (i < raw.length && raw[i] !== '\n') i += 1;
      noComments += '\n';
      continue;
    }
    if (ch === '/' && next === '*') {
      i += 2;
      while (i < raw.length && !(raw[i] === '*' && raw[i + 1] === '/')) i += 1;
      i += 1;
      noComments += ' ';
      continue;
    }
    noComments += ch;
  }

  let out = '';
  inString = false;
  for (let i = 0; i < noComments.length; i += 1) {
    const ch = noComments[i];
    if (inString) {
      out += ch;
      if (ch === '\\' && i + 1 < noComments.length) {
        out += noComments[i + 1];
        i += 1;
      } else if (ch === '"') {
        inString = false;
      }
      continue;
    }
    if (ch === '"') {
      inString = true;
      out += ch;
      continue;
    }
    if (ch === ',') {
      let j = i + 1;
      while (j < noComments.length && /\s/.test(noComments[j])) j += 1;
      if (noComments[j] === '}' || noComments[j] === ']') {
        continue;
      }
    }
    out += ch;
  }
  return out;
}

function readJsoncSafe(realCwd, relPath) {
  const res = readRelText(realCwd, relPath);
  if (!res.exists || res.error) {
    return { exists: res.exists, data: null, error: res.error };
  }
  try {
    return { exists: true, data: JSON.parse(stripJsonComments(res.text)), error: null };
  } catch (err) {
    return { exists: true, data: null, error: err instanceof Error ? err.message : String(err) };
  }
}

function runCheck() {
  const opts = parseArgs(process.argv.slice(2));
  const realCwd = resolveWorkspaceRoot(opts.cwd);

  const configsFound = CONFIG_CANDIDATES.filter((rel) => hasNonEmptyFile(realCwd, rel));
  const combinedConfigText = configsFound.map((rel) => readRelText(realCwd, rel).text).join('\n');
  const detectedPackages = {};
  for (const rel of configsFound) {
    if (!rel.endsWith('.json') && !rel.endsWith('.jsonc')) continue;
    const parsed = readJsoncSafe(realCwd, rel);
    if (parsed.exists && !parsed.error && parsed.data && typeof parsed.data === 'object') {
      const deps = {
        ...(parsed.data.dependencies || {}),
        ...(parsed.data.devDependencies || {}),
        ...(parsed.data.peerDependencies || {}),
      };
      for (const pkgName of EXPECTED_PACKAGES) {
        if (typeof deps[pkgName] === 'string') {
          detectedPackages[pkgName] = deps[pkgName];
        }
      }
    }
  }
  const webpack5PackageReady =
    configsFound.length > 0 &&
    (Object.keys(detectedPackages).length > 0 || CONFIG_MARKER_RE.test(combinedConfigText));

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

  const contenthashAndDeterministicIdsFiles = [];
  const persistentFilesystemCacheWithBuildDepsFiles = [];
  const strictPerformanceBudgetsAndAssetModulesFiles = [];
  const antiPatternViolations = [];

  for (const file of targetFiles) {
    const res = readFileBounded(realCwd, file.full);
    if (!res.exists || res.error) continue;
    if (CONTENTHASH_AND_DETERMINISTIC_IDS_RE.test(res.text)) {
      contenthashAndDeterministicIdsFiles.push(file.rel);
    }
    if (PERSISTENT_FILESYSTEM_CACHE_WITH_BUILD_DEPS_RE.test(res.text)) {
      persistentFilesystemCacheWithBuildDepsFiles.push(file.rel);
    }
    if (STRICT_PERFORMANCE_BUDGETS_AND_ASSET_MODULES_RE.test(res.text)) {
      strictPerformanceBudgetsAndAssetModulesFiles.push(file.rel);
    }
    if (NO_EVAL_DEVTOOL_IN_PRODUCTION_WEBPACK_HYGIENE_ANTI_RE.test(res.text)) {
      antiPatternViolations.push(file.rel);
    }
  }

  const contenthashAndDeterministicIds = contenthashAndDeterministicIdsFiles.length > 0;
  const persistentFilesystemCacheWithBuildDeps = persistentFilesystemCacheWithBuildDepsFiles.length > 0;
  const strictPerformanceBudgetsAndAssetModules = strictPerformanceBudgetsAndAssetModulesFiles.length > 0;
  const noEvalDevtoolInProductionWebpackHygiene = antiPatternViolations.length === 0;

  const recommendations = [];
  if (!webpack5PackageReady) {
    recommendations.push("Declare webpack 5 in package.json and provide build/webpack.prod.mjs.");
  }
  if (!targetFilesFound) {
    recommendations.push("Add Webpack implementation files (*.mjs, *.js, *.ts) under build/, workspace root, config/ (e.g. build/webpack.prod.mjs).");
  } else {
    if (!contenthashAndDeterministicIds) {
      recommendations.push("Production output uses [contenthash:8], output.clean: true, moduleIds: 'deterministic', and runtimeChunk: 'single'.");
    }
    if (!persistentFilesystemCacheWithBuildDeps) {
      recommendations.push("Filesystem cache binds buildDependencies.config and loaders restrict transpilation strictly to project source directories.");
    }
    if (!strictPerformanceBudgetsAndAssetModules) {
      recommendations.push("performance.hints: 'error' enforces explicit entrypoint and asset byte budgets in CI.");
    }
  }
  if (!noEvalDevtoolInProductionWebpackHygiene) {
    recommendations.push(`${"Use devtool: 'hidden-source-map' or 'source-map' in production Webpack builds, never inline or eval source maps."} (violations in: ${antiPatternViolations.join(', ')})`);
  }

  const strictFail =
    !webpack5PackageReady ||
    !targetFilesFound ||
    !contenthashAndDeterministicIds ||
    !persistentFilesystemCacheWithBuildDeps ||
    !strictPerformanceBudgetsAndAssetModules ||
    !noEvalDevtoolInProductionWebpackHygiene;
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
      detectedPackages,
      searchDirsFound,
      targetFileCount: targetFiles.length,
      sampleTargetFiles: targetFiles.slice(0, 20).map((f) => f.rel),
      gates: {
        webpack5PackageReady,
        targetFilesFound,
        contenthashAndDeterministicIds,
        persistentFilesystemCacheWithBuildDeps,
        strictPerformanceBudgetsAndAssetModules,
        noEvalDevtoolInProductionWebpackHygiene,
        strictPassed,
      },
      invariantRules: [
        { gate: "contenthashAndDeterministicIds", label: "Output [contenthash:8], clean: true, moduleIds: 'deterministic', chunkIds: 'deterministic', and runtimeChunk: 'single'", matchedFiles: contenthashAndDeterministicIdsFiles },
        { gate: "persistentFilesystemCacheWithBuildDeps", label: "Persistent cache: { type: 'filesystem', buildDependencies: { config: [__filename] } } and scoped swc-loader", matchedFiles: persistentFilesystemCacheWithBuildDepsFiles },
        { gate: "strictPerformanceBudgetsAndAssetModules", label: "Native type: 'asset' module rules and performance: { hints: 'error', maxEntrypointSize, maxAssetSize }", matchedFiles: strictPerformanceBudgetsAndAssetModulesFiles },
      ],
      antiPatternGuard: {
        gate: "noEvalDevtoolInProductionWebpackHygiene",
        label: "No eval-source-map or inline-source-map devtool in production Webpack configs",
        violations: antiPatternViolations,
      },
      recommendations,
    };
    process.stdout.write(`${JSON.stringify(schemaReport, null, 2)}\n`);
    return;
  }

  const report = {
    skill: SKILL_SLUG,
    webpack5PackageReady,
    targetFilesFound,
    contenthashAndDeterministicIds,
    persistentFilesystemCacheWithBuildDeps,
    strictPerformanceBudgetsAndAssetModules,
    noEvalDevtoolInProductionWebpackHygiene,
    strictPassed,
    configsFound,
    targetFileCount: targetFiles.length,
    recommendations,
  };

  if (opts.json) {
    process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  } else {
    emitHuman(
      `[${SKILL_SLUG}] webpack5PackageReady=${webpack5PackageReady} targetFilesFound=${targetFilesFound} contenthashAndDeterministicIds=${contenthashAndDeterministicIds} persistentFilesystemCacheWithBuildDeps=${persistentFilesystemCacheWithBuildDeps} strictPerformanceBudgetsAndAssetModules=${strictPerformanceBudgetsAndAssetModules} noEvalDevtoolInProductionWebpackHygiene=${noEvalDevtoolInProductionWebpackHygiene} strictPassed=${strictPassed}`,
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
