#!/usr/bin/env node
// check-dotnet.mjs — Bespoke workspace & architecture diagnostic inspector for `dotnet` (.NET)
// Stack: .NET 9 / ASP.NET Core Minimal APIs, ValidateOnStart IOptions, IHttpClientFactory & TypedResults
// Repository Baseline Suite: SelfJouninManacle/dotnet-efcore-clean-arch (edition e58264add879)
import fs from 'node:fs';
import path from 'node:path';
import minimist from 'minimist';

const SKILL_SLUG = "dotnet";
const SKILL_TITLE = ".NET";
const STACK_LABEL = ".NET 9 / ASP.NET Core Minimal APIs, ValidateOnStart IOptions, IHttpClientFactory & TypedResults";
const SCRIPT_NAME = "check-dotnet.mjs";
const REPO_BASELINE_SUITE = "SelfJouninManacle/dotnet-efcore-clean-arch#dotnet@e58264add879";
const REFERENCE_TARGET_FILE = "src/Orders.Api/Hosting/ServiceRegistration.cs";
const MAX_READ_BYTES = 256 * 1024;
const SKIP_DIRS = new Set(['node_modules', '.git', 'target', '.venv', 'venv', 'dist', 'build', '.next']);

const CONFIG_CANDIDATES = ["Directory.Build.props", "global.json", "appsettings.json"];
const SEARCH_DIRS = ["src", "."];
const TARGET_EXTENSIONS = [".cs"];

const CONFIG_MARKER_RE = /<Nullable>enable<\/Nullable>|\"sdk\"|\"PaymentGateway\"/m;
const VALIDATE_ON_START_OPTIONS_AND_PROBLEM_DETAILS_RE = /\bAddProblemDetails\s*\(\s*\)[\s\S]*?\bValidateDataAnnotations\s*\(\s*\)\s*\.\s*ValidateOnStart\s*\(\s*\)/;
const TYPED_HTTP_CLIENT_WITH_STANDARD_RESILIENCE_RE = /\bAddHttpClient<IPaymentGateway,\s*PaymentGatewayClient>[\s\S]*?\bAddStandardResilienceHandler\s*\(\s*\)/;
const SEPARATED_HEALTH_PROBES_AND_TYPED_RESULTS_RE = /MapHealthChecks\s*\(\s*\"\/health\/live\"[\s\S]*?MapHealthChecks\s*\(\s*\"\/health\/ready\"[\s\S]*?\bTypedResults\.Ok\b/;
const NO_NEW_HTTP_CLIENT_PER_REQUEST_IN_DOTNET_HYGIENE_ANTI_RE = /\bnew\s+HttpClient\s*\(/;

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
  const dotnet9ProjectConfigReady = configsFound.length > 0 && CONFIG_MARKER_RE.test(combinedConfigText);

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

  const validateOnStartOptionsAndProblemDetailsFiles = [];
  const typedHttpClientWithStandardResilienceFiles = [];
  const separatedHealthProbesAndTypedResultsFiles = [];
  const antiPatternViolations = [];

  for (const file of targetFiles) {
    const res = readFileBounded(realCwd, file.full);
    if (!res.exists || res.error) continue;
    if (VALIDATE_ON_START_OPTIONS_AND_PROBLEM_DETAILS_RE.test(res.text)) {
      validateOnStartOptionsAndProblemDetailsFiles.push(file.rel);
    }
    if (TYPED_HTTP_CLIENT_WITH_STANDARD_RESILIENCE_RE.test(res.text)) {
      typedHttpClientWithStandardResilienceFiles.push(file.rel);
    }
    if (SEPARATED_HEALTH_PROBES_AND_TYPED_RESULTS_RE.test(res.text)) {
      separatedHealthProbesAndTypedResultsFiles.push(file.rel);
    }
    if (NO_NEW_HTTP_CLIENT_PER_REQUEST_IN_DOTNET_HYGIENE_ANTI_RE.test(res.text)) {
      antiPatternViolations.push(file.rel);
    }
  }

  const validateOnStartOptionsAndProblemDetails = validateOnStartOptionsAndProblemDetailsFiles.length > 0;
  const typedHttpClientWithStandardResilience = typedHttpClientWithStandardResilienceFiles.length > 0;
  const separatedHealthProbesAndTypedResults = separatedHealthProbesAndTypedResultsFiles.length > 0;
  const noNewHttpClientPerRequestInDotnetHygiene = antiPatternViolations.length === 0;

  const recommendations = [];
  if (!dotnet9ProjectConfigReady) {
    recommendations.push("Provide Directory.Build.props or *.csproj targeting .NET 9 with <Nullable>enable</Nullable>.");
  }
  if (!targetFilesFound) {
    recommendations.push("Add .NET implementation files (*.cs) under src/, workspace root (e.g. src/Orders.Api/Hosting/ServiceRegistration.cs).");
  } else {
    if (!validateOnStartOptionsAndProblemDetails) {
      recommendations.push("All configuration options bind with ValidateDataAnnotations().ValidateOnStart() so missing settings fail startup immediately.");
    }
    if (!typedHttpClientWithStandardResilience) {
      recommendations.push("Every external HTTP integration uses typed AddHttpClient<TInterface, TImpl>() with AddStandardResilienceHandler() and explicit timeouts.");
    }
    if (!separatedHealthProbesAndTypedResults) {
      recommendations.push("AddProblemDetails() and UseExceptionHandler() are registered so unhandled exceptions return RFC 9457 JSON without stack traces.");
    }
  }
  if (!noNewHttpClientPerRequestInDotnetHygiene) {
    recommendations.push(`${"Use typed AddHttpClient<TInterface, TImpl>() registrations instead of instantiating new HttpClient() per request."} (violations in: ${antiPatternViolations.join(', ')})`);
  }

  const strictFail =
    !dotnet9ProjectConfigReady ||
    !targetFilesFound ||
    !validateOnStartOptionsAndProblemDetails ||
    !typedHttpClientWithStandardResilience ||
    !separatedHealthProbesAndTypedResults ||
    !noNewHttpClientPerRequestInDotnetHygiene;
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
        dotnet9ProjectConfigReady,
        targetFilesFound,
        validateOnStartOptionsAndProblemDetails,
        typedHttpClientWithStandardResilience,
        separatedHealthProbesAndTypedResults,
        noNewHttpClientPerRequestInDotnetHygiene,
        strictPassed,
      },
      invariantRules: [
        { gate: "validateOnStartOptionsAndProblemDetails", label: "AddProblemDetails() and AddOptions<T>().BindConfiguration(...).ValidateDataAnnotations().ValidateOnStart()", matchedFiles: validateOnStartOptionsAndProblemDetailsFiles },
        { gate: "typedHttpClientWithStandardResilience", label: "Typed AddHttpClient<IPaymentGateway, PaymentGatewayClient> with AddStandardResilienceHandler()", matchedFiles: typedHttpClientWithStandardResilienceFiles },
        { gate: "separatedHealthProbesAndTypedResults", label: "Separated /health/live and /health/ready probes plus TypedResults.Ok / TypedResults.NotFound Minimal APIs", matchedFiles: separatedHealthProbesAndTypedResultsFiles },
      ],
      antiPatternGuard: {
        gate: "noNewHttpClientPerRequestInDotnetHygiene",
        label: "Zero raw new HttpClient() instantiations bypassing IHttpClientFactory",
        violations: antiPatternViolations,
      },
      recommendations,
    };
    process.stdout.write(`${JSON.stringify(schemaReport, null, 2)}\n`);
    return;
  }

  const report = {
    skill: SKILL_SLUG,
    dotnet9ProjectConfigReady,
    targetFilesFound,
    validateOnStartOptionsAndProblemDetails,
    typedHttpClientWithStandardResilience,
    separatedHealthProbesAndTypedResults,
    noNewHttpClientPerRequestInDotnetHygiene,
    strictPassed,
    configsFound,
    targetFileCount: targetFiles.length,
    recommendations,
  };

  if (opts.json) {
    process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  } else {
    emitHuman(
      `[${SKILL_SLUG}] dotnet9ProjectConfigReady=${dotnet9ProjectConfigReady} targetFilesFound=${targetFilesFound} validateOnStartOptionsAndProblemDetails=${validateOnStartOptionsAndProblemDetails} typedHttpClientWithStandardResilience=${typedHttpClientWithStandardResilience} separatedHealthProbesAndTypedResults=${separatedHealthProbesAndTypedResults} noNewHttpClientPerRequestInDotnetHygiene=${noNewHttpClientPerRequestInDotnetHygiene} strictPassed=${strictPassed}`,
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
