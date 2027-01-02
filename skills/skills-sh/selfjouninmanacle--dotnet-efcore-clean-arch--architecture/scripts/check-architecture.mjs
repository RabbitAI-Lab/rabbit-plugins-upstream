#!/usr/bin/env node
// check-architecture.mjs — Bespoke workspace & architecture diagnostic inspector for `architecture` (Architecture)
// Stack: TypeScript / Hexagonal Ports & Adapters, Domain Result Types & Transactional Outbox
// Repository Baseline Suite: SelfJouninManacle/dotnet-efcore-clean-arch (edition e4a2c0ac56b0)
import fs from 'node:fs';
import path from 'node:path';
import minimist from 'minimist';

const SKILL_SLUG = "architecture";
const SKILL_TITLE = "Architecture";
const STACK_LABEL = "TypeScript / Hexagonal Ports & Adapters, Domain Result Types & Transactional Outbox";
const SCRIPT_NAME = "check-architecture.mjs";
const REPO_BASELINE_SUITE = "SelfJouninManacle/dotnet-efcore-clean-arch#architecture@e4a2c0ac56b0";
const REFERENCE_TARGET_FILE = "src/architecture/hexagonalBillingPort.ts";
const MAX_READ_BYTES = 256 * 1024;
const SKIP_DIRS = new Set(['node_modules', '.git', 'target', '.venv', 'venv', 'dist', 'build', '.next']);

const CONFIG_CANDIDATES = ["package.json", "tsconfig.json"];
const EXPECTED_PACKAGES = ["typescript"];
const SEARCH_DIRS = ["src/architecture", "src/domain", "src"];
const TARGET_EXTENSIONS = [".ts"];

const CONFIG_MARKER_RE = /"typescript"\s*:|"strict"\s*:\s*true|"type"\s*:\s*"module"/m;
const TYPED_RESULT_AND_FAILURE_UNION_RE = /\bexport\s+type\s+Result<T,\s*E>[\s\S]*?\bIDEMPOTENCY_CONFLICT\b[\s\S]*?\bINSUFFICIENT_FUNDS\b/;
const PORT_INTERFACES_AND_INJECTED_CLOCK_RE = /\bexport\s+interface\s+BillingUnitOfWork\b[\s\S]*?\bexport\s+interface\s+BillingClock\b/;
const ATOMIC_OUTBOX_AND_IDEMPOTENCY_HASH_CHECK_RE = /\bexisting\.payloadHash\s*!==\s*cmd\.payloadHash\b[\s\S]*?\buow\.saveAccountAndOutbox\b/;
const NO_FRAMEWORK_OR_DRIVER_IMPORT_IN_DOMAIN_CORE_HYGIENE_ANTI_RE = /from\s+['\"](?:express|fastify|pg|@prisma\/client|aws-sdk)['\"]/;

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
  const hexagonalTsConfigReady =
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

  const typedResultAndFailureUnionFiles = [];
  const portInterfacesAndInjectedClockFiles = [];
  const atomicOutboxAndIdempotencyHashCheckFiles = [];
  const antiPatternViolations = [];

  for (const file of targetFiles) {
    const res = readFileBounded(realCwd, file.full);
    if (!res.exists || res.error) continue;
    if (TYPED_RESULT_AND_FAILURE_UNION_RE.test(res.text)) {
      typedResultAndFailureUnionFiles.push(file.rel);
    }
    if (PORT_INTERFACES_AND_INJECTED_CLOCK_RE.test(res.text)) {
      portInterfacesAndInjectedClockFiles.push(file.rel);
    }
    if (ATOMIC_OUTBOX_AND_IDEMPOTENCY_HASH_CHECK_RE.test(res.text)) {
      atomicOutboxAndIdempotencyHashCheckFiles.push(file.rel);
    }
    if (NO_FRAMEWORK_OR_DRIVER_IMPORT_IN_DOMAIN_CORE_HYGIENE_ANTI_RE.test(res.text)) {
      antiPatternViolations.push(file.rel);
    }
  }

  const typedResultAndFailureUnion = typedResultAndFailureUnionFiles.length > 0;
  const portInterfacesAndInjectedClock = portInterfacesAndInjectedClockFiles.length > 0;
  const atomicOutboxAndIdempotencyHashCheck = atomicOutboxAndIdempotencyHashCheckFiles.length > 0;
  const noFrameworkOrDriverImportInDomainCoreHygiene = antiPatternViolations.length === 0;

  const recommendations = [];
  if (!hexagonalTsConfigReady) {
    recommendations.push("Configure package.json and strict tsconfig.json for hexagonal domain modules.");
  }
  if (!targetFilesFound) {
    recommendations.push("Add Architecture implementation files (*.ts) under src/architecture/, src/domain/, src/ (e.g. src/architecture/hexagonalBillingPort.ts).");
  } else {
    if (!typedResultAndFailureUnion) {
      recommendations.push("Domain core modules contain zero imports from HTTP frameworks, database drivers, or cloud SDK adapters.");
    }
    if (!portInterfacesAndInjectedClock) {
      recommendations.push("Static import-boundary checks confirm an acyclic dependency graph across bounded contexts.");
    }
    if (!atomicOutboxAndIdempotencyHashCheck) {
      recommendations.push("State-mutating use cases specify explicit typed Result failure unions, idempotency key semantics, and outbox event schemas.");
    }
  }
  if (!noFrameworkOrDriverImportInDomainCoreHygiene) {
    recommendations.push(`${"Keep domain core modules free of HTTP framework, database driver, and cloud SDK imports."} (violations in: ${antiPatternViolations.join(', ')})`);
  }

  const strictFail =
    !hexagonalTsConfigReady ||
    !targetFilesFound ||
    !typedResultAndFailureUnion ||
    !portInterfacesAndInjectedClock ||
    !atomicOutboxAndIdempotencyHashCheck ||
    !noFrameworkOrDriverImportInDomainCoreHygiene;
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
        hexagonalTsConfigReady,
        targetFilesFound,
        typedResultAndFailureUnion,
        portInterfacesAndInjectedClock,
        atomicOutboxAndIdempotencyHashCheck,
        noFrameworkOrDriverImportInDomainCoreHygiene,
        strictPassed,
      },
      invariantRules: [
        { gate: "typedResultAndFailureUnion", label: "Explicit Result<T, E> discriminated union and domain ChargeFailure variants", matchedFiles: typedResultAndFailureUnionFiles },
        { gate: "portInterfacesAndInjectedClock", label: "Pure BillingUnitOfWork and BillingClock port interfaces injected into PostAccountChargeUseCase", matchedFiles: portInterfacesAndInjectedClockFiles },
        { gate: "atomicOutboxAndIdempotencyHashCheck", label: "Payload hash idempotency conflict verification and atomic saveAccountAndOutbox persistence", matchedFiles: atomicOutboxAndIdempotencyHashCheckFiles },
      ],
      antiPatternGuard: {
        gate: "noFrameworkOrDriverImportInDomainCoreHygiene",
        label: "Zero direct express/fastify/pg/prisma/aws-sdk imports inside pure domain core modules",
        violations: antiPatternViolations,
      },
      recommendations,
    };
    process.stdout.write(`${JSON.stringify(schemaReport, null, 2)}\n`);
    return;
  }

  const report = {
    skill: SKILL_SLUG,
    hexagonalTsConfigReady,
    targetFilesFound,
    typedResultAndFailureUnion,
    portInterfacesAndInjectedClock,
    atomicOutboxAndIdempotencyHashCheck,
    noFrameworkOrDriverImportInDomainCoreHygiene,
    strictPassed,
    configsFound,
    targetFileCount: targetFiles.length,
    recommendations,
  };

  if (opts.json) {
    process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  } else {
    emitHuman(
      `[${SKILL_SLUG}] hexagonalTsConfigReady=${hexagonalTsConfigReady} targetFilesFound=${targetFilesFound} typedResultAndFailureUnion=${typedResultAndFailureUnion} portInterfacesAndInjectedClock=${portInterfacesAndInjectedClock} atomicOutboxAndIdempotencyHashCheck=${atomicOutboxAndIdempotencyHashCheck} noFrameworkOrDriverImportInDomainCoreHygiene=${noFrameworkOrDriverImportInDomainCoreHygiene} strictPassed=${strictPassed}`,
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
