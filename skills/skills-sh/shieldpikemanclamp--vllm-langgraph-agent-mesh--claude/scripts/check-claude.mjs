#!/usr/bin/env node
// check-claude.mjs — Bespoke workspace & architecture diagnostic inspector for `claude` (Claude)
// Stack: Python / Anthropic SDK (anthropic) Extended Thinking & Tool Loop
// Repository Baseline Suite: shieldpikemanclamp/vllm-langgraph-agent-mesh (edition e0d59f9adfee)
import fs from 'node:fs';
import path from 'node:path';
import minimist from 'minimist';

const SKILL_SLUG = "claude";
const SKILL_TITLE = "Claude";
const STACK_LABEL = "Python / Anthropic SDK (anthropic) Extended Thinking & Tool Loop";
const SCRIPT_NAME = "check-claude.mjs";
const REPO_BASELINE_SUITE = "shieldpikemanclamp/vllm-langgraph-agent-mesh#claude@e0d59f9adfee";
const REFERENCE_TARGET_FILE = "src/ai/claude_tool_runner.py";
const MAX_READ_BYTES = 256 * 1024;
const SKIP_DIRS = new Set(['node_modules', '.git', 'target', '.venv', 'venv', 'dist', 'build', '.next']);

const CONFIG_CANDIDATES = ["pyproject.toml", "requirements.txt", "uv.lock"];
const SEARCH_DIRS = ["src/ai", "src", "app"];
const TARGET_EXTENSIONS = [".py"];

const CONFIG_MARKER_RE = /\banthropic\b/m;
const THINKING_BUDGET_STRICTLY_BELOW_MAX_TOKENS_RE = /\bmax_tokens\s*<=\s*thinking_budget_tokens\b[\s\S]*?thinking\s*=\s*\{\s*\"type\"\s*:\s*\"enabled\"/;
const THINKING_SIGNATURE_AND_REDACTED_BLOCK_PRESERVATION_RE = /\"signature\"\s*:\s*block\.signature[\s\S]*?\"redacted_thinking\"\s*,\s*\"data\"\s*:\s*block\.data/;
const BOUNDED_MAX_TURNS_AND_TOOL_OUTPUT_CAP_RE = /\bMAX_TOOL_OUTPUT_CHARS\b[\s\S]*?\brange\s*\(\s*max_turns\s*\)[\s\S]*?\"is_error\"\s*:\s*True/;
const NO_TEMPERATURE_WITH_EXTENDED_THINKING_HYGIENE_ANTI_RE = /thinking\s*=\s*\{[^}]*\}[\s\S]{0,80}temperature\s*=\s*0\.[1-9]/;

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
  const claudeAnthropicPyprojectReady = configsFound.length > 0 && CONFIG_MARKER_RE.test(combinedConfigText);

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

  const thinkingBudgetStrictlyBelowMaxTokensFiles = [];
  const thinkingSignatureAndRedactedBlockPreservationFiles = [];
  const boundedMaxTurnsAndToolOutputCapFiles = [];
  const antiPatternViolations = [];

  for (const file of targetFiles) {
    const res = readFileBounded(realCwd, file.full);
    if (!res.exists || res.error) continue;
    if (THINKING_BUDGET_STRICTLY_BELOW_MAX_TOKENS_RE.test(res.text)) {
      thinkingBudgetStrictlyBelowMaxTokensFiles.push(file.rel);
    }
    if (THINKING_SIGNATURE_AND_REDACTED_BLOCK_PRESERVATION_RE.test(res.text)) {
      thinkingSignatureAndRedactedBlockPreservationFiles.push(file.rel);
    }
    if (BOUNDED_MAX_TURNS_AND_TOOL_OUTPUT_CAP_RE.test(res.text)) {
      boundedMaxTurnsAndToolOutputCapFiles.push(file.rel);
    }
    if (NO_TEMPERATURE_WITH_EXTENDED_THINKING_HYGIENE_ANTI_RE.test(res.text)) {
      antiPatternViolations.push(file.rel);
    }
  }

  const thinkingBudgetStrictlyBelowMaxTokens = thinkingBudgetStrictlyBelowMaxTokensFiles.length > 0;
  const thinkingSignatureAndRedactedBlockPreservation = thinkingSignatureAndRedactedBlockPreservationFiles.length > 0;
  const boundedMaxTurnsAndToolOutputCap = boundedMaxTurnsAndToolOutputCapFiles.length > 0;
  const noTemperatureWithExtendedThinkingHygiene = antiPatternViolations.length === 0;

  const recommendations = [];
  if (!claudeAnthropicPyprojectReady) {
    recommendations.push("Declare anthropic in pyproject.toml with requires-python >= 3.12.");
  }
  if (!targetFilesFound) {
    recommendations.push("Add Claude implementation files (*.py) under src/ai/, src/, app/ (e.g. src/ai/claude_tool_runner.py).");
  } else {
    if (!thinkingBudgetStrictlyBelowMaxTokens) {
      recommendations.push("max_tokens strictly exceeds thinking.budget_tokens on every extended-thinking call with no conflicting temperature flags.");
    }
    if (!thinkingSignatureAndRedactedBlockPreservation) {
      recommendations.push("Assistant thinking and redacted_thinking blocks retain exact signature/data attributes across multi-turn tool calls.");
    }
    if (!boundedMaxTurnsAndToolOutputCap) {
      recommendations.push("Every tool loop declares a finite max_turns cap and caps serialized tool_result outputs to MAX_TOOL_OUTPUT_CHARS.");
    }
  }
  if (!noTemperatureWithExtendedThinkingHygiene) {
    recommendations.push(`${"Do not pass conflicting non-1.0 temperature settings when extended thinking is enabled."} (violations in: ${antiPatternViolations.join(', ')})`);
  }

  const strictFail =
    !claudeAnthropicPyprojectReady ||
    !targetFilesFound ||
    !thinkingBudgetStrictlyBelowMaxTokens ||
    !thinkingSignatureAndRedactedBlockPreservation ||
    !boundedMaxTurnsAndToolOutputCap ||
    !noTemperatureWithExtendedThinkingHygiene;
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
        claudeAnthropicPyprojectReady,
        targetFilesFound,
        thinkingBudgetStrictlyBelowMaxTokens,
        thinkingSignatureAndRedactedBlockPreservation,
        boundedMaxTurnsAndToolOutputCap,
        noTemperatureWithExtendedThinkingHygiene,
        strictPassed,
      },
      invariantRules: [
        { gate: "thinkingBudgetStrictlyBelowMaxTokens", label: "Validation that max_tokens > thinking_budget_tokens with thinking={'type': 'enabled', 'budget_tokens': ...}", matchedFiles: thinkingBudgetStrictlyBelowMaxTokensFiles },
        { gate: "thinkingSignatureAndRedactedBlockPreservation", label: "Exact preservation of thinking signature and redacted_thinking data blocks across tool turns", matchedFiles: thinkingSignatureAndRedactedBlockPreservationFiles },
        { gate: "boundedMaxTurnsAndToolOutputCap", label: "Finite range(max_turns) tool loop with MAX_TOOL_OUTPUT_CHARS truncation and is_error: True handling", matchedFiles: boundedMaxTurnsAndToolOutputCapFiles },
      ],
      antiPatternGuard: {
        gate: "noTemperatureWithExtendedThinkingHygiene",
        label: "No incompatible temperature != 1.0 parameter combined with extended thinking",
        violations: antiPatternViolations,
      },
      recommendations,
    };
    process.stdout.write(`${JSON.stringify(schemaReport, null, 2)}\n`);
    return;
  }

  const report = {
    skill: SKILL_SLUG,
    claudeAnthropicPyprojectReady,
    targetFilesFound,
    thinkingBudgetStrictlyBelowMaxTokens,
    thinkingSignatureAndRedactedBlockPreservation,
    boundedMaxTurnsAndToolOutputCap,
    noTemperatureWithExtendedThinkingHygiene,
    strictPassed,
    configsFound,
    targetFileCount: targetFiles.length,
    recommendations,
  };

  if (opts.json) {
    process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  } else {
    emitHuman(
      `[${SKILL_SLUG}] claudeAnthropicPyprojectReady=${claudeAnthropicPyprojectReady} targetFilesFound=${targetFilesFound} thinkingBudgetStrictlyBelowMaxTokens=${thinkingBudgetStrictlyBelowMaxTokens} thinkingSignatureAndRedactedBlockPreservation=${thinkingSignatureAndRedactedBlockPreservation} boundedMaxTurnsAndToolOutputCap=${boundedMaxTurnsAndToolOutputCap} noTemperatureWithExtendedThinkingHygiene=${noTemperatureWithExtendedThinkingHygiene} strictPassed=${strictPassed}`,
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
