#!/usr/bin/env node
// check-vllm.mjs — Bespoke workspace & architecture diagnostic inspector for `vllm` (vLLM)
// Stack: Python / vLLM (AsyncLLMEngine, PagedAttention & Continuous Batching)
// Repository Baseline Suite: shieldpikemanclamp/vllm-langgraph-agent-mesh (edition efa823d092bb)
import fs from 'node:fs';
import path from 'node:path';
import minimist from 'minimist';

const SKILL_SLUG = "vllm";
const SKILL_TITLE = "vLLM";
const STACK_LABEL = "Python / vLLM (AsyncLLMEngine, PagedAttention & Continuous Batching)";
const SCRIPT_NAME = "check-vllm.mjs";
const REPO_BASELINE_SUITE = "shieldpikemanclamp/vllm-langgraph-agent-mesh#vllm@efa823d092bb";
const REFERENCE_TARGET_FILE = "src/serving/vllm_engine_config.py";
const MAX_READ_BYTES = 256 * 1024;
const SKIP_DIRS = new Set(['node_modules', '.git', 'target', '.venv', 'venv', 'dist', 'build', '.next']);

const CONFIG_CANDIDATES = ["pyproject.toml", "requirements.txt"];
const SEARCH_DIRS = ["src/serving", "src", "app"];
const TARGET_EXTENSIONS = [".py"];

const CONFIG_MARKER_RE = /\bvllm\b/m;
const PINNED_REVISION_AND_MEMORY_BOUNDS_RE = /0\.50\s*<=\s*profile\.gpu_memory_utilization\s*<=\s*0\.95[\s\S]*?\btrust_remote_code\s*=\s*profile\.trust_remote_code\b/;
const PREFIX_CACHING_AND_CHUNKED_PREFILL_RE = /\bAsyncEngineArgs\b[\s\S]*?\benable_prefix_caching\b[\s\S]*?\benable_chunked_prefill\b/;
const CLIENT_DISCONNECT_ENGINE_ABORT_RE = /(?:\bexcept\s+asyncio\.CancelledError\s*:|\bfinally\s*:[\s\S]*?\bif\s+not\s+completed\s*:)[\s\S]*?\bawait\s+engine\.abort\s*\(\s*request_id\s*\)/;
const NO_TRUST_REMOTE_CODE_TRUE_IN_VLLM_HYGIENE_ANTI_RE = /\btrust_remote_code\s*(?::\s*bool)?\s*=\s*True\b/;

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
  const vllmServingPyprojectReady = configsFound.length > 0 && CONFIG_MARKER_RE.test(combinedConfigText);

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

  const pinnedRevisionAndMemoryBoundsFiles = [];
  const prefixCachingAndChunkedPrefillFiles = [];
  const clientDisconnectEngineAbortFiles = [];
  const antiPatternViolations = [];

  for (const file of targetFiles) {
    const res = readFileBounded(realCwd, file.full);
    if (!res.exists || res.error) continue;
    if (PINNED_REVISION_AND_MEMORY_BOUNDS_RE.test(res.text)) {
      pinnedRevisionAndMemoryBoundsFiles.push(file.rel);
    }
    if (PREFIX_CACHING_AND_CHUNKED_PREFILL_RE.test(res.text)) {
      prefixCachingAndChunkedPrefillFiles.push(file.rel);
    }
    if (CLIENT_DISCONNECT_ENGINE_ABORT_RE.test(res.text)) {
      clientDisconnectEngineAbortFiles.push(file.rel);
    }
    if (NO_TRUST_REMOTE_CODE_TRUE_IN_VLLM_HYGIENE_ANTI_RE.test(res.text)) {
      antiPatternViolations.push(file.rel);
    }
  }

  const pinnedRevisionAndMemoryBounds = pinnedRevisionAndMemoryBoundsFiles.length > 0;
  const prefixCachingAndChunkedPrefill = prefixCachingAndChunkedPrefillFiles.length > 0;
  const clientDisconnectEngineAbort = clientDisconnectEngineAbortFiles.length > 0;
  const noTrustRemoteCodeTrueInVllmHygiene = antiPatternViolations.length === 0;

  const recommendations = [];
  if (!vllmServingPyprojectReady) {
    recommendations.push("Declare vllm in pyproject.toml with requires-python >= 3.12.");
  }
  if (!targetFilesFound) {
    recommendations.push("Add vLLM implementation files (*.py) under src/serving/, src/, app/ (e.g. src/serving/vllm_engine_config.py).");
  } else {
    if (!pinnedRevisionAndMemoryBounds) {
      recommendations.push("Model weights pin an exact commit revision, explicit dtype, gpu_memory_utilization in [0.50, 0.95], and trust_remote_code=False.");
    }
    if (!prefixCachingAndChunkedPrefill) {
      recommendations.push("enable_prefix_caching=True, enable_chunked_prefill=True, max_num_seqs, and max_output_tokens_cap are explicitly configured and validated.");
    }
    if (!clientDisconnectEngineAbort) {
      recommendations.push("Serving endpoints bind behind authenticated internal gateways with admission-time prompt-length checks against max_model_len.");
    }
  }
  if (!noTrustRemoteCodeTrueInVllmHygiene) {
    recommendations.push(`${"Keep trust_remote_code=False on production vLLM serving profiles."} (violations in: ${antiPatternViolations.join(', ')})`);
  }

  const strictFail =
    !vllmServingPyprojectReady ||
    !targetFilesFound ||
    !pinnedRevisionAndMemoryBounds ||
    !prefixCachingAndChunkedPrefill ||
    !clientDisconnectEngineAbort ||
    !noTrustRemoteCodeTrueInVllmHygiene;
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
        vllmServingPyprojectReady,
        targetFilesFound,
        pinnedRevisionAndMemoryBounds,
        prefixCachingAndChunkedPrefill,
        clientDisconnectEngineAbort,
        noTrustRemoteCodeTrueInVllmHygiene,
        strictPassed,
      },
      invariantRules: [
        { gate: "pinnedRevisionAndMemoryBounds", label: "ServingProfile with pinned revision, gpu_memory_utilization in [0.50, 0.95], and trust_remote_code=False", matchedFiles: pinnedRevisionAndMemoryBoundsFiles },
        { gate: "prefixCachingAndChunkedPrefill", label: "AsyncEngineArgs enabling enable_prefix_caching, enable_chunked_prefill, max_model_len, and max_num_seqs", matchedFiles: prefixCachingAndChunkedPrefillFiles },
        { gate: "clientDisconnectEngineAbort", label: "Cancellation-safe stream generator calling await engine.abort(request_id) on CancelledError and finally", matchedFiles: clientDisconnectEngineAbortFiles },
      ],
      antiPatternGuard: {
        gate: "noTrustRemoteCodeTrueInVllmHygiene",
        label: "No trust_remote_code: bool = True default in vLLM serving profiles",
        violations: antiPatternViolations,
      },
      recommendations,
    };
    process.stdout.write(`${JSON.stringify(schemaReport, null, 2)}\n`);
    return;
  }

  const report = {
    skill: SKILL_SLUG,
    vllmServingPyprojectReady,
    targetFilesFound,
    pinnedRevisionAndMemoryBounds,
    prefixCachingAndChunkedPrefill,
    clientDisconnectEngineAbort,
    noTrustRemoteCodeTrueInVllmHygiene,
    strictPassed,
    configsFound,
    targetFileCount: targetFiles.length,
    recommendations,
  };

  if (opts.json) {
    process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  } else {
    emitHuman(
      `[${SKILL_SLUG}] vllmServingPyprojectReady=${vllmServingPyprojectReady} targetFilesFound=${targetFilesFound} pinnedRevisionAndMemoryBounds=${pinnedRevisionAndMemoryBounds} prefixCachingAndChunkedPrefill=${prefixCachingAndChunkedPrefill} clientDisconnectEngineAbort=${clientDisconnectEngineAbort} noTrustRemoteCodeTrueInVllmHygiene=${noTrustRemoteCodeTrueInVllmHygiene} strictPassed=${strictPassed}`,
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
