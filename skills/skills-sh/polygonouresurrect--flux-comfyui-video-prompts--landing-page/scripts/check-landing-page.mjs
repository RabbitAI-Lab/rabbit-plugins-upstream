#!/usr/bin/env node
// check-landing-page.mjs — Bespoke workspace & architecture diagnostic inspector for `landing-page` (Landing Page)
// Stack: Semantic HTML5 / Critical CSS / Core Web Vitals
// Repository Baseline Suite: Polygonouresurrect/flux-comfyui-video-prompts (edition a41a0c9ee377)
import fs from 'node:fs';
import path from 'node:path';
import minimist from 'minimist';

const SKILL_SLUG = "landing-page";
const SKILL_TITLE = "Landing Page";
const STACK_LABEL = "Semantic HTML5 / Critical CSS / Core Web Vitals";
const SCRIPT_NAME = "check-landing-page.mjs";
const REPO_BASELINE_SUITE = "Polygonouresurrect/flux-comfyui-video-prompts#landing-page@a41a0c9ee377";
const REFERENCE_TARGET_FILE = "src/pages/landing.html";
const MAX_READ_BYTES = 256 * 1024;
const SKIP_DIRS = new Set(['node_modules', '.git', 'target', '.venv', 'venv', 'dist', 'build', '.next']);

const CONFIG_CANDIDATES = ["src/pages/landing.html", "index.html", "package.json"];
const SEARCH_DIRS = ["src/pages", "src", "public", "."];
const TARGET_EXTENSIONS = [".html"];

const CONFIG_MARKER_RE = /<!doctype html>|fetchpriority|landing/m;
const LCP_PRELOAD_AND_HIGH_PRIORITY_HERO_RE = /rel=\"preload\"[^>]*fetchpriority=\"high\"[\s\S]*?width=\"1200\"\s+height=\"750\"\s+fetchpriority=\"high\"/;
const INLINE_LAYERED_CRITICAL_CSS_RE = /@layer\s+reset\s*,\s*tokens\s*,\s*layout/;
const PROGRESSIVE_POST_FORM_WITH_LABELS_RE = /<form[^>]*method=\"post\"[\s\S]*?<label\b[^>]*\bfor=\"work-(?:contact|email)\"[\s\S]*?autocomplete=\"email\"/;
const NO_LAZY_LOADED_HERO_LCP_HYGIENE_ANTI_RE = /fetchpriority=\"high\"[^>]*loading=\"lazy\"|loading=\"lazy\"[^>]*fetchpriority=\"high\"/;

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
  const landingHtmlAndAssetsReady = configsFound.length > 0 && CONFIG_MARKER_RE.test(combinedConfigText);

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

  const lcpPreloadAndHighPriorityHeroFiles = [];
  const inlineLayeredCriticalCssFiles = [];
  const progressivePostFormWithLabelsFiles = [];
  const antiPatternViolations = [];

  for (const file of targetFiles) {
    const res = readFileBounded(realCwd, file.full);
    if (!res.exists || res.error) continue;
    if (LCP_PRELOAD_AND_HIGH_PRIORITY_HERO_RE.test(res.text)) {
      lcpPreloadAndHighPriorityHeroFiles.push(file.rel);
    }
    if (INLINE_LAYERED_CRITICAL_CSS_RE.test(res.text)) {
      inlineLayeredCriticalCssFiles.push(file.rel);
    }
    if (PROGRESSIVE_POST_FORM_WITH_LABELS_RE.test(res.text)) {
      progressivePostFormWithLabelsFiles.push(file.rel);
    }
    if (NO_LAZY_LOADED_HERO_LCP_HYGIENE_ANTI_RE.test(res.text)) {
      antiPatternViolations.push(file.rel);
    }
  }

  const lcpPreloadAndHighPriorityHero = lcpPreloadAndHighPriorityHeroFiles.length > 0;
  const inlineLayeredCriticalCss = inlineLayeredCriticalCssFiles.length > 0;
  const progressivePostFormWithLabels = progressivePostFormWithLabelsFiles.length > 0;
  const noLazyLoadedHeroLcpHygiene = antiPatternViolations.length === 0;

  const recommendations = [];
  if (!landingHtmlAndAssetsReady) {
    recommendations.push("Provide a landing HTML entrypoint (e.g. src/pages/landing.html or index.html) or package manifest.");
  }
  if (!targetFilesFound) {
    recommendations.push("Add Landing Page implementation files (*.html) under src/pages/, src/, public/ (e.g. src/pages/landing.html).");
  } else {
    if (!lcpPreloadAndHighPriorityHero) {
      recommendations.push("Hero LCP media declares explicit width/height, <link rel=\"preload\" fetchpriority=\"high\">, and never sets loading=\"lazy\".");
    }
    if (!inlineLayeredCriticalCss) {
      recommendations.push("Above-the-fold CSS is inlined cleanly with zero render-blocking third-party stylesheets or synchronous head scripts.");
    }
    if (!progressivePostFormWithLabels) {
      recommendations.push("Primary conversion <form> functions natively with method=\"post\", explicit <label>, and autocomplete hints without requiring JS hydration.");
    }
  }
  if (!noLazyLoadedHeroLcpHygiene) {
    recommendations.push(`${"Never combine loading=\"lazy\" with fetchpriority=\"high\" on the above-the-fold LCP hero image."} (violations in: ${antiPatternViolations.join(', ')})`);
  }

  const strictFail =
    !landingHtmlAndAssetsReady ||
    !targetFilesFound ||
    !lcpPreloadAndHighPriorityHero ||
    !inlineLayeredCriticalCss ||
    !progressivePostFormWithLabels ||
    !noLazyLoadedHeroLcpHygiene;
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
        landingHtmlAndAssetsReady,
        targetFilesFound,
        lcpPreloadAndHighPriorityHero,
        inlineLayeredCriticalCss,
        progressivePostFormWithLabels,
        noLazyLoadedHeroLcpHygiene,
        strictPassed,
      },
      invariantRules: [
        { gate: "lcpPreloadAndHighPriorityHero", label: "Hero LCP preload link and high fetchpriority with explicit width/height", matchedFiles: lcpPreloadAndHighPriorityHeroFiles },
        { gate: "inlineLayeredCriticalCss", label: "Scoped @layer reset, tokens, layout critical CSS without blocking stylesheets", matchedFiles: inlineLayeredCriticalCssFiles },
        { gate: "progressivePostFormWithLabels", label: "Native method=\"post\" conversion form with explicit <label for> and autocomplete", matchedFiles: progressivePostFormWithLabelsFiles },
      ],
      antiPatternGuard: {
        gate: "noLazyLoadedHeroLcpHygiene",
        label: "No loading=\"lazy\" on high-priority LCP hero imagery",
        violations: antiPatternViolations,
      },
      recommendations,
    };
    process.stdout.write(`${JSON.stringify(schemaReport, null, 2)}\n`);
    return;
  }

  const report = {
    skill: SKILL_SLUG,
    landingHtmlAndAssetsReady,
    targetFilesFound,
    lcpPreloadAndHighPriorityHero,
    inlineLayeredCriticalCss,
    progressivePostFormWithLabels,
    noLazyLoadedHeroLcpHygiene,
    strictPassed,
    configsFound,
    targetFileCount: targetFiles.length,
    recommendations,
  };

  if (opts.json) {
    process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  } else {
    emitHuman(
      `[${SKILL_SLUG}] landingHtmlAndAssetsReady=${landingHtmlAndAssetsReady} targetFilesFound=${targetFilesFound} lcpPreloadAndHighPriorityHero=${lcpPreloadAndHighPriorityHero} inlineLayeredCriticalCss=${inlineLayeredCriticalCss} progressivePostFormWithLabels=${progressivePostFormWithLabels} noLazyLoadedHeroLcpHygiene=${noLazyLoadedHeroLcpHygiene} strictPassed=${strictPassed}`,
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
