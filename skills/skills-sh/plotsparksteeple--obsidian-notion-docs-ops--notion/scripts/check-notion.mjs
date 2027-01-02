#!/usr/bin/env node
// check-notion.mjs — Bespoke workspace & architecture diagnostic inspector for `notion` (Notion)
// Stack: TypeScript / Notion API 2022-06-28, Cursor Pagination, 3 RPS Rate Limiting & Block Sync
// Repository Baseline Suite: plotsparksteeple/obsidian-notion-docs-ops (edition a0cd20a4b298)
import fs from 'node:fs';
import path from 'node:path';
import minimist from 'minimist';

const SKILL_SLUG = "notion";
const SKILL_TITLE = "Notion";
const STACK_LABEL = "TypeScript / Notion API 2022-06-28, Cursor Pagination, 3 RPS Rate Limiting & Block Sync";
const SCRIPT_NAME = "check-notion.mjs";
const REPO_BASELINE_SUITE = "plotsparksteeple/obsidian-notion-docs-ops#notion@a0cd20a4b298";
const REFERENCE_TARGET_FILE = "src/integrations/notionDatabaseSync.ts";
const MAX_READ_BYTES = 256 * 1024;
const SKIP_DIRS = new Set(['node_modules', '.git', 'target', '.venv', 'venv', 'dist', 'build', '.next']);

const CONFIG_CANDIDATES = ["package.json", "tsconfig.json"];
const EXPECTED_PACKAGES = ["@notionhq/client", "typescript"];
const SEARCH_DIRS = ["src/integrations", "src", "app"];
const TARGET_EXTENSIONS = [".ts", ".js", ".mjs"];

const CONFIG_MARKER_RE = /"@notionhq\/client"\s*:|"typescript"\s*:|"type"\s*:\s*"module"/m;
const PINNED_NOTION_VERSION_AND_BOUNDED_CURSOR_LOOP_RE = /\bNOTION_VERSION\s*=\s*'2022-06-28'[\s\S]*?\bpage_size\s*:\s*100\b[\s\S]*?'Notion-Version'\s*:\s*NOTION_VERSION/;
const RATE_LIMIT429_RETRY_AFTER_AND_PACING_RE = /\bMIN_REQUEST_INTERVAL_MS\s*=\s*350\b[\s\S]*?\bres\.status\s*===\s*429\b[\s\S]*?\bres\.headers\.get\s*\(\s*'Retry-After'\s*\)/;
const DEFENSIVE_PROPERTY_PARSING_AND_INCREMENTAL_FILTER_RE = /\blast_edited_time\b[\s\S]*?\bp\.properties\?\.Name\?\.title\b[\s\S]*?\bBoolean\s*\(\s*p\.archived\s*\)/;
const NO_UNCHECKED_NOTION_TITLE_INDEX_ZERO_HYGIENE_ANTI_RE = /\bp\.properties\.Name\.title\[0\]\.plain_text\b/;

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
  const notionSyncTsConfigReady =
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

  const pinnedNotionVersionAndBoundedCursorLoopFiles = [];
  const rateLimit429RetryAfterAndPacingFiles = [];
  const defensivePropertyParsingAndIncrementalFilterFiles = [];
  const antiPatternViolations = [];

  for (const file of targetFiles) {
    const res = readFileBounded(realCwd, file.full);
    if (!res.exists || res.error) continue;
    if (PINNED_NOTION_VERSION_AND_BOUNDED_CURSOR_LOOP_RE.test(res.text)) {
      pinnedNotionVersionAndBoundedCursorLoopFiles.push(file.rel);
    }
    if (RATE_LIMIT429_RETRY_AFTER_AND_PACING_RE.test(res.text)) {
      rateLimit429RetryAfterAndPacingFiles.push(file.rel);
    }
    if (DEFENSIVE_PROPERTY_PARSING_AND_INCREMENTAL_FILTER_RE.test(res.text)) {
      defensivePropertyParsingAndIncrementalFilterFiles.push(file.rel);
    }
    if (NO_UNCHECKED_NOTION_TITLE_INDEX_ZERO_HYGIENE_ANTI_RE.test(res.text)) {
      antiPatternViolations.push(file.rel);
    }
  }

  const pinnedNotionVersionAndBoundedCursorLoop = pinnedNotionVersionAndBoundedCursorLoopFiles.length > 0;
  const rateLimit429RetryAfterAndPacing = rateLimit429RetryAfterAndPacingFiles.length > 0;
  const defensivePropertyParsingAndIncrementalFilter = defensivePropertyParsingAndIncrementalFilterFiles.length > 0;
  const noUncheckedNotionTitleIndexZeroHygiene = antiPatternViolations.length === 0;

  const recommendations = [];
  if (!notionSyncTsConfigReady) {
    recommendations.push("Configure package.json and strict tsconfig.json for the Notion database sync service.");
  }
  if (!targetFilesFound) {
    recommendations.push("Add Notion implementation files (*.ts, *.js, *.mjs) under src/integrations/, src/, app/ (e.g. src/integrations/notionDatabaseSync.ts).");
  } else {
    if (!pinnedNotionVersionAndBoundedCursorLoop) {
      recommendations.push("Every Notion API request sets an explicit Notion-Version: 2022-06-28 header and loads NOTION_API_KEY from environment variables.");
    }
    if (!rateLimit429RetryAfterAndPacing) {
      recommendations.push("Cursor pagination loops check both has_more and next_cursor while enforcing page_size <= 100 and a hard maxPages ceiling.");
    }
    if (!defensivePropertyParsingAndIncrementalFilter) {
      recommendations.push("HTTP 429 responses honor Retry-After headers with clamped backoff and proactive >= 350ms inter-page pacing.");
    }
  }
  if (!noUncheckedNotionTitleIndexZeroHygiene) {
    recommendations.push(`${"Join the full title/rich_text array with optional chaining ((p.properties?.Name?.title ?? []).map(...).join('')) instead of indexing [0] blindly."} (violations in: ${antiPatternViolations.join(', ')})`);
  }

  const strictFail =
    !notionSyncTsConfigReady ||
    !targetFilesFound ||
    !pinnedNotionVersionAndBoundedCursorLoop ||
    !rateLimit429RetryAfterAndPacing ||
    !defensivePropertyParsingAndIncrementalFilter ||
    !noUncheckedNotionTitleIndexZeroHygiene;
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
        notionSyncTsConfigReady,
        targetFilesFound,
        pinnedNotionVersionAndBoundedCursorLoop,
        rateLimit429RetryAfterAndPacing,
        defensivePropertyParsingAndIncrementalFilter,
        noUncheckedNotionTitleIndexZeroHygiene,
        strictPassed,
      },
      invariantRules: [
        { gate: "pinnedNotionVersionAndBoundedCursorLoop", label: "Pinned NOTION_VERSION = '2022-06-28' header, page_size: 100, and bounded maxPages cursor pagination", matchedFiles: pinnedNotionVersionAndBoundedCursorLoopFiles },
        { gate: "rateLimit429RetryAfterAndPacing", label: "HTTP 429 Retry-After header backoff with MAX_RETRIES and proactive MIN_REQUEST_INTERVAL_MS (350ms) pacing", matchedFiles: rateLimit429RetryAfterAndPacingFiles },
        { gate: "defensivePropertyParsingAndIncrementalFilter", label: "Incremental last_edited_time filter, null-safe optional chaining on properties, and Boolean(p.archived) propagation", matchedFiles: defensivePropertyParsingAndIncrementalFilterFiles },
      ],
      antiPatternGuard: {
        gate: "noUncheckedNotionTitleIndexZeroHygiene",
        label: "No unguarded p.properties.Name.title[0].plain_text access that throws on empty title cells",
        violations: antiPatternViolations,
      },
      recommendations,
    };
    process.stdout.write(`${JSON.stringify(schemaReport, null, 2)}\n`);
    return;
  }

  const report = {
    skill: SKILL_SLUG,
    notionSyncTsConfigReady,
    targetFilesFound,
    pinnedNotionVersionAndBoundedCursorLoop,
    rateLimit429RetryAfterAndPacing,
    defensivePropertyParsingAndIncrementalFilter,
    noUncheckedNotionTitleIndexZeroHygiene,
    strictPassed,
    configsFound,
    targetFileCount: targetFiles.length,
    recommendations,
  };

  if (opts.json) {
    process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  } else {
    emitHuman(
      `[${SKILL_SLUG}] notionSyncTsConfigReady=${notionSyncTsConfigReady} targetFilesFound=${targetFilesFound} pinnedNotionVersionAndBoundedCursorLoop=${pinnedNotionVersionAndBoundedCursorLoop} rateLimit429RetryAfterAndPacing=${rateLimit429RetryAfterAndPacing} defensivePropertyParsingAndIncrementalFilter=${defensivePropertyParsingAndIncrementalFilter} noUncheckedNotionTitleIndexZeroHygiene=${noUncheckedNotionTitleIndexZeroHygiene} strictPassed=${strictPassed}`,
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
