#!/usr/bin/env node
// check-nodejs.mjs — Bespoke workspace & architecture diagnostic inspector for `nodejs` (Node.js)
// Stack: Node.js 22 LTS / HTTP core module, AsyncLocalStorage, Timeout Tuning & SIGTERM Drain
// Repository Baseline Suite: OrangeLegislator/typescript-turborepo-nx-skills (edition 0aec9a9864e6)
import fs from 'node:fs';
import path from 'node:path';
import minimist from 'minimist';

const SKILL_SLUG = "nodejs";
const SKILL_TITLE = "Node.js";
const STACK_LABEL = "Node.js 22 LTS / HTTP core module, AsyncLocalStorage, Timeout Tuning & SIGTERM Drain";
const SCRIPT_NAME = "check-nodejs.mjs";
const REPO_BASELINE_SUITE = "OrangeLegislator/typescript-turborepo-nx-skills#nodejs@0aec9a9864e6";
const REFERENCE_TARGET_FILE = "src/server/gracefulHttpServer.ts";
const MAX_READ_BYTES = 256 * 1024;
const SKIP_DIRS = new Set(['node_modules', '.git', 'target', '.venv', 'venv', 'dist', 'build', '.next']);

const CONFIG_CANDIDATES = ["package.json", "tsconfig.json"];
const EXPECTED_PACKAGES = ["@types/node", "typescript"];
const SEARCH_DIRS = ["src/server", "src", "app"];
const TARGET_EXTENSIONS = [".ts", ".js", ".mjs"];

const CONFIG_MARKER_RE = /"@types\/node"\s*:|"engines"\s*:|"type"\s*:\s*"module"/m;
const ASYNC_LOCAL_STORAGE_AND_BOUNDED_BODY_STREAM_RE = /\bnew\s+AsyncLocalStorage<RequestContext>\s*\(\s*\)[\s\S]*?\bMAX_BODY_BYTES\b[\s\S]*?\bstatusCode\s*:\s*413\b/;
const KEEP_ALIVE_HEADERS_AND_REQUEST_TIMEOUTS_RE = /\bserver\.keepAliveTimeout\s*=\s*65_000\b[\s\S]*?\bserver\.headersTimeout\s*=\s*66_000\b[\s\S]*?\bserver\.requestTimeout\s*=\s*30_000\b/;
const IDEMPOTENT_SIGTERM_DRAIN_AND_CLOSE_IDLE_RE = /\bdraining\s*\?\s*503\s*:\s*200\b[\s\S]*?\bserver\.closeIdleConnections\s*\(\s*\)[\s\S]*?\.unref\s*\(\s*\)/;
const NO_IMMEDIATE_PROCESS_EXIT_ON_SIGTERM_HYGIENE_ANTI_RE = /process\.(?:on|once)\s*\(\s*['\"]SIGTERM['\"]\s*,\s*\(\s*\)\s*=>\s*process\.exit\b/;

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
  const nodejs22PackageConfigReady =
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

  const asyncLocalStorageAndBoundedBodyStreamFiles = [];
  const keepAliveHeadersAndRequestTimeoutsFiles = [];
  const idempotentSigtermDrainAndCloseIdleFiles = [];
  const antiPatternViolations = [];

  for (const file of targetFiles) {
    const res = readFileBounded(realCwd, file.full);
    if (!res.exists || res.error) continue;
    if (ASYNC_LOCAL_STORAGE_AND_BOUNDED_BODY_STREAM_RE.test(res.text)) {
      asyncLocalStorageAndBoundedBodyStreamFiles.push(file.rel);
    }
    if (KEEP_ALIVE_HEADERS_AND_REQUEST_TIMEOUTS_RE.test(res.text)) {
      keepAliveHeadersAndRequestTimeoutsFiles.push(file.rel);
    }
    if (IDEMPOTENT_SIGTERM_DRAIN_AND_CLOSE_IDLE_RE.test(res.text)) {
      idempotentSigtermDrainAndCloseIdleFiles.push(file.rel);
    }
    if (NO_IMMEDIATE_PROCESS_EXIT_ON_SIGTERM_HYGIENE_ANTI_RE.test(res.text)) {
      antiPatternViolations.push(file.rel);
    }
  }

  const asyncLocalStorageAndBoundedBodyStream = asyncLocalStorageAndBoundedBodyStreamFiles.length > 0;
  const keepAliveHeadersAndRequestTimeouts = keepAliveHeadersAndRequestTimeoutsFiles.length > 0;
  const idempotentSigtermDrainAndCloseIdle = idempotentSigtermDrainAndCloseIdleFiles.length > 0;
  const noImmediateProcessExitOnSigtermHygiene = antiPatternViolations.length === 0;

  const recommendations = [];
  if (!nodejs22PackageConfigReady) {
    recommendations.push("Configure package.json with engines.node >= 22 and @types/node.");
  }
  if (!targetFilesFound) {
    recommendations.push("Add Node.js implementation files (*.ts, *.js, *.mjs) under src/server/, src/, app/ (e.g. src/server/gracefulHttpServer.ts).");
  } else {
    if (!asyncLocalStorageAndBoundedBodyStream) {
      recommendations.push("package.json targets Node.js 22 LTS and all core runtime modules use explicit node: specifier imports.");
    }
    if (!keepAliveHeadersAndRequestTimeouts) {
      recommendations.push("keepAliveTimeout exceeds upstream proxy idle timeout, headersTimeout > keepAliveTimeout, and requestTimeout is explicitly bounded.");
    }
    if (!idempotentSigtermDrainAndCloseIdle) {
      recommendations.push("Every request body reader enforces a hard MAX_BODY_BYTES ceiling and rejects oversize payloads with HTTP 413.");
    }
  }
  if (!noImmediateProcessExitOnSigtermHygiene) {
    recommendations.push(`${"Drain in-flight connections with server.close() and server.closeIdleConnections() before exiting on SIGTERM."} (violations in: ${antiPatternViolations.join(', ')})`);
  }

  const strictFail =
    !nodejs22PackageConfigReady ||
    !targetFilesFound ||
    !asyncLocalStorageAndBoundedBodyStream ||
    !keepAliveHeadersAndRequestTimeouts ||
    !idempotentSigtermDrainAndCloseIdle ||
    !noImmediateProcessExitOnSigtermHygiene;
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
        nodejs22PackageConfigReady,
        targetFilesFound,
        asyncLocalStorageAndBoundedBodyStream,
        keepAliveHeadersAndRequestTimeouts,
        idempotentSigtermDrainAndCloseIdle,
        noImmediateProcessExitOnSigtermHygiene,
        strictPassed,
      },
      invariantRules: [
        { gate: "asyncLocalStorageAndBoundedBodyStream", label: "AsyncLocalStorage request correlation context and streaming readBoundedBody enforcing MAX_BODY_BYTES (413)", matchedFiles: asyncLocalStorageAndBoundedBodyStreamFiles },
        { gate: "keepAliveHeadersAndRequestTimeouts", label: "Explicit server.keepAliveTimeout, server.headersTimeout > keepAliveTimeout, and server.requestTimeout", matchedFiles: keepAliveHeadersAndRequestTimeoutsFiles },
        { gate: "idempotentSigtermDrainAndCloseIdle", label: "Idempotent SIGTERM/SIGINT drain flipping /readyz to 503, calling server.closeIdleConnections(), and .unref() timer", matchedFiles: idempotentSigtermDrainAndCloseIdleFiles },
      ],
      antiPatternGuard: {
        gate: "noImmediateProcessExitOnSigtermHygiene",
        label: "No abrupt process.on('SIGTERM', () => process.exit(0)) dropping in-flight requests",
        violations: antiPatternViolations,
      },
      recommendations,
    };
    process.stdout.write(`${JSON.stringify(schemaReport, null, 2)}\n`);
    return;
  }

  const report = {
    skill: SKILL_SLUG,
    nodejs22PackageConfigReady,
    targetFilesFound,
    asyncLocalStorageAndBoundedBodyStream,
    keepAliveHeadersAndRequestTimeouts,
    idempotentSigtermDrainAndCloseIdle,
    noImmediateProcessExitOnSigtermHygiene,
    strictPassed,
    configsFound,
    targetFileCount: targetFiles.length,
    recommendations,
  };

  if (opts.json) {
    process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  } else {
    emitHuman(
      `[${SKILL_SLUG}] nodejs22PackageConfigReady=${nodejs22PackageConfigReady} targetFilesFound=${targetFilesFound} asyncLocalStorageAndBoundedBodyStream=${asyncLocalStorageAndBoundedBodyStream} keepAliveHeadersAndRequestTimeouts=${keepAliveHeadersAndRequestTimeouts} idempotentSigtermDrainAndCloseIdle=${idempotentSigtermDrainAndCloseIdle} noImmediateProcessExitOnSigtermHygiene=${noImmediateProcessExitOnSigtermHygiene} strictPassed=${strictPassed}`,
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
