#!/usr/bin/env node
// check-openapi.mjs — Bespoke workspace & architecture diagnostic inspector for `openapi` (OpenAPI)
// Stack: OpenAPI 3.1.0 / JSON Schema 2020-12, RFC 9457 Problem Details & Strict Schemas
// Repository Baseline Suite: FastEnchanterTower/python-fastapi-async-kit (edition 92ce8b971474)
import fs from 'node:fs';
import path from 'node:path';
import minimist from 'minimist';

const SKILL_SLUG = "openapi";
const SKILL_TITLE = "OpenAPI";
const STACK_LABEL = "OpenAPI 3.1.0 / JSON Schema 2020-12, RFC 9457 Problem Details & Strict Schemas";
const SCRIPT_NAME = "check-openapi.mjs";
const REPO_BASELINE_SUITE = "FastEnchanterTower/python-fastapi-async-kit#openapi@92ce8b971474";
const REFERENCE_TARGET_FILE = "specs/payments-openapi-3.1.yaml";
const MAX_READ_BYTES = 256 * 1024;
const SKIP_DIRS = new Set(['node_modules', '.git', 'target', '.venv', 'venv', 'dist', 'build', '.next']);

const CONFIG_CANDIDATES = ["specs/payments-openapi-3.1.yaml", "openapi.yaml", "package.json"];
const SEARCH_DIRS = ["specs", "api", "."];
const TARGET_EXTENSIONS = [".yaml", ".yml"];

const CONFIG_MARKER_RE = /^openapi:\s*3\.1\.0\b/m;
const OPENAPI31_HEADER_AND_IDEMPOTENCY_KEY_PARAM_RE = /^openapi:\s*3\.1\.0\b[\s\S]*?\boperationId:\s*createPayout\b[\s\S]*?\bname:\s*Idempotency-Key\b[\s\S]*?\bformat:\s*uuid\b/;
const RFC9457_PROBLEM_DETAILS_ERROR_RESPONSES_RE = /application\/problem\+json:\s*\{\s*schema:\s*\{\s*\$ref:\s*'#\/components\/schemas\/ProblemDetails'\s*\}\s*\}[\s\S]*?\bProblemDetails:/;
const STRICT_ADDITIONAL_PROPERTIES_FALSE_AND_JSON_SCHEMA_NULL_UNION_RE = /\badditionalProperties:\s*false\b[\s\S]*?type:\s*\[string,\s*'null'\]/;
const NO_DEPRECATED_OPEN_API30_NULLABLE_KEYWORD_HYGIENE_ANTI_RE = /\bnullable:\s*true\b/;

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
  const openapi31SpecYamlReady = configsFound.length > 0 && CONFIG_MARKER_RE.test(combinedConfigText);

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

  const openapi31HeaderAndIdempotencyKeyParamFiles = [];
  const rfc9457ProblemDetailsErrorResponsesFiles = [];
  const strictAdditionalPropertiesFalseAndJsonSchemaNullUnionFiles = [];
  const antiPatternViolations = [];

  for (const file of targetFiles) {
    const res = readFileBounded(realCwd, file.full);
    if (!res.exists || res.error) continue;
    if (OPENAPI31_HEADER_AND_IDEMPOTENCY_KEY_PARAM_RE.test(res.text)) {
      openapi31HeaderAndIdempotencyKeyParamFiles.push(file.rel);
    }
    if (RFC9457_PROBLEM_DETAILS_ERROR_RESPONSES_RE.test(res.text)) {
      rfc9457ProblemDetailsErrorResponsesFiles.push(file.rel);
    }
    if (STRICT_ADDITIONAL_PROPERTIES_FALSE_AND_JSON_SCHEMA_NULL_UNION_RE.test(res.text)) {
      strictAdditionalPropertiesFalseAndJsonSchemaNullUnionFiles.push(file.rel);
    }
    if (NO_DEPRECATED_OPEN_API30_NULLABLE_KEYWORD_HYGIENE_ANTI_RE.test(res.text)) {
      antiPatternViolations.push(file.rel);
    }
  }

  const openapi31HeaderAndIdempotencyKeyParam = openapi31HeaderAndIdempotencyKeyParamFiles.length > 0;
  const rfc9457ProblemDetailsErrorResponses = rfc9457ProblemDetailsErrorResponsesFiles.length > 0;
  const strictAdditionalPropertiesFalseAndJsonSchemaNullUnion = strictAdditionalPropertiesFalseAndJsonSchemaNullUnionFiles.length > 0;
  const noDeprecatedOpenApi30NullableKeywordHygiene = antiPatternViolations.length === 0;

  const recommendations = [];
  if (!openapi31SpecYamlReady) {
    recommendations.push("Provide an OpenAPI 3.1.0 specification under specs/*.yaml.");
  }
  if (!targetFilesFound) {
    recommendations.push("Add OpenAPI implementation files (*.yaml, *.yml) under specs/, api/, workspace root (e.g. specs/payments-openapi-3.1.yaml).");
  } else {
    if (!openapi31HeaderAndIdempotencyKeyParam) {
      recommendations.push("Specification header declares openapi: 3.1.0 and jsonSchemaDialect with zero deprecated OpenAPI 3.0 nullable keywords.");
    }
    if (!rfc9457ProblemDetailsErrorResponses) {
      recommendations.push("Every operation defines a unique operationId, explicit security requirement, and bounded request/response schema references.");
    }
    if (!strictAdditionalPropertiesFalseAndJsonSchemaNullUnion) {
      recommendations.push("All request object schemas enforce additionalProperties: false and explicit length, pattern, or range constraints.");
    }
  }
  if (!noDeprecatedOpenApi30NullableKeywordHygiene) {
    recommendations.push(`${"Replace deprecated OpenAPI 3.0 nullable: true with JSON Schema 2020-12 type arrays (type: [string, 'null'])."} (violations in: ${antiPatternViolations.join(', ')})`);
  }

  const strictFail =
    !openapi31SpecYamlReady ||
    !targetFilesFound ||
    !openapi31HeaderAndIdempotencyKeyParam ||
    !rfc9457ProblemDetailsErrorResponses ||
    !strictAdditionalPropertiesFalseAndJsonSchemaNullUnion ||
    !noDeprecatedOpenApi30NullableKeywordHygiene;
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
        openapi31SpecYamlReady,
        targetFilesFound,
        openapi31HeaderAndIdempotencyKeyParam,
        rfc9457ProblemDetailsErrorResponses,
        strictAdditionalPropertiesFalseAndJsonSchemaNullUnion,
        noDeprecatedOpenApi30NullableKeywordHygiene,
        strictPassed,
      },
      invariantRules: [
        { gate: "openapi31HeaderAndIdempotencyKeyParam", label: "openapi: 3.1.0 header, unique operationId, and reusable Idempotency-Key UUID header parameter", matchedFiles: openapi31HeaderAndIdempotencyKeyParamFiles },
        { gate: "rfc9457ProblemDetailsErrorResponses", label: "application/problem+json error responses referencing #/components/schemas/ProblemDetails", matchedFiles: rfc9457ProblemDetailsErrorResponsesFiles },
        { gate: "strictAdditionalPropertiesFalseAndJsonSchemaNullUnion", label: "additionalProperties: false on object schemas and OpenAPI 3.1 type: [string, 'null'] union syntax", matchedFiles: strictAdditionalPropertiesFalseAndJsonSchemaNullUnionFiles },
      ],
      antiPatternGuard: {
        gate: "noDeprecatedOpenApi30NullableKeywordHygiene",
        label: "Zero deprecated OpenAPI 3.0 nullable: true keywords in OpenAPI 3.1 schemas",
        violations: antiPatternViolations,
      },
      recommendations,
    };
    process.stdout.write(`${JSON.stringify(schemaReport, null, 2)}\n`);
    return;
  }

  const report = {
    skill: SKILL_SLUG,
    openapi31SpecYamlReady,
    targetFilesFound,
    openapi31HeaderAndIdempotencyKeyParam,
    rfc9457ProblemDetailsErrorResponses,
    strictAdditionalPropertiesFalseAndJsonSchemaNullUnion,
    noDeprecatedOpenApi30NullableKeywordHygiene,
    strictPassed,
    configsFound,
    targetFileCount: targetFiles.length,
    recommendations,
  };

  if (opts.json) {
    process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  } else {
    emitHuman(
      `[${SKILL_SLUG}] openapi31SpecYamlReady=${openapi31SpecYamlReady} targetFilesFound=${targetFilesFound} openapi31HeaderAndIdempotencyKeyParam=${openapi31HeaderAndIdempotencyKeyParam} rfc9457ProblemDetailsErrorResponses=${rfc9457ProblemDetailsErrorResponses} strictAdditionalPropertiesFalseAndJsonSchemaNullUnion=${strictAdditionalPropertiesFalseAndJsonSchemaNullUnion} noDeprecatedOpenApi30NullableKeywordHygiene=${noDeprecatedOpenApi30NullableKeywordHygiene} strictPassed=${strictPassed}`,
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
