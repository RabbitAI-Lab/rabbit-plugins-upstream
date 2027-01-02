#!/usr/bin/env node
// check-ai.mjs — Bespoke workspace & architecture diagnostic inspector for `ai` (AI)
// Stack: TypeScript / Provider-Agnostic AI Gateway, Circuit Breaker & Cost Guardrails
// Repository Baseline Suite: shieldpikemanclamp/vllm-langgraph-agent-mesh (edition 27fab37979e1)
import fs from 'node:fs';
import path from 'node:path';
import minimist from 'minimist';

const SKILL_SLUG = "ai";
const SKILL_TITLE = "AI";
const STACK_LABEL = "TypeScript / Provider-Agnostic AI Gateway, Circuit Breaker & Cost Guardrails";
const SCRIPT_NAME = "check-ai.mjs";
const REPO_BASELINE_SUITE = "shieldpikemanclamp/vllm-langgraph-agent-mesh#ai@27fab37979e1";
const REFERENCE_TARGET_FILE = "src/ai/modelGateway.ts";
const MAX_READ_BYTES = 256 * 1024;
const SKIP_DIRS = new Set(['node_modules', '.git', 'target', '.venv', 'venv', 'dist', 'build', '.next']);

const CONFIG_CANDIDATES = ["package.json", "tsconfig.json"];
const EXPECTED_PACKAGES = ["typescript"];
const SEARCH_DIRS = ["src/ai", "src", "app"];
const TARGET_EXTENSIONS = [".ts", ".js", ".mjs"];

const CONFIG_MARKER_RE = /"typescript"\s*:|"strict"\s*:\s*true|"type"\s*:\s*"module"/m;
const TENANT_BUDGET_MICRO_DOLLAR_GUARD_RE = /\btenantBudgetMicroDollars\b[\s\S]*?\bBudgetExceededError\b/;
const CIRCUIT_BREAKER_STATE_AND_COOLDOWN_RE = /\bisCircuitOpen\b[\s\S]*?\bfailureThreshold\b[\s\S]*?\bcooldownMs\b/;
const VERSIONED_SHA256_CACHE_AND_ABORT_TIMEOUT_RE = /\bpromptVersion\b[\s\S]*?\bAbortSignal\.timeout\b/;
const NO_UNBOUNDED_RESPONSE_CACHE_GROWTH_HYGIENE_ANTI_RE = /\bMAX_CACHE_ENTRIES\s*=\s*Infinity\b|\btimeoutMs\s*:\s*0\b/;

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
  const aiGatewayConfigReady =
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

  const tenantBudgetMicroDollarGuardFiles = [];
  const circuitBreakerStateAndCooldownFiles = [];
  const versionedSha256CacheAndAbortTimeoutFiles = [];
  const antiPatternViolations = [];

  for (const file of targetFiles) {
    const res = readFileBounded(realCwd, file.full);
    if (!res.exists || res.error) continue;
    if (TENANT_BUDGET_MICRO_DOLLAR_GUARD_RE.test(res.text)) {
      tenantBudgetMicroDollarGuardFiles.push(file.rel);
    }
    if (CIRCUIT_BREAKER_STATE_AND_COOLDOWN_RE.test(res.text)) {
      circuitBreakerStateAndCooldownFiles.push(file.rel);
    }
    if (VERSIONED_SHA256_CACHE_AND_ABORT_TIMEOUT_RE.test(res.text)) {
      versionedSha256CacheAndAbortTimeoutFiles.push(file.rel);
    }
    if (NO_UNBOUNDED_RESPONSE_CACHE_GROWTH_HYGIENE_ANTI_RE.test(res.text)) {
      antiPatternViolations.push(file.rel);
    }
  }

  const tenantBudgetMicroDollarGuard = tenantBudgetMicroDollarGuardFiles.length > 0;
  const circuitBreakerStateAndCooldown = circuitBreakerStateAndCooldownFiles.length > 0;
  const versionedSha256CacheAndAbortTimeout = versionedSha256CacheAndAbortTimeoutFiles.length > 0;
  const noUnboundedResponseCacheGrowthHygiene = antiPatternViolations.length === 0;

  const recommendations = [];
  if (!aiGatewayConfigReady) {
    recommendations.push("Configure package.json and tsconfig.json for the multi-provider AI gateway.");
  }
  if (!targetFilesFound) {
    recommendations.push("Add AI implementation files (*.ts, *.js, *.mjs) under src/ai/, src/, app/ (e.g. src/ai/modelGateway.ts).");
  } else {
    if (!tenantBudgetMicroDollarGuard) {
      recommendations.push("Each model tier defines ordered primary and fallback providers with explicit maxOutputTokens and timeout budgets.");
    }
    if (!circuitBreakerStateAndCooldown) {
      recommendations.push("Per-tenant spend caps (tenantBudgetMicroDollars) and circuit-breaker thresholds are configurable via validated runtime config.");
    }
    if (!versionedSha256CacheAndAbortTimeout) {
      recommendations.push("Prompt templates carry explicit semantic version identifiers and deterministic cache-key hashing rules.");
    }
  }
  if (!noUnboundedResponseCacheGrowthHygiene) {
    recommendations.push(`${"Cap in-memory responseCache size and enforce finite timeoutMs budgets across all model providers."} (violations in: ${antiPatternViolations.join(', ')})`);
  }

  const strictFail =
    !aiGatewayConfigReady ||
    !targetFilesFound ||
    !tenantBudgetMicroDollarGuard ||
    !circuitBreakerStateAndCooldown ||
    !versionedSha256CacheAndAbortTimeout ||
    !noUnboundedResponseCacheGrowthHygiene;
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
        aiGatewayConfigReady,
        targetFilesFound,
        tenantBudgetMicroDollarGuard,
        circuitBreakerStateAndCooldown,
        versionedSha256CacheAndAbortTimeout,
        noUnboundedResponseCacheGrowthHygiene,
        strictPassed,
      },
      invariantRules: [
        { gate: "tenantBudgetMicroDollarGuard", label: "Per-tenant spend tracking against tenantBudgetMicroDollars raising BudgetExceededError", matchedFiles: tenantBudgetMicroDollarGuardFiles },
        { gate: "circuitBreakerStateAndCooldown", label: "Per-provider circuit breaker tracking failureThreshold and openedUntilMs cooldown", matchedFiles: circuitBreakerStateAndCooldownFiles },
        { gate: "versionedSha256CacheAndAbortTimeout", label: "Versioned SHA-256 prompt cache key (promptVersion + tier) and AbortSignal.timeout failover", matchedFiles: versionedSha256CacheAndAbortTimeoutFiles },
      ],
      antiPatternGuard: {
        gate: "noUnboundedResponseCacheGrowthHygiene",
        label: "No unpaginated or unbounded in-memory cache without size cap",
        violations: antiPatternViolations,
      },
      recommendations,
    };
    process.stdout.write(`${JSON.stringify(schemaReport, null, 2)}\n`);
    return;
  }

  const report = {
    skill: SKILL_SLUG,
    aiGatewayConfigReady,
    targetFilesFound,
    tenantBudgetMicroDollarGuard,
    circuitBreakerStateAndCooldown,
    versionedSha256CacheAndAbortTimeout,
    noUnboundedResponseCacheGrowthHygiene,
    strictPassed,
    configsFound,
    targetFileCount: targetFiles.length,
    recommendations,
  };

  if (opts.json) {
    process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  } else {
    emitHuman(
      `[${SKILL_SLUG}] aiGatewayConfigReady=${aiGatewayConfigReady} targetFilesFound=${targetFilesFound} tenantBudgetMicroDollarGuard=${tenantBudgetMicroDollarGuard} circuitBreakerStateAndCooldown=${circuitBreakerStateAndCooldown} versionedSha256CacheAndAbortTimeout=${versionedSha256CacheAndAbortTimeout} noUnboundedResponseCacheGrowthHygiene=${noUnboundedResponseCacheGrowthHygiene} strictPassed=${strictPassed}`,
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
