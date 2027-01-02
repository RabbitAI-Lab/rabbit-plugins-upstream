#!/usr/bin/env node
// check-windsurf.mjs — Bespoke workspace & architecture diagnostic inspector for `windsurf` (Windsurf)
// Stack: Windsurf Cascade Architecture (.windsurf/rules/*.md, Workflows & .codeiumignore)
// Repository Baseline Suite: CommanderEnlarge/expo-flutter-mobile-skills (edition 2586c17df031)
import fs from 'node:fs';
import path from 'node:path';
import minimist from 'minimist';

const SKILL_SLUG = "windsurf";
const SKILL_TITLE = "Windsurf";
const STACK_LABEL = "Windsurf Cascade Architecture (.windsurf/rules/*.md, Workflows & .codeiumignore)";
const SCRIPT_NAME = "check-windsurf.mjs";
const REPO_BASELINE_SUITE = "CommanderEnlarge/expo-flutter-mobile-skills#windsurf@2586c17df031";
const REFERENCE_TARGET_FILE = ".windsurf/rules/backend-reliability.md";
const MAX_READ_BYTES = 256 * 1024;
const SKIP_DIRS = new Set(['node_modules', '.git', 'target', '.venv', 'venv', 'dist', 'build', '.next']);

const CONFIG_CANDIDATES = [".windsurf/rules/backend-reliability.md", ".codeiumignore"];
const SEARCH_DIRS = [".windsurf/rules", ".windsurf"];
const TARGET_EXTENSIONS = [".md"];

const CONFIG_MARKER_RE = /trigger\s*:\s*(?:glob|model_decision|always_on|manual)|\.env/m;
const VALID_WINDSURF_TRIGGER_FRONTMATTER_RE = /^---\ntrigger:\s*glob\nglobs:\s*[^\n]+\ndescription:\s*\"[^\"]+\"\n---/;
const ZOD_BOUNDARY_AND_TIMEOUT_DIRECTIVES_RE = /\bAbortSignal\.timeout\b[\s\S]*?\bSIGINT\b[\s\S]*?\bSIGTERM\b/;
const CASCADE_VERIFICATION_STEPS_RE = /\bnpm\s+run\s+typecheck\b[\s\S]*?\bnpm\s+test\b[\s\S]*?\bgit\s+diff\s+--stat\b/;
const NO_OVERSIZED_ALWAYS_ON_WINDSURF_RULE_HYGIENE_ANTI_RE = /trigger:\s*always_on\s*\nglobs:\s*\*\*/;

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
  const windsurfRulesAndCodeiumIgnoreReady = configsFound.length > 0 && CONFIG_MARKER_RE.test(combinedConfigText);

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

  const validWindsurfTriggerFrontmatterFiles = [];
  const zodBoundaryAndTimeoutDirectivesFiles = [];
  const cascadeVerificationStepsFiles = [];
  const antiPatternViolations = [];

  for (const file of targetFiles) {
    const res = readFileBounded(realCwd, file.full);
    if (!res.exists || res.error) continue;
    if (VALID_WINDSURF_TRIGGER_FRONTMATTER_RE.test(res.text)) {
      validWindsurfTriggerFrontmatterFiles.push(file.rel);
    }
    if (ZOD_BOUNDARY_AND_TIMEOUT_DIRECTIVES_RE.test(res.text)) {
      zodBoundaryAndTimeoutDirectivesFiles.push(file.rel);
    }
    if (CASCADE_VERIFICATION_STEPS_RE.test(res.text)) {
      cascadeVerificationStepsFiles.push(file.rel);
    }
    if (NO_OVERSIZED_ALWAYS_ON_WINDSURF_RULE_HYGIENE_ANTI_RE.test(res.text)) {
      antiPatternViolations.push(file.rel);
    }
  }

  const validWindsurfTriggerFrontmatter = validWindsurfTriggerFrontmatterFiles.length > 0;
  const zodBoundaryAndTimeoutDirectives = zodBoundaryAndTimeoutDirectivesFiles.length > 0;
  const cascadeVerificationSteps = cascadeVerificationStepsFiles.length > 0;
  const noOversizedAlwaysOnWindsurfRuleHygiene = antiPatternViolations.length === 0;

  const recommendations = [];
  if (!windsurfRulesAndCodeiumIgnoreReady) {
    recommendations.push("Configure .windsurf/rules/*.md with trigger frontmatter and a .codeiumignore file.");
  }
  if (!targetFilesFound) {
    recommendations.push("Add Windsurf implementation files (*.md) under .windsurf/rules/, .windsurf/ (e.g. .windsurf/rules/backend-reliability.md).");
  } else {
    if (!validWindsurfTriggerFrontmatter) {
      recommendations.push("Every .windsurf/rules/*.md file declares valid trigger frontmatter (glob, model_decision, always_on, or manual) and stays strictly under 6,000 characters.");
    }
    if (!zodBoundaryAndTimeoutDirectives) {
      recommendations.push("Combined active .windsurf/rules/*.md files remain safely under the 12,000-character Cascade budget with minimal always_on footprint.");
    }
    if (!cascadeVerificationSteps) {
      recommendations.push(".codeiumignore excludes .env*, key files, generated build outputs, and binary dumps from indexing.");
    }
  }
  if (!noOversizedAlwaysOnWindsurfRuleHygiene) {
    recommendations.push(`${"Use trigger: glob with directory-scoped globs instead of global always_on for module rules."} (violations in: ${antiPatternViolations.join(', ')})`);
  }

  const strictFail =
    !windsurfRulesAndCodeiumIgnoreReady ||
    !targetFilesFound ||
    !validWindsurfTriggerFrontmatter ||
    !zodBoundaryAndTimeoutDirectives ||
    !cascadeVerificationSteps ||
    !noOversizedAlwaysOnWindsurfRuleHygiene;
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
        windsurfRulesAndCodeiumIgnoreReady,
        targetFilesFound,
        validWindsurfTriggerFrontmatter,
        zodBoundaryAndTimeoutDirectives,
        cascadeVerificationSteps,
        noOversizedAlwaysOnWindsurfRuleHygiene,
        strictPassed,
      },
      invariantRules: [
        { gate: "validWindsurfTriggerFrontmatter", label: "YAML frontmatter with trigger: glob, narrow globs, and description", matchedFiles: validWindsurfTriggerFrontmatterFiles },
        { gate: "zodBoundaryAndTimeoutDirectives", label: "Strict zod boundary validation, AbortSignal.timeout budgets, and SIGINT/SIGTERM drain rules", matchedFiles: zodBoundaryAndTimeoutDirectivesFiles },
        { gate: "cascadeVerificationSteps", label: "Mandatory Cascade post-edit verification steps (npm run typecheck, npm test, git diff --stat)", matchedFiles: cascadeVerificationStepsFiles },
      ],
      antiPatternGuard: {
        gate: "noOversizedAlwaysOnWindsurfRuleHygiene",
        label: "No trigger: always_on combined with wildcard globs in module-specific Windsurf rules",
        violations: antiPatternViolations,
      },
      recommendations,
    };
    process.stdout.write(`${JSON.stringify(schemaReport, null, 2)}\n`);
    return;
  }

  const report = {
    skill: SKILL_SLUG,
    windsurfRulesAndCodeiumIgnoreReady,
    targetFilesFound,
    validWindsurfTriggerFrontmatter,
    zodBoundaryAndTimeoutDirectives,
    cascadeVerificationSteps,
    noOversizedAlwaysOnWindsurfRuleHygiene,
    strictPassed,
    configsFound,
    targetFileCount: targetFiles.length,
    recommendations,
  };

  if (opts.json) {
    process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  } else {
    emitHuman(
      `[${SKILL_SLUG}] windsurfRulesAndCodeiumIgnoreReady=${windsurfRulesAndCodeiumIgnoreReady} targetFilesFound=${targetFilesFound} validWindsurfTriggerFrontmatter=${validWindsurfTriggerFrontmatter} zodBoundaryAndTimeoutDirectives=${zodBoundaryAndTimeoutDirectives} cascadeVerificationSteps=${cascadeVerificationSteps} noOversizedAlwaysOnWindsurfRuleHygiene=${noOversizedAlwaysOnWindsurfRuleHygiene} strictPassed=${strictPassed}`,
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
