#!/usr/bin/env node
// check-trpc.mjs — Bespoke workspace & architecture diagnostic inspector for `trpc` (tRPC)
// Stack: tRPC v11 / initTRPC, Zod Input/Output Schemas, Auth Middleware, SuperJSON & createCallerFactory
// Repository Baseline Suite: OrangeLegislator/typescript-turborepo-nx-skills (edition b546748e7d96)
import fs from 'node:fs';
import path from 'node:path';
import minimist from 'minimist';

const SKILL_SLUG = "trpc";
const SKILL_TITLE = "tRPC";
const STACK_LABEL = "tRPC v11 / initTRPC, Zod Input/Output Schemas, Auth Middleware, SuperJSON & createCallerFactory";
const SCRIPT_NAME = "check-trpc.mjs";
const REPO_BASELINE_SUITE = "OrangeLegislator/typescript-turborepo-nx-skills#trpc@b546748e7d96";
const REFERENCE_TARGET_FILE = "src/server/routers/workspace.ts";
const MAX_READ_BYTES = 256 * 1024;
const SKIP_DIRS = new Set(['node_modules', '.git', 'target', '.venv', 'venv', 'dist', 'build', '.next']);

const CONFIG_CANDIDATES = ["package.json", "tsconfig.json"];
const EXPECTED_PACKAGES = ["@trpc/server", "superjson", "zod"];
const SEARCH_DIRS = ["src/server/routers", "src/server", "src"];
const TARGET_EXTENSIONS = [".ts"];

const CONFIG_MARKER_RE = /"@trpc\/server"\s*:[\s\S]*?"zod"\s*:/m;
const INPUT_AND_OUTPUT_ZOD_SCHEMAS_RE = /\.input\s*\(\s*z\.object\b[\s\S]*?\.output\s*\(\s*z\.array\s*\(\s*projectOutSchema\s*\)\s*\)[\s\S]*?\.output\s*\(\s*projectOutSchema\s*\)/;
const REQUIRE_SESSION_MIDDLEWARE_AND_FORMATTED_ZOD_ERRORS_RE = /\brequireSession\s*=\s*t\.middleware\b[\s\S]*?\bTRPCError\s*\(\s*\{\s*code\s*:\s*\"UNAUTHORIZED\"/;
const CREATE_CALLER_FACTORY_AND_EXPORTED_TYPE_RE = /\bt\.createCallerFactory\s*\(\s*workspaceRouter\s*\)[\s\S]*?\bexport\s+type\s+WorkspaceRouter\b/;
const NO_PASSTHROUGH_OUTPUT_SCHEMA_LEAK_HYGIENE_ANTI_RE = /\.output\s*\([\s\S]{0,120}\.passthrough\s*\(\s*\)/;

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
  const trpcServerPackagesReady =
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

  const inputAndOutputZodSchemasFiles = [];
  const requireSessionMiddlewareAndFormattedZodErrorsFiles = [];
  const createCallerFactoryAndExportedTypeFiles = [];
  const antiPatternViolations = [];

  for (const file of targetFiles) {
    const res = readFileBounded(realCwd, file.full);
    if (!res.exists || res.error) continue;
    if (INPUT_AND_OUTPUT_ZOD_SCHEMAS_RE.test(res.text)) {
      inputAndOutputZodSchemasFiles.push(file.rel);
    }
    if (REQUIRE_SESSION_MIDDLEWARE_AND_FORMATTED_ZOD_ERRORS_RE.test(res.text)) {
      requireSessionMiddlewareAndFormattedZodErrorsFiles.push(file.rel);
    }
    if (CREATE_CALLER_FACTORY_AND_EXPORTED_TYPE_RE.test(res.text)) {
      createCallerFactoryAndExportedTypeFiles.push(file.rel);
    }
    if (NO_PASSTHROUGH_OUTPUT_SCHEMA_LEAK_HYGIENE_ANTI_RE.test(res.text)) {
      antiPatternViolations.push(file.rel);
    }
  }

  const inputAndOutputZodSchemas = inputAndOutputZodSchemasFiles.length > 0;
  const requireSessionMiddlewareAndFormattedZodErrors = requireSessionMiddlewareAndFormattedZodErrorsFiles.length > 0;
  const createCallerFactoryAndExportedType = createCallerFactoryAndExportedTypeFiles.length > 0;
  const noPassthroughOutputSchemaLeakHygiene = antiPatternViolations.length === 0;

  const recommendations = [];
  if (!trpcServerPackagesReady) {
    recommendations.push("Declare @trpc/server, superjson, and zod in package.json.");
  }
  if (!targetFilesFound) {
    recommendations.push("Add tRPC implementation files (*.ts) under src/server/routers/, src/server/, src/ (e.g. src/server/routers/workspace.ts).");
  } else {
    if (!inputAndOutputZodSchemas) {
      recommendations.push("Every mutation and query defines strict Zod .input() bounds and .output() schemas stripping internal fields.");
    }
    if (!requireSessionMiddlewareAndFormattedZodErrors) {
      recommendations.push("Protected routes enforce session and tenant checks via composable middleware raising canonical TRPCError codes.");
    }
    if (!createCallerFactoryAndExportedType) {
      recommendations.push("Client packages consume import type { AppRouter } strictly as types with matching superjson transformers.");
    }
  }
  if (!noPassthroughOutputSchemaLeakHygiene) {
    recommendations.push(`${"Never use .passthrough() on tRPC .output() schemas; strip internal database fields explicitly."} (violations in: ${antiPatternViolations.join(', ')})`);
  }

  const strictFail =
    !trpcServerPackagesReady ||
    !targetFilesFound ||
    !inputAndOutputZodSchemas ||
    !requireSessionMiddlewareAndFormattedZodErrors ||
    !createCallerFactoryAndExportedType ||
    !noPassthroughOutputSchemaLeakHygiene;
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
        trpcServerPackagesReady,
        targetFilesFound,
        inputAndOutputZodSchemas,
        requireSessionMiddlewareAndFormattedZodErrors,
        createCallerFactoryAndExportedType,
        noPassthroughOutputSchemaLeakHygiene,
        strictPassed,
      },
      invariantRules: [
        { gate: "inputAndOutputZodSchemas", label: "Procedures enforcing both .input(z.object(...)) and .output(projectOutSchema) stripping internal fields", matchedFiles: inputAndOutputZodSchemasFiles },
        { gate: "requireSessionMiddlewareAndFormattedZodErrors", label: "requireSession t.middleware raising TRPCError UNAUTHORIZED and zodFieldErrors formatter", matchedFiles: requireSessionMiddlewareAndFormattedZodErrorsFiles },
        { gate: "createCallerFactoryAndExportedType", label: "t.createCallerFactory(workspaceRouter) for integration tests and export type WorkspaceRouter", matchedFiles: createCallerFactoryAndExportedTypeFiles },
      ],
      antiPatternGuard: {
        gate: "noPassthroughOutputSchemaLeakHygiene",
        label: "No z.object(...).passthrough() on public tRPC .output() schemas",
        violations: antiPatternViolations,
      },
      recommendations,
    };
    process.stdout.write(`${JSON.stringify(schemaReport, null, 2)}\n`);
    return;
  }

  const report = {
    skill: SKILL_SLUG,
    trpcServerPackagesReady,
    targetFilesFound,
    inputAndOutputZodSchemas,
    requireSessionMiddlewareAndFormattedZodErrors,
    createCallerFactoryAndExportedType,
    noPassthroughOutputSchemaLeakHygiene,
    strictPassed,
    configsFound,
    targetFileCount: targetFiles.length,
    recommendations,
  };

  if (opts.json) {
    process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  } else {
    emitHuman(
      `[${SKILL_SLUG}] trpcServerPackagesReady=${trpcServerPackagesReady} targetFilesFound=${targetFilesFound} inputAndOutputZodSchemas=${inputAndOutputZodSchemas} requireSessionMiddlewareAndFormattedZodErrors=${requireSessionMiddlewareAndFormattedZodErrors} createCallerFactoryAndExportedType=${createCallerFactoryAndExportedType} noPassthroughOutputSchemaLeakHygiene=${noPassthroughOutputSchemaLeakHygiene} strictPassed=${strictPassed}`,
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
