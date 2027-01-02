#!/usr/bin/env node
// check-technical-seo.mjs — Bespoke workspace & architecture diagnostic inspector for `technical-seo` (Technical SEO)
// Stack: HTML / Canonical Link Graphs, JSON-LD Schema.org Structured Data, Crawl Directives & CWV
// Repository Baseline Suite: CricketPrize/technical-seo-growth-kit (edition defc936d98c4)
import fs from 'node:fs';
import path from 'node:path';
import minimist from 'minimist';

const SKILL_SLUG = "technical-seo";
const SKILL_TITLE = "Technical SEO";
const STACK_LABEL = "HTML / Canonical Link Graphs, JSON-LD Schema.org Structured Data, Crawl Directives & CWV";
const SCRIPT_NAME = "check-technical-seo.mjs";
const REPO_BASELINE_SUITE = "CricketPrize/technical-seo-growth-kit#technical-seo@defc936d98c4";
const REFERENCE_TARGET_FILE = "src/seo/product-detail-head.html";
const MAX_READ_BYTES = 256 * 1024;
const SKIP_DIRS = new Set(['node_modules', '.git', 'target', '.venv', 'venv', 'dist', 'build', '.next']);

const CONFIG_CANDIDATES = ["src/seo/product-detail-head.html", "public/robots.txt", "package.json"];
const SEARCH_DIRS = ["src/seo", "src", "public", "."];
const TARGET_EXTENSIONS = [".html"];

const CONFIG_MARKER_RE = /rel=\"canonical\"|application\/ld\+json|hreflang=\"x-default\"/m;
const SELF_REFERENCING_CANONICAL_AND_ROBOTS_META_RE = /name=\"robots\"\s+content=\"index,\s*follow,\s*max-image-preview:large[\s\S]*?<link\s+rel=\"canonical\"/;
const RECIPROCAL_HREFLANG_WITH_XDEFAULT_RE = /hreflang=\"en-US\"[\s\S]*?hreflang=\"de-DE\"[\s\S]*?hreflang=\"x-default\"/;
const LINKED_SCHEMA_ORG_JSON_LD_GRAPH_RE = /type=\"application\/ld\+json\"[\s\S]*?\"@graph\"\s*:\s*\[[\s\S]*?\"@type\"\s*:\s*\"BreadcrumbList\"[\s\S]*?\"@type\"\s*:\s*\"Product\"/;
const NO_CONFLICTING_NOINDEX_WITH_CANONICAL_PRODUCT_PAGE_HYGIENE_ANTI_RE = /name=\"robots\"\s+content=\"[^\"]*noindex/;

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
  const technicalSeoHtmlHeadReady = configsFound.length > 0 && CONFIG_MARKER_RE.test(combinedConfigText);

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

  const selfReferencingCanonicalAndRobotsMetaFiles = [];
  const reciprocalHreflangWithXDefaultFiles = [];
  const linkedSchemaOrgJsonLdGraphFiles = [];
  const antiPatternViolations = [];

  for (const file of targetFiles) {
    const res = readFileBounded(realCwd, file.full);
    if (!res.exists || res.error) continue;
    if (SELF_REFERENCING_CANONICAL_AND_ROBOTS_META_RE.test(res.text)) {
      selfReferencingCanonicalAndRobotsMetaFiles.push(file.rel);
    }
    if (RECIPROCAL_HREFLANG_WITH_XDEFAULT_RE.test(res.text)) {
      reciprocalHreflangWithXDefaultFiles.push(file.rel);
    }
    if (LINKED_SCHEMA_ORG_JSON_LD_GRAPH_RE.test(res.text)) {
      linkedSchemaOrgJsonLdGraphFiles.push(file.rel);
    }
    if (NO_CONFLICTING_NOINDEX_WITH_CANONICAL_PRODUCT_PAGE_HYGIENE_ANTI_RE.test(res.text)) {
      antiPatternViolations.push(file.rel);
    }
  }

  const selfReferencingCanonicalAndRobotsMeta = selfReferencingCanonicalAndRobotsMetaFiles.length > 0;
  const reciprocalHreflangWithXDefault = reciprocalHreflangWithXDefaultFiles.length > 0;
  const linkedSchemaOrgJsonLdGraph = linkedSchemaOrgJsonLdGraphFiles.length > 0;
  const noConflictingNoindexWithCanonicalProductPageHygiene = antiPatternViolations.length === 0;

  const recommendations = [];
  if (!technicalSeoHtmlHeadReady) {
    recommendations.push("Provide SSR HTML head templates (e.g. src/seo/product-detail-head.html) with canonical, hreflang, and JSON-LD.");
  }
  if (!targetFilesFound) {
    recommendations.push("Add Technical SEO implementation files (*.html) under src/seo/, src/, public/ (e.g. src/seo/product-detail-head.html).");
  } else {
    if (!selfReferencingCanonicalAndRobotsMeta) {
      recommendations.push("Every indexable page renders a single absolute HTTPS self-referencing <link rel=\"canonical\"> in initial SSR HTML.");
    }
    if (!reciprocalHreflangWithXDefault) {
      recommendations.push("Localized pages emit reciprocal hreflang links across all sibling locales plus hreflang=\"x-default\" pointing to HTTP 200 targets.");
    }
    if (!linkedSchemaOrgJsonLdGraph) {
      recommendations.push("JSON-LD <script type=\"application/ld+json\"> uses a linked @graph whose price, SKU, and availability match visible content.");
    }
  }
  if (!noConflictingNoindexWithCanonicalProductPageHygiene) {
    recommendations.push(`${"Never emit noindex on canonical indexable pages listed in sitemaps or hreflang clusters."} (violations in: ${antiPatternViolations.join(', ')})`);
  }

  const strictFail =
    !technicalSeoHtmlHeadReady ||
    !targetFilesFound ||
    !selfReferencingCanonicalAndRobotsMeta ||
    !reciprocalHreflangWithXDefault ||
    !linkedSchemaOrgJsonLdGraph ||
    !noConflictingNoindexWithCanonicalProductPageHygiene;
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
        technicalSeoHtmlHeadReady,
        targetFilesFound,
        selfReferencingCanonicalAndRobotsMeta,
        reciprocalHreflangWithXDefault,
        linkedSchemaOrgJsonLdGraph,
        noConflictingNoindexWithCanonicalProductPageHygiene,
        strictPassed,
      },
      invariantRules: [
        { gate: "selfReferencingCanonicalAndRobotsMeta", label: "Explicit robots meta (index, follow, max-image-preview:large) and <link rel=\"canonical\">", matchedFiles: selfReferencingCanonicalAndRobotsMetaFiles },
        { gate: "reciprocalHreflangWithXDefault", label: "Reciprocal <link rel=\"alternate\" hreflang=\"...\"> links including hreflang=\"x-default\"", matchedFiles: reciprocalHreflangWithXDefaultFiles },
        { gate: "linkedSchemaOrgJsonLdGraph", label: "application/ld+json script with @graph linking Organization, BreadcrumbList, and Product + Offer", matchedFiles: linkedSchemaOrgJsonLdGraphFiles },
      ],
      antiPatternGuard: {
        gate: "noConflictingNoindexWithCanonicalProductPageHygiene",
        label: "No accidental noindex directive on canonical indexable product pages",
        violations: antiPatternViolations,
      },
      recommendations,
    };
    process.stdout.write(`${JSON.stringify(schemaReport, null, 2)}\n`);
    return;
  }

  const report = {
    skill: SKILL_SLUG,
    technicalSeoHtmlHeadReady,
    targetFilesFound,
    selfReferencingCanonicalAndRobotsMeta,
    reciprocalHreflangWithXDefault,
    linkedSchemaOrgJsonLdGraph,
    noConflictingNoindexWithCanonicalProductPageHygiene,
    strictPassed,
    configsFound,
    targetFileCount: targetFiles.length,
    recommendations,
  };

  if (opts.json) {
    process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  } else {
    emitHuman(
      `[${SKILL_SLUG}] technicalSeoHtmlHeadReady=${technicalSeoHtmlHeadReady} targetFilesFound=${targetFilesFound} selfReferencingCanonicalAndRobotsMeta=${selfReferencingCanonicalAndRobotsMeta} reciprocalHreflangWithXDefault=${reciprocalHreflangWithXDefault} linkedSchemaOrgJsonLdGraph=${linkedSchemaOrgJsonLdGraph} noConflictingNoindexWithCanonicalProductPageHygiene=${noConflictingNoindexWithCanonicalProductPageHygiene} strictPassed=${strictPassed}`,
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
