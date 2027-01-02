#!/usr/bin/env node
// check-mcp-server.mjs — Bespoke workspace & architecture diagnostic inspector for `mcp-server` (MCP Server)
// Stack: TypeScript / MCP Server (@modelcontextprotocol/sdk/server/mcp.js & Zod)
// Repository Baseline Suite: QuantumBisonDominate/claude-mcp-agent-skills (edition c5f08489e8ef)
import fs from 'node:fs';
import path from 'node:path';
import minimist from 'minimist';

const SKILL_SLUG = "mcp-server";
const SKILL_TITLE = "MCP Server";
const STACK_LABEL = "TypeScript / MCP Server (@modelcontextprotocol/sdk/server/mcp.js & Zod)";
const SCRIPT_NAME = "check-mcp-server.mjs";
const REPO_BASELINE_SUITE = "QuantumBisonDominate/claude-mcp-agent-skills#mcp-server@c5f08489e8ef";
const REFERENCE_TARGET_FILE = "src/mcp/workspaceServer.ts";
const MAX_READ_BYTES = 256 * 1024;
const SKIP_DIRS = new Set(['node_modules', '.git', 'target', '.venv', 'venv', 'dist', 'build', '.next']);

const CONFIG_CANDIDATES = ["package.json", "tsconfig.json"];
const EXPECTED_PACKAGES = ["@modelcontextprotocol/sdk", "zod"];
const SEARCH_DIRS = ["src/mcp", "src", "server"];
const TARGET_EXTENSIONS = [".ts", ".js", ".mjs"];

const CONFIG_MARKER_RE = /"@modelcontextprotocol\/sdk"\s*:[\s\S]*?"zod"\s*:/m;
const MCP_STDIO_TRANSPORT_AND_ZOD_SCHEMAS_RE = /\bMcpServer\b[\s\S]*?\bStdioServerTransport\b[\s\S]*?\bregisterTool\b[\s\S]*?\bz\.string\b/;
const CANONICAL_REALPATH_WORKSPACE_JAIL_RE = /\bDENIED_SEGMENTS\b[\s\S]*?\blstat\b[\s\S]*?\bisSymbolicLink\b[\s\S]*?\brealpath\b/;
const BEHAVIORAL_ANNOTATIONS_AND_STDERR_LOGGING_RE = /\bprocess\.stderr\.write\b[\s\S]*?\breadOnlyHint\s*:\s*true\b[\s\S]*?\bdestructiveHint\s*:\s*false\b/;
const ZERO_STDOUT_LOG_POLLUTION_HYGIENE_ANTI_RE = /\bconsole\.(?:log|info|debug|warn)\s*\(/;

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
  const mcpServerSdkAndTsconfigReady =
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

  const mcpStdioTransportAndZodSchemasFiles = [];
  const canonicalRealpathWorkspaceJailFiles = [];
  const behavioralAnnotationsAndStderrLoggingFiles = [];
  const antiPatternViolations = [];

  for (const file of targetFiles) {
    const res = readFileBounded(realCwd, file.full);
    if (!res.exists || res.error) continue;
    if (MCP_STDIO_TRANSPORT_AND_ZOD_SCHEMAS_RE.test(res.text)) {
      mcpStdioTransportAndZodSchemasFiles.push(file.rel);
    }
    if (CANONICAL_REALPATH_WORKSPACE_JAIL_RE.test(res.text)) {
      canonicalRealpathWorkspaceJailFiles.push(file.rel);
    }
    if (BEHAVIORAL_ANNOTATIONS_AND_STDERR_LOGGING_RE.test(res.text)) {
      behavioralAnnotationsAndStderrLoggingFiles.push(file.rel);
    }
    if (ZERO_STDOUT_LOG_POLLUTION_HYGIENE_ANTI_RE.test(res.text)) {
      antiPatternViolations.push(file.rel);
    }
  }

  const mcpStdioTransportAndZodSchemas = mcpStdioTransportAndZodSchemasFiles.length > 0;
  const canonicalRealpathWorkspaceJail = canonicalRealpathWorkspaceJailFiles.length > 0;
  const behavioralAnnotationsAndStderrLogging = behavioralAnnotationsAndStderrLoggingFiles.length > 0;
  const zeroStdoutLogPollutionHygiene = antiPatternViolations.length === 0;

  const recommendations = [];
  if (!mcpServerSdkAndTsconfigReady) {
    recommendations.push("Declare @modelcontextprotocol/sdk and zod in package.json for the MCP server.");
  }
  if (!targetFilesFound) {
    recommendations.push("Add MCP Server implementation files (*.ts, *.js, *.mjs) under src/mcp/, src/, server/ (e.g. src/mcp/workspaceServer.ts).");
  } else {
    if (!mcpStdioTransportAndZodSchemas) {
      recommendations.push("Zero console.log or process.stdout.write calls exist outside the MCP transport layer; all diagnostics emit strictly to process.stderr.");
    }
    if (!canonicalRealpathWorkspaceJail) {
      recommendations.push("Every registered tool defines strict Zod schemas, bounded payload limits (MAX_SNIPPET_BYTES), and explicit MCP behavioral annotations.");
    }
    if (!behavioralAnnotationsAndStderrLogging) {
      recommendations.push("File tools resolve canonical paths via realpath(), reject symlinks, and block .git/, .env*, and key files.");
    }
  }
  if (!zeroStdoutLogPollutionHygiene) {
    recommendations.push(`${"Never call console.log/info/warn in an MCP stdio server; emit all diagnostics exclusively to process.stderr."} (violations in: ${antiPatternViolations.join(', ')})`);
  }

  const strictFail =
    !mcpServerSdkAndTsconfigReady ||
    !targetFilesFound ||
    !mcpStdioTransportAndZodSchemas ||
    !canonicalRealpathWorkspaceJail ||
    !behavioralAnnotationsAndStderrLogging ||
    !zeroStdoutLogPollutionHygiene;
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
        mcpServerSdkAndTsconfigReady,
        targetFilesFound,
        mcpStdioTransportAndZodSchemas,
        canonicalRealpathWorkspaceJail,
        behavioralAnnotationsAndStderrLogging,
        zeroStdoutLogPollutionHygiene,
        strictPassed,
      },
      invariantRules: [
        { gate: "mcpStdioTransportAndZodSchemas", label: "McpServer registration with StdioServerTransport and strict Zod inputSchema bounds", matchedFiles: mcpStdioTransportAndZodSchemasFiles },
        { gate: "canonicalRealpathWorkspaceJail", label: "Canonical realpath() workspace root confinement, symlink rejection, and DENIED_SEGMENTS denylist", matchedFiles: canonicalRealpathWorkspaceJailFiles },
        { gate: "behavioralAnnotationsAndStderrLogging", label: "Explicit MCP tool annotations (readOnlyHint/destructiveHint) and process.stderr diagnostic logging", matchedFiles: behavioralAnnotationsAndStderrLoggingFiles },
      ],
      antiPatternGuard: {
        gate: "zeroStdoutLogPollutionHygiene",
        label: "Zero console.log/info/warn calls that corrupt JSON-RPC stdout framing",
        violations: antiPatternViolations,
      },
      recommendations,
    };
    process.stdout.write(`${JSON.stringify(schemaReport, null, 2)}\n`);
    return;
  }

  const report = {
    skill: SKILL_SLUG,
    mcpServerSdkAndTsconfigReady,
    targetFilesFound,
    mcpStdioTransportAndZodSchemas,
    canonicalRealpathWorkspaceJail,
    behavioralAnnotationsAndStderrLogging,
    zeroStdoutLogPollutionHygiene,
    strictPassed,
    configsFound,
    targetFileCount: targetFiles.length,
    recommendations,
  };

  if (opts.json) {
    process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  } else {
    emitHuman(
      `[${SKILL_SLUG}] mcpServerSdkAndTsconfigReady=${mcpServerSdkAndTsconfigReady} targetFilesFound=${targetFilesFound} mcpStdioTransportAndZodSchemas=${mcpStdioTransportAndZodSchemas} canonicalRealpathWorkspaceJail=${canonicalRealpathWorkspaceJail} behavioralAnnotationsAndStderrLogging=${behavioralAnnotationsAndStderrLogging} zeroStdoutLogPollutionHygiene=${zeroStdoutLogPollutionHygiene} strictPassed=${strictPassed}`,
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
