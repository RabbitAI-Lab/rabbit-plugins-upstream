#!/usr/bin/env node
// check-cursor.mjs — Bespoke workspace & architecture diagnostic inspector for `cursor` (Cursor)
// Stack: Cursor IDE Rules (.cursor/rules/*.mdc) & MCP Governance
// Repository Baseline Suite: CommanderEnlarge/expo-flutter-mobile-skills (edition 61eeef7f76e3)
import fs from 'node:fs';
import path from 'node:path';
import minimist from 'minimist';

const SKILL_SLUG = "cursor";
const SKILL_TITLE = "Cursor";
const STACK_LABEL = "Cursor IDE Rules (.cursor/rules/*.mdc) & MCP Governance";
const SCRIPT_NAME = "check-cursor.mjs";
const REPO_BASELINE_SUITE = "CommanderEnlarge/expo-flutter-mobile-skills#cursor@61eeef7f76e3";
const REFERENCE_TARGET_FILE = ".cursor/rules/service-contracts.mdc";
const MAX_READ_BYTES = 256 * 1024;
const SKIP_DIRS = new Set(['node_modules', '.git', 'target', '.venv', 'venv', 'dist', 'build', '.next']);

const CONFIG_CANDIDATES = [".cursor/rules/service-contracts.mdc", ".cursorignore", ".cursor/mcp.json"];
const SEARCH_DIRS = [".cursor/rules", ".cursor"];
const TARGET_EXTENSIONS = [".mdc"];

const CONFIG_MARKER_RE = /description\s*:|globs\s*:|alwaysApply\s*:/m;
const VALID_MDC_YAML_FRONTMATTER_RE = /^---\n[\s\S]*?\bdescription\s*:[\s\S]*?\bglobs\s*:[\s\S]*?\balwaysApply\s*:\s*(?:false|true)\n---/;
const INPUT_BOUNDARY_AND_TIMEOUT_RULES_RE = /\bAbortSignal\.timeout\b[\s\S]*?\bconcurrency\b/;
const POST_EDIT_VERIFICATION_COMMANDS_RE = /\bnpm\s+run\s+typecheck\b[\s\S]*?\bgit\s+diff\s+--stat\b/;
const NO_WILDCARD_EVERYTHING_ALWAYS_APPLY_HYGIENE_ANTI_RE = /globs\s*:\s*\[\s*['\"]\*\*\/\*['\"]\s*\][\s\S]{0,80}alwaysApply\s*:\s*true/;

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
  const cursorMdcRulesAndIgnoreReady = configsFound.length > 0 && CONFIG_MARKER_RE.test(combinedConfigText);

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

  const validMdcYamlFrontmatterFiles = [];
  const inputBoundaryAndTimeoutRulesFiles = [];
  const postEditVerificationCommandsFiles = [];
  const antiPatternViolations = [];

  for (const file of targetFiles) {
    const res = readFileBounded(realCwd, file.full);
    if (!res.exists || res.error) continue;
    if (VALID_MDC_YAML_FRONTMATTER_RE.test(res.text)) {
      validMdcYamlFrontmatterFiles.push(file.rel);
    }
    if (INPUT_BOUNDARY_AND_TIMEOUT_RULES_RE.test(res.text)) {
      inputBoundaryAndTimeoutRulesFiles.push(file.rel);
    }
    if (POST_EDIT_VERIFICATION_COMMANDS_RE.test(res.text)) {
      postEditVerificationCommandsFiles.push(file.rel);
    }
    if (NO_WILDCARD_EVERYTHING_ALWAYS_APPLY_HYGIENE_ANTI_RE.test(res.text)) {
      antiPatternViolations.push(file.rel);
    }
  }

  const validMdcYamlFrontmatter = validMdcYamlFrontmatterFiles.length > 0;
  const inputBoundaryAndTimeoutRules = inputBoundaryAndTimeoutRulesFiles.length > 0;
  const postEditVerificationCommands = postEditVerificationCommandsFiles.length > 0;
  const noWildcardEverythingAlwaysApplyHygiene = antiPatternViolations.length === 0;

  const recommendations = [];
  if (!cursorMdcRulesAndIgnoreReady) {
    recommendations.push("Configure .cursor/rules/*.mdc with YAML frontmatter and a .cursorignore file.");
  }
  if (!targetFilesFound) {
    recommendations.push("Add Cursor implementation files (*.mdc) under .cursor/rules/, .cursor/ (e.g. .cursor/rules/service-contracts.mdc).");
  } else {
    if (!validMdcYamlFrontmatter) {
      recommendations.push("Every .cursor/rules/*.mdc file has valid YAML frontmatter, concise length (< 150 lines), and narrow globs unless strictly global.");
    }
    if (!inputBoundaryAndTimeoutRules) {
      recommendations.push(".cursorignore blocks .env*, private keys, build outputs, and large vendor/lock artifacts from indexing.");
    }
    if (!postEditVerificationCommands) {
      recommendations.push(".cursor/mcp.json pins server versions, enforces workspace root confinement, and contains zero hardcoded secrets.");
    }
  }
  if (!noWildcardEverythingAlwaysApplyHygiene) {
    recommendations.push(`${"Do not combine wildcard globs: [\"**/*\"] with alwaysApply: true in .cursor/rules/*.mdc files."} (violations in: ${antiPatternViolations.join(', ')})`);
  }

  const strictFail =
    !cursorMdcRulesAndIgnoreReady ||
    !targetFilesFound ||
    !validMdcYamlFrontmatter ||
    !inputBoundaryAndTimeoutRules ||
    !postEditVerificationCommands ||
    !noWildcardEverythingAlwaysApplyHygiene;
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
        cursorMdcRulesAndIgnoreReady,
        targetFilesFound,
        validMdcYamlFrontmatter,
        inputBoundaryAndTimeoutRules,
        postEditVerificationCommands,
        noWildcardEverythingAlwaysApplyHygiene,
        strictPassed,
      },
      invariantRules: [
        { gate: "validMdcYamlFrontmatter", label: "YAML frontmatter with description, narrow globs, and explicit alwaysApply flag", matchedFiles: validMdcYamlFrontmatterFiles },
        { gate: "inputBoundaryAndTimeoutRules", label: "Explicit route boundary validation and AbortSignal.timeout I/O budget rules", matchedFiles: inputBoundaryAndTimeoutRulesFiles },
        { gate: "postEditVerificationCommands", label: "Concrete post-edit verification commands (npm run typecheck, npm test, git diff --stat)", matchedFiles: postEditVerificationCommandsFiles },
      ],
      antiPatternGuard: {
        gate: "noWildcardEverythingAlwaysApplyHygiene",
        label: "No redundant wildcard globs: [\"**/*\"] combined with alwaysApply: true",
        violations: antiPatternViolations,
      },
      recommendations,
    };
    process.stdout.write(`${JSON.stringify(schemaReport, null, 2)}\n`);
    return;
  }

  const report = {
    skill: SKILL_SLUG,
    cursorMdcRulesAndIgnoreReady,
    targetFilesFound,
    validMdcYamlFrontmatter,
    inputBoundaryAndTimeoutRules,
    postEditVerificationCommands,
    noWildcardEverythingAlwaysApplyHygiene,
    strictPassed,
    configsFound,
    targetFileCount: targetFiles.length,
    recommendations,
  };

  if (opts.json) {
    process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  } else {
    emitHuman(
      `[${SKILL_SLUG}] cursorMdcRulesAndIgnoreReady=${cursorMdcRulesAndIgnoreReady} targetFilesFound=${targetFilesFound} validMdcYamlFrontmatter=${validMdcYamlFrontmatter} inputBoundaryAndTimeoutRules=${inputBoundaryAndTimeoutRules} postEditVerificationCommands=${postEditVerificationCommands} noWildcardEverythingAlwaysApplyHygiene=${noWildcardEverythingAlwaysApplyHygiene} strictPassed=${strictPassed}`,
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
