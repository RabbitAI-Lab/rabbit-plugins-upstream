#!/usr/bin/env node
// check-trpc-nextjs.mjs — Bespoke workspace & architecture diagnostic inspector for `trpc-nextjs` (tRPC Next.js)
// Stack: TypeScript / tRPC v11 + Next.js App Router (fetchRequestHandler, Zod & SuperJSON)
// Repository Baseline Suite: MajestyWidowBeam/solana-spl-anchor-kit (edition c3b11c6da2bb)
import fs from 'node:fs';
import path from 'node:path';
import minimist from 'minimist';

const SKILL_SLUG = "trpc-nextjs";
const SKILL_TITLE = "tRPC Next.js";
const STACK_LABEL = "TypeScript / tRPC v11 + Next.js App Router (fetchRequestHandler, Zod & SuperJSON)";
const SCRIPT_NAME = "check-trpc-nextjs.mjs";
const REPO_BASELINE_SUITE = "MajestyWidowBeam/solana-spl-anchor-kit#trpc-nextjs@c3b11c6da2bb";
const REFERENCE_TARGET_FILE = "src/trpc/routers/workspace.ts";
const MAX_READ_BYTES = 256 * 1024;
const SKIP_DIRS = new Set(['node_modules', '.git', 'target', '.venv', 'venv', 'dist', 'build', '.next']);

const CONFIG_CANDIDATES = ["package.json", "tsconfig.json", "next.config.ts", "next.config.mjs"];
const EXPECTED_PACKAGES = ["@trpc/server", "superjson", "zod"];
const SEARCH_DIRS = ["src/trpc", "src", "app"];
const TARGET_EXTENSIONS = [".ts", ".tsx"];

const CONFIG_MARKER_RE = /"@trpc\/server"\s*:[\s\S]*?"zod"\s*:/m;
const SUPERJSON_AND_ZOD_ERROR_FORMATTER_RE = /\binitTRPC\.context<TrpcContext>\(\)\.create\b[\s\S]*?\btransformer\s*:\s*superjson\b[\s\S]*?\bz\.ZodError\b/;
const AUTHED_PROCEDURE_MIDDLEWARE_RE = /\bauthedProcedure\b[\s\S]*?\bTRPCError\s*\(\s*\{\s*code\s*:\s*['\"]UNAUTHORIZED['\"]/;
const TENANT_SCOPED_ZOD_PROCEDURES_RE = /\bctx\.session\.orgId\b[\s\S]*?\bz\.string\(\)\.uuid\(\)/;
const NO_UNVALIDATED_ANY_PROCEDURE_INPUT_HYGIENE_ANTI_RE = /\.input\s*\(\s*z\.any\s*\(\s*\)\s*\)/;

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
  const trpcNextjsPackagesReady =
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

  const superjsonAndZodErrorFormatterFiles = [];
  const authedProcedureMiddlewareFiles = [];
  const tenantScopedZodProceduresFiles = [];
  const antiPatternViolations = [];

  for (const file of targetFiles) {
    const res = readFileBounded(realCwd, file.full);
    if (!res.exists || res.error) continue;
    if (SUPERJSON_AND_ZOD_ERROR_FORMATTER_RE.test(res.text)) {
      superjsonAndZodErrorFormatterFiles.push(file.rel);
    }
    if (AUTHED_PROCEDURE_MIDDLEWARE_RE.test(res.text)) {
      authedProcedureMiddlewareFiles.push(file.rel);
    }
    if (TENANT_SCOPED_ZOD_PROCEDURES_RE.test(res.text)) {
      tenantScopedZodProceduresFiles.push(file.rel);
    }
    if (NO_UNVALIDATED_ANY_PROCEDURE_INPUT_HYGIENE_ANTI_RE.test(res.text)) {
      antiPatternViolations.push(file.rel);
    }
  }

  const superjsonAndZodErrorFormatter = superjsonAndZodErrorFormatterFiles.length > 0;
  const authedProcedureMiddleware = authedProcedureMiddlewareFiles.length > 0;
  const tenantScopedZodProcedures = tenantScopedZodProceduresFiles.length > 0;
  const noUnvalidatedAnyProcedureInputHygiene = antiPatternViolations.length === 0;

  const recommendations = [];
  if (!trpcNextjsPackagesReady) {
    recommendations.push("Declare @trpc/server, superjson, and zod in package.json with strict tsconfig.json.");
  }
  if (!targetFilesFound) {
    recommendations.push("Add tRPC Next.js implementation files (*.ts, *.tsx) under src/trpc/, src/, app/ (e.g. src/trpc/routers/workspace.ts).");
  } else {
    if (!superjsonAndZodErrorFormatter) {
      recommendations.push("createTRPCContext is request-scoped with React cache() and authedProcedure rejects unauthenticated calls with UNAUTHORIZED.");
    }
    if (!authedProcedureMiddleware) {
      recommendations.push("Every mutation and query defines bounded Zod input validation and scopes all DB access to ctx.session.orgId.");
    }
    if (!tenantScopedZodProcedures) {
      recommendations.push("Browser imports reference only type AppRouter with zero server DB/ORM modules leaked into client chunks.");
    }
  }
  if (!noUnvalidatedAnyProcedureInputHygiene) {
    recommendations.push(`${"Replace z.any() procedure inputs with strict bounded z.object(...) schemas scoped to ctx.session.orgId."} (violations in: ${antiPatternViolations.join(', ')})`);
  }

  const strictFail =
    !trpcNextjsPackagesReady ||
    !targetFilesFound ||
    !superjsonAndZodErrorFormatter ||
    !authedProcedureMiddleware ||
    !tenantScopedZodProcedures ||
    !noUnvalidatedAnyProcedureInputHygiene;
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
        trpcNextjsPackagesReady,
        targetFilesFound,
        superjsonAndZodErrorFormatter,
        authedProcedureMiddleware,
        tenantScopedZodProcedures,
        noUnvalidatedAnyProcedureInputHygiene,
        strictPassed,
      },
      invariantRules: [
        { gate: "superjsonAndZodErrorFormatter", label: "initTRPC.context<TrpcContext>().create with superjson transformer and z.ZodError errorFormatter", matchedFiles: superjsonAndZodErrorFormatterFiles },
        { gate: "authedProcedureMiddleware", label: "authedProcedure middleware rejecting unauthenticated callers with TRPCError UNAUTHORIZED", matchedFiles: authedProcedureMiddlewareFiles },
        { gate: "tenantScopedZodProcedures", label: "Bounded Zod input schemas (limit.max(50), z.string().uuid()) scoped to ctx.session.orgId", matchedFiles: tenantScopedZodProceduresFiles },
      ],
      antiPatternGuard: {
        gate: "noUnvalidatedAnyProcedureInputHygiene",
        label: "No z.any() procedure inputs or cross-tenant unscoped queries",
        violations: antiPatternViolations,
      },
      recommendations,
    };
    process.stdout.write(`${JSON.stringify(schemaReport, null, 2)}\n`);
    return;
  }

  const report = {
    skill: SKILL_SLUG,
    trpcNextjsPackagesReady,
    targetFilesFound,
    superjsonAndZodErrorFormatter,
    authedProcedureMiddleware,
    tenantScopedZodProcedures,
    noUnvalidatedAnyProcedureInputHygiene,
    strictPassed,
    configsFound,
    targetFileCount: targetFiles.length,
    recommendations,
  };

  if (opts.json) {
    process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  } else {
    emitHuman(
      `[${SKILL_SLUG}] trpcNextjsPackagesReady=${trpcNextjsPackagesReady} targetFilesFound=${targetFilesFound} superjsonAndZodErrorFormatter=${superjsonAndZodErrorFormatter} authedProcedureMiddleware=${authedProcedureMiddleware} tenantScopedZodProcedures=${tenantScopedZodProcedures} noUnvalidatedAnyProcedureInputHygiene=${noUnvalidatedAnyProcedureInputHygiene} strictPassed=${strictPassed}`,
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
