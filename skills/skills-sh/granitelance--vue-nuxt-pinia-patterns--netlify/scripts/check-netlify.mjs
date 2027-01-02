#!/usr/bin/env node
// check-netlify.mjs — Bespoke workspace & architecture diagnostic inspector for `netlify` (Netlify)
// Stack: Netlify / netlify.toml, Context-Scoped Builds, Edge Functions, Rewrites & Security Headers
// Repository Baseline Suite: GraniteLance/vue-nuxt-pinia-patterns (edition 9af068f251f6)
import fs from 'node:fs';
import path from 'node:path';
import minimist from 'minimist';

const SKILL_SLUG = "netlify";
const SKILL_TITLE = "Netlify";
const STACK_LABEL = "Netlify / netlify.toml, Context-Scoped Builds, Edge Functions, Rewrites & Security Headers";
const SCRIPT_NAME = "check-netlify.mjs";
const REPO_BASELINE_SUITE = "GraniteLance/vue-nuxt-pinia-patterns#netlify@9af068f251f6";
const REFERENCE_TARGET_FILE = "netlify.toml";
const MAX_READ_BYTES = 256 * 1024;
const SKIP_DIRS = new Set(['node_modules', '.git', 'target', '.venv', 'venv', 'dist', 'build', '.next']);

const CONFIG_CANDIDATES = ["netlify.toml", "package.json"];
const SEARCH_DIRS = [".", "netlify"];
const TARGET_EXTENSIONS = [".toml"];

const CONFIG_MARKER_RE = /\[build\][\s\S]*?\[\[headers\]\]/m;
const PINNED_NODE_AND_CONTEXT_ENVIRONMENTS_RE = /NODE_VERSION\s*=\s*\"22\"[\s\S]*?node_bundler\s*=\s*\"esbuild\"[\s\S]*?\[context\.production\.environment\]/;
const API_REDIRECT_PRECEDENCE_BEFORE_SPA_FALLBACK_RE = /from\s*=\s*\"\/api\/v1\/\*\"[\s\S]*?force\s*=\s*true[\s\S]*?from\s*=\s*\"\/\*\"\s*\n\s*to\s*=\s*\"\/index\.html\"/;
const SECURITY_HEADERS_AND_IMMUTABLE_ASSET_CACHE_RE = /Strict-Transport-Security[\s\S]*?for\s*=\s*\"\/assets\/\*\"[\s\S]*?max-age=31536000,\s*immutable[\s\S]*?for\s*=\s*\"\/\*\.html\"[\s\S]*?must-revalidate/;
const NO_IMMUTABLE_CACHE_ON_HTML_DOCUMENTS_HYGIENE_ANTI_RE = /for\s*=\s*\"\/\*\.html\"\s*\n\s*\[headers\.values\]\s*\n\s*Cache-Control\s*=\s*\"[^\"]*immutable/;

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
  const netlifyTomlConfigReady = configsFound.length > 0 && CONFIG_MARKER_RE.test(combinedConfigText);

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

  const pinnedNodeAndContextEnvironmentsFiles = [];
  const apiRedirectPrecedenceBeforeSpaFallbackFiles = [];
  const securityHeadersAndImmutableAssetCacheFiles = [];
  const antiPatternViolations = [];

  for (const file of targetFiles) {
    const res = readFileBounded(realCwd, file.full);
    if (!res.exists || res.error) continue;
    if (PINNED_NODE_AND_CONTEXT_ENVIRONMENTS_RE.test(res.text)) {
      pinnedNodeAndContextEnvironmentsFiles.push(file.rel);
    }
    if (API_REDIRECT_PRECEDENCE_BEFORE_SPA_FALLBACK_RE.test(res.text)) {
      apiRedirectPrecedenceBeforeSpaFallbackFiles.push(file.rel);
    }
    if (SECURITY_HEADERS_AND_IMMUTABLE_ASSET_CACHE_RE.test(res.text)) {
      securityHeadersAndImmutableAssetCacheFiles.push(file.rel);
    }
    if (NO_IMMUTABLE_CACHE_ON_HTML_DOCUMENTS_HYGIENE_ANTI_RE.test(res.text)) {
      antiPatternViolations.push(file.rel);
    }
  }

  const pinnedNodeAndContextEnvironments = pinnedNodeAndContextEnvironmentsFiles.length > 0;
  const apiRedirectPrecedenceBeforeSpaFallback = apiRedirectPrecedenceBeforeSpaFallbackFiles.length > 0;
  const securityHeadersAndImmutableAssetCache = securityHeadersAndImmutableAssetCacheFiles.length > 0;
  const noImmutableCacheOnHtmlDocumentsHygiene = antiPatternViolations.length === 0;

  const recommendations = [];
  if (!netlifyTomlConfigReady) {
    recommendations.push("Commit netlify.toml with [build], [[redirects]], and [[headers]] sections.");
  }
  if (!targetFilesFound) {
    recommendations.push("Add Netlify implementation files (*.toml) under workspace root, netlify/ (e.g. netlify.toml).");
  } else {
    if (!pinnedNodeAndContextEnvironments) {
      recommendations.push("Build command, Node version, publish directory, redirects, and security headers live in version-controlled netlify.toml.");
    }
    if (!apiRedirectPrecedenceBeforeSpaFallback) {
      recommendations.push("API proxy redirects sit ahead of SPA fallback rules and never mask missing /api/* routes with HTML documents.");
    }
    if (!securityHeadersAndImmutableAssetCache) {
      recommendations.push("Immutable long-lived caching applies solely to content-hashed /assets/* files while HTML documents revalidate.");
    }
  }
  if (!noImmutableCacheOnHtmlDocumentsHygiene) {
    recommendations.push(`${"Never cache HTML documents as immutable; use must-revalidate for /*.html and immutable only for fingerprinted /assets/*."} (violations in: ${antiPatternViolations.join(', ')})`);
  }

  const strictFail =
    !netlifyTomlConfigReady ||
    !targetFilesFound ||
    !pinnedNodeAndContextEnvironments ||
    !apiRedirectPrecedenceBeforeSpaFallback ||
    !securityHeadersAndImmutableAssetCache ||
    !noImmutableCacheOnHtmlDocumentsHygiene;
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
        netlifyTomlConfigReady,
        targetFilesFound,
        pinnedNodeAndContextEnvironments,
        apiRedirectPrecedenceBeforeSpaFallback,
        securityHeadersAndImmutableAssetCache,
        noImmutableCacheOnHtmlDocumentsHygiene,
        strictPassed,
      },
      invariantRules: [
        { gate: "pinnedNodeAndContextEnvironments", label: "[build] with NODE_VERSION = \"22\", [functions] node_bundler = \"esbuild\", and [context.production.environment]", matchedFiles: pinnedNodeAndContextEnvironmentsFiles },
        { gate: "apiRedirectPrecedenceBeforeSpaFallback", label: "API proxy redirect (/api/v1/* -> /.netlify/functions/api-gateway/:splat, force = true) ordered before /* SPA fallback", matchedFiles: apiRedirectPrecedenceBeforeSpaFallbackFiles },
        { gate: "securityHeadersAndImmutableAssetCache", label: "Strict-Transport-Security / X-Frame-Options headers, immutable /assets/* caching, and must-revalidate /*.html", matchedFiles: securityHeadersAndImmutableAssetCacheFiles },
      ],
      antiPatternGuard: {
        gate: "noImmutableCacheOnHtmlDocumentsHygiene",
        label: "No max-age=31536000, immutable Cache-Control applied to /*.html or root /* routes",
        violations: antiPatternViolations,
      },
      recommendations,
    };
    process.stdout.write(`${JSON.stringify(schemaReport, null, 2)}\n`);
    return;
  }

  const report = {
    skill: SKILL_SLUG,
    netlifyTomlConfigReady,
    targetFilesFound,
    pinnedNodeAndContextEnvironments,
    apiRedirectPrecedenceBeforeSpaFallback,
    securityHeadersAndImmutableAssetCache,
    noImmutableCacheOnHtmlDocumentsHygiene,
    strictPassed,
    configsFound,
    targetFileCount: targetFiles.length,
    recommendations,
  };

  if (opts.json) {
    process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  } else {
    emitHuman(
      `[${SKILL_SLUG}] netlifyTomlConfigReady=${netlifyTomlConfigReady} targetFilesFound=${targetFilesFound} pinnedNodeAndContextEnvironments=${pinnedNodeAndContextEnvironments} apiRedirectPrecedenceBeforeSpaFallback=${apiRedirectPrecedenceBeforeSpaFallback} securityHeadersAndImmutableAssetCache=${securityHeadersAndImmutableAssetCache} noImmutableCacheOnHtmlDocumentsHygiene=${noImmutableCacheOnHtmlDocumentsHygiene} strictPassed=${strictPassed}`,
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
