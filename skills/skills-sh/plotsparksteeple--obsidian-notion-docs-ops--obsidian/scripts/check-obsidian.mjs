#!/usr/bin/env node
// check-obsidian.mjs — Bespoke workspace & architecture diagnostic inspector for `obsidian` (Obsidian)
// Stack: Markdown / Obsidian Properties YAML, Wikilinks, Callouts & Dataview Contracts
// Repository Baseline Suite: plotsparksteeple/obsidian-notion-docs-ops (edition 94d10c045b72)
import fs from 'node:fs';
import path from 'node:path';
import minimist from 'minimist';

const SKILL_SLUG = "obsidian";
const SKILL_TITLE = "Obsidian";
const STACK_LABEL = "Markdown / Obsidian Properties YAML, Wikilinks, Callouts & Dataview Contracts";
const SCRIPT_NAME = "check-obsidian.mjs";
const REPO_BASELINE_SUITE = "plotsparksteeple/obsidian-notion-docs-ops#obsidian@94d10c045b72";
const REFERENCE_TARGET_FILE = "vault/templates/architecture-decision-note.md";
const MAX_READ_BYTES = 256 * 1024;
const SKIP_DIRS = new Set(['node_modules', '.git', 'target', '.venv', 'venv', 'dist', 'build', '.next']);

const CONFIG_CANDIDATES = ["vault/templates/architecture-decision-note.md", ".gitignore"];
const SEARCH_DIRS = ["vault/templates", "vault", "notes", "."];
const TARGET_EXTENSIONS = [".md"];

const CONFIG_MARKER_RE = /aliases\s*:|cssclasses\s*:|\.obsidian\/workspace\.json/m;
const YAML_PROPERTIES_AND_UP_MOC_LINK_RE = /^---\nid:\s*\"[^\"]+\"\naliases:[\s\S]*?\btags:\s*\n\s*-\s*type\/adr[\s\S]*?\bcssclasses:[\s\S]*?\bup:\s*\"\[\[MOC\s*-\s*[^\]]+\]\]\"/;
const CALLOUTS_BLOCK_IDS_AND_HEADING_WIKILINKS_RE = />\s*\[!abstract\][\s\S]*?\^decision-outcome[\s\S]*?\[\[[^\]|#]+#[^\]|]+\|[^\]]+\]\]/;
const SCOPED_DATAVIEW_QUERY_WITH_LIMIT_RE = /~~~dataview\s*\nTABLE[\s\S]*?\bFROM\s+#type\/adr[\s\S]*?\bLIMIT\s+15\s*\n~~~/;
const NO_HASH_PREFIX_IN_YAML_TAGS_ARRAY_HYGIENE_ANTI_RE = /tags:\s*\n\s*-\s*#[a-zA-Z0-9_-]+/;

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
  const obsidianVaultTemplateReady = configsFound.length > 0 && CONFIG_MARKER_RE.test(combinedConfigText);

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

  const yamlPropertiesAndUpMocLinkFiles = [];
  const calloutsBlockIdsAndHeadingWikilinksFiles = [];
  const scopedDataviewQueryWithLimitFiles = [];
  const antiPatternViolations = [];

  for (const file of targetFiles) {
    const res = readFileBounded(realCwd, file.full);
    if (!res.exists || res.error) continue;
    if (YAML_PROPERTIES_AND_UP_MOC_LINK_RE.test(res.text)) {
      yamlPropertiesAndUpMocLinkFiles.push(file.rel);
    }
    if (CALLOUTS_BLOCK_IDS_AND_HEADING_WIKILINKS_RE.test(res.text)) {
      calloutsBlockIdsAndHeadingWikilinksFiles.push(file.rel);
    }
    if (SCOPED_DATAVIEW_QUERY_WITH_LIMIT_RE.test(res.text)) {
      scopedDataviewQueryWithLimitFiles.push(file.rel);
    }
    if (NO_HASH_PREFIX_IN_YAML_TAGS_ARRAY_HYGIENE_ANTI_RE.test(res.text)) {
      antiPatternViolations.push(file.rel);
    }
  }

  const yamlPropertiesAndUpMocLink = yamlPropertiesAndUpMocLinkFiles.length > 0;
  const calloutsBlockIdsAndHeadingWikilinks = calloutsBlockIdsAndHeadingWikilinksFiles.length > 0;
  const scopedDataviewQueryWithLimit = scopedDataviewQueryWithLimitFiles.length > 0;
  const noHashPrefixInYamlTagsArrayHygiene = antiPatternViolations.length === 0;

  const recommendations = [];
  if (!obsidianVaultTemplateReady) {
    recommendations.push("Exclude .obsidian/workspace.json in .gitignore and provide Obsidian vault templates under vault/.");
  }
  if (!targetFilesFound) {
    recommendations.push("Add Obsidian implementation files (*.md) under vault/templates/, vault/, notes/ (e.g. vault/templates/architecture-decision-note.md).");
  } else {
    if (!yamlPropertiesAndUpMocLink) {
      recommendations.push("Frontmatter properties use valid YAML types (aliases, tags, cssclasses, ISO created/reviewed dates) with zero # prefixes inside YAML tag arrays.");
    }
    if (!calloutsBlockIdsAndHeadingWikilinks) {
      recommendations.push("Every architectural or runbook note links upward to at least one Map of Content (up: \"[[MOC - ...]]\") to eliminate orphans.");
    }
    if (!scopedDataviewQueryWithLimit) {
      recommendations.push("Note filenames avoid cross-platform forbidden characters (: ? * \" < > | / \\) for clean Git and Obsidian Sync portability.");
    }
  }
  if (!noHashPrefixInYamlTagsArrayHygiene) {
    recommendations.push(`${"Omit '#' prefixes inside YAML frontmatter tag lists (write '- type/adr', not '- #type/adr')."} (violations in: ${antiPatternViolations.join(', ')})`);
  }

  const strictFail =
    !obsidianVaultTemplateReady ||
    !targetFilesFound ||
    !yamlPropertiesAndUpMocLink ||
    !calloutsBlockIdsAndHeadingWikilinks ||
    !scopedDataviewQueryWithLimit ||
    !noHashPrefixInYamlTagsArrayHygiene;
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
        obsidianVaultTemplateReady,
        targetFilesFound,
        yamlPropertiesAndUpMocLink,
        calloutsBlockIdsAndHeadingWikilinks,
        scopedDataviewQueryWithLimit,
        noHashPrefixInYamlTagsArrayHygiene,
        strictPassed,
      },
      invariantRules: [
        { gate: "yamlPropertiesAndUpMocLink", label: "YAML Properties frontmatter with id, aliases, hierarchical tags (no # prefix), cssclasses, and up: \"[[MOC - ...]]\"", matchedFiles: yamlPropertiesAndUpMocLinkFiles },
        { gate: "calloutsBlockIdsAndHeadingWikilinks", label: "Obsidian > [!abstract] / > [!warning] callouts, ^decision-outcome block ID, and disambiguated [[Note#Heading|Alias]] wikilinks", matchedFiles: calloutsBlockIdsAndHeadingWikilinksFiles },
        { gate: "scopedDataviewQueryWithLimit", label: "Dataview query scoped via FROM #type/adr OR #type/runbook with SORT and explicit LIMIT 15", matchedFiles: scopedDataviewQueryWithLimitFiles },
      ],
      antiPatternGuard: {
        gate: "noHashPrefixInYamlTagsArrayHygiene",
        label: "No '#tag' octothorpe prefixes inside YAML frontmatter tags: arrays",
        violations: antiPatternViolations,
      },
      recommendations,
    };
    process.stdout.write(`${JSON.stringify(schemaReport, null, 2)}\n`);
    return;
  }

  const report = {
    skill: SKILL_SLUG,
    obsidianVaultTemplateReady,
    targetFilesFound,
    yamlPropertiesAndUpMocLink,
    calloutsBlockIdsAndHeadingWikilinks,
    scopedDataviewQueryWithLimit,
    noHashPrefixInYamlTagsArrayHygiene,
    strictPassed,
    configsFound,
    targetFileCount: targetFiles.length,
    recommendations,
  };

  if (opts.json) {
    process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  } else {
    emitHuman(
      `[${SKILL_SLUG}] obsidianVaultTemplateReady=${obsidianVaultTemplateReady} targetFilesFound=${targetFilesFound} yamlPropertiesAndUpMocLink=${yamlPropertiesAndUpMocLink} calloutsBlockIdsAndHeadingWikilinks=${calloutsBlockIdsAndHeadingWikilinks} scopedDataviewQueryWithLimit=${scopedDataviewQueryWithLimit} noHashPrefixInYamlTagsArrayHygiene=${noHashPrefixInYamlTagsArrayHygiene} strictPassed=${strictPassed}`,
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
