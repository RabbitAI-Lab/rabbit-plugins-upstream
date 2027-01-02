#!/usr/bin/env node
// check-seo-kit.mjs — Bespoke workspace & architecture diagnostic inspector for `seo-kit` (SEO Kit)
// Stack: TypeScript / Schema.org JSON-LD Graph, Canonical URLs, Hreflang & Sitemap Sharding
// Repository Baseline Suite: CricketPrize/technical-seo-growth-kit (edition 5ed382667b77)
import fs from 'node:fs';
import path from 'node:path';
import minimist from 'minimist';

const SKILL_SLUG = "seo-kit";
const SKILL_TITLE = "SEO Kit";
const STACK_LABEL = "TypeScript / Schema.org JSON-LD Graph, Canonical URLs, Hreflang & Sitemap Sharding";
const SCRIPT_NAME = "check-seo-kit.mjs";
const REPO_BASELINE_SUITE = "CricketPrize/technical-seo-growth-kit#seo-kit@5ed382667b77";
const REFERENCE_TARGET_FILE = "src/seo/metadataGraphBuilder.ts";
const MAX_READ_BYTES = 256 * 1024;
const SKIP_DIRS = new Set(['node_modules', '.git', 'target', '.venv', 'venv', 'dist', 'build', '.next']);

const CONFIG_CANDIDATES = ["package.json", "tsconfig.json"];
const EXPECTED_PACKAGES = ["typescript"];
const SEARCH_DIRS = ["src/seo", "src", "app"];
const TARGET_EXTENSIONS = [".ts", ".tsx"];

const CONFIG_MARKER_RE = /"typescript"\s*:|"type"\s*:\s*"module"/m;
const CANONICAL_URL_NORMALIZER_AND_TRACKING_STRIP_RE = /\bTRACKING_PARAMS\b[\s\S]*?\bexport\s+function\s+normalizeCanonicalUrl\b[\s\S]*?\burl\.protocol\s*=\s*\"https:\"[\s\S]*?\burl\.searchParams\.sort\s*\(\s*\)/;
const UNICODE_ESCAPED_SAFE_JSON_LD_GRAPH_RE = /\bexport\s+function\s+serializeSafeJsonLd\b[\s\S]*?\\\\u003c[\s\S]*?\\\\u003e[\s\S]*?\\\\u0026[\s\S]*?\"@graph\"/;
const X_DEFAULT_HREFLANG_AND50K_SITEMAP_SHARDING_RE = /\bSITEMAP_MAX_URLS\s*=\s*50_000\b[\s\S]*?link\.hreflang\s*===\s*\"x-default\"[\s\S]*?\bexport\s+function\s+shardSitemapUrls\b/;
const NO_UNESCAPED_JSON_STRINGIFY_IN_SCRIPT_TAG_HYGIENE_ANTI_RE = /<script\s+type=\"application\/ld\+json\">\$\{JSON\.stringify/;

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
  const seoKitTsConfigReady =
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

  const canonicalUrlNormalizerAndTrackingStripFiles = [];
  const unicodeEscapedSafeJsonLdGraphFiles = [];
  const xDefaultHreflangAnd50kSitemapShardingFiles = [];
  const antiPatternViolations = [];

  for (const file of targetFiles) {
    const res = readFileBounded(realCwd, file.full);
    if (!res.exists || res.error) continue;
    if (CANONICAL_URL_NORMALIZER_AND_TRACKING_STRIP_RE.test(res.text)) {
      canonicalUrlNormalizerAndTrackingStripFiles.push(file.rel);
    }
    if (UNICODE_ESCAPED_SAFE_JSON_LD_GRAPH_RE.test(res.text)) {
      unicodeEscapedSafeJsonLdGraphFiles.push(file.rel);
    }
    if (X_DEFAULT_HREFLANG_AND50K_SITEMAP_SHARDING_RE.test(res.text)) {
      xDefaultHreflangAnd50kSitemapShardingFiles.push(file.rel);
    }
    if (NO_UNESCAPED_JSON_STRINGIFY_IN_SCRIPT_TAG_HYGIENE_ANTI_RE.test(res.text)) {
      antiPatternViolations.push(file.rel);
    }
  }

  const canonicalUrlNormalizerAndTrackingStrip = canonicalUrlNormalizerAndTrackingStripFiles.length > 0;
  const unicodeEscapedSafeJsonLdGraph = unicodeEscapedSafeJsonLdGraphFiles.length > 0;
  const xDefaultHreflangAnd50kSitemapSharding = xDefaultHreflangAnd50kSitemapShardingFiles.length > 0;
  const noUnescapedJsonStringifyInScriptTagHygiene = antiPatternViolations.length === 0;

  const recommendations = [];
  if (!seoKitTsConfigReady) {
    recommendations.push("Configure package.json and strict tsconfig.json for SEO Kit metadata builders.");
  }
  if (!targetFilesFound) {
    recommendations.push("Add SEO Kit implementation files (*.ts, *.tsx) under src/seo/, src/, app/ (e.g. src/seo/metadataGraphBuilder.ts).");
  } else {
    if (!canonicalUrlNormalizerAndTrackingStrip) {
      recommendations.push("normalizeCanonicalUrl enforces HTTPS, lowercased hostnames, sorted non-tracking query parameters, and stripped fragments.");
    }
    if (!unicodeEscapedSafeJsonLdGraph) {
      recommendations.push("JSON-LD serialization escapes <, >, and & via Unicode escapes inside a single Schema.org @graph linked by stable @id URIs.");
    }
    if (!xDefaultHreflangAnd50kSitemapSharding) {
      recommendations.push("hreflang builders enforce x-default fallback entries and sitemap sharding caps every file strictly at 50_000 URLs.");
    }
  }
  if (!noUnescapedJsonStringifyInScriptTagHygiene) {
    recommendations.push(`${"Always serialize JSON-LD through serializeSafeJsonLd() escaping <, >, and & to prevent </script> breakout XSS."} (violations in: ${antiPatternViolations.join(', ')})`);
  }

  const strictFail =
    !seoKitTsConfigReady ||
    !targetFilesFound ||
    !canonicalUrlNormalizerAndTrackingStrip ||
    !unicodeEscapedSafeJsonLdGraph ||
    !xDefaultHreflangAnd50kSitemapSharding ||
    !noUnescapedJsonStringifyInScriptTagHygiene;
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
        seoKitTsConfigReady,
        targetFilesFound,
        canonicalUrlNormalizerAndTrackingStrip,
        unicodeEscapedSafeJsonLdGraph,
        xDefaultHreflangAnd50kSitemapSharding,
        noUnescapedJsonStringifyInScriptTagHygiene,
        strictPassed,
      },
      invariantRules: [
        { gate: "canonicalUrlNormalizerAndTrackingStrip", label: "normalizeCanonicalUrl enforcing https:, lowercase hostname, stripped hash, deleted TRACKING_PARAMS (utm_*, gclid, fbclid), and sorted searchParams", matchedFiles: canonicalUrlNormalizerAndTrackingStripFiles },
        { gate: "unicodeEscapedSafeJsonLdGraph", label: "serializeSafeJsonLd escaping '<', '>', and '&' to \\u003c/\\u003e/\\u0026 inside linked @graph (@id #website / #webpage)", matchedFiles: unicodeEscapedSafeJsonLdGraphFiles },
        { gate: "xDefaultHreflangAnd50kSitemapSharding", label: "Automatic x-default hreflang fallback and shardSitemapUrls capping shards at SITEMAP_MAX_URLS = 50_000", matchedFiles: xDefaultHreflangAnd50kSitemapShardingFiles },
      ],
      antiPatternGuard: {
        gate: "noUnescapedJsonStringifyInScriptTagHygiene",
        label: "No raw unescaped JSON.stringify(graphPayload) injected directly into <script type=\"application/ld+json\">",
        violations: antiPatternViolations,
      },
      recommendations,
    };
    process.stdout.write(`${JSON.stringify(schemaReport, null, 2)}\n`);
    return;
  }

  const report = {
    skill: SKILL_SLUG,
    seoKitTsConfigReady,
    targetFilesFound,
    canonicalUrlNormalizerAndTrackingStrip,
    unicodeEscapedSafeJsonLdGraph,
    xDefaultHreflangAnd50kSitemapSharding,
    noUnescapedJsonStringifyInScriptTagHygiene,
    strictPassed,
    configsFound,
    targetFileCount: targetFiles.length,
    recommendations,
  };

  if (opts.json) {
    process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  } else {
    emitHuman(
      `[${SKILL_SLUG}] seoKitTsConfigReady=${seoKitTsConfigReady} targetFilesFound=${targetFilesFound} canonicalUrlNormalizerAndTrackingStrip=${canonicalUrlNormalizerAndTrackingStrip} unicodeEscapedSafeJsonLdGraph=${unicodeEscapedSafeJsonLdGraph} xDefaultHreflangAnd50kSitemapSharding=${xDefaultHreflangAnd50kSitemapSharding} noUnescapedJsonStringifyInScriptTagHygiene=${noUnescapedJsonStringifyInScriptTagHygiene} strictPassed=${strictPassed}`,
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
