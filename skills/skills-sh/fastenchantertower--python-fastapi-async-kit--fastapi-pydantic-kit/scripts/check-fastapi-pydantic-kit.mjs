#!/usr/bin/env node
// check-fastapi-pydantic-kit.mjs — Bespoke workspace & architecture diagnostic inspector for `fastapi-pydantic-kit` (Fastapi Pydantic Kit)
// Stack: Python / fastapi APIRouter, Pydantic v2 Strict Models, DI & RFC 9457 Errors
// Repository Baseline Suite: FastEnchanterTower/python-fastapi-async-kit (edition d2de060fe51a)
import fs from 'node:fs';
import path from 'node:path';
import minimist from 'minimist';

const SKILL_SLUG = "fastapi-pydantic-kit";
const SKILL_TITLE = "Fastapi Pydantic Kit";
const STACK_LABEL = "Python / fastapi APIRouter, Pydantic v2 Strict Models, DI & RFC 9457 Errors";
const SCRIPT_NAME = "check-fastapi-pydantic-kit.mjs";
const REPO_BASELINE_SUITE = "FastEnchanterTower/python-fastapi-async-kit#fastapi-pydantic-kit@d2de060fe51a";
const REFERENCE_TARGET_FILE = "src/api/routers/ledger_transfers.py";
const MAX_READ_BYTES = 256 * 1024;
const SKIP_DIRS = new Set(['node_modules', '.git', 'target', '.venv', 'venv', 'dist', 'build', '.next']);

const CONFIG_CANDIDATES = ["pyproject.toml", "requirements.txt", "uv.lock"];
const SEARCH_DIRS = ["src/api", "src", "app"];
const TARGET_EXTENSIONS = [".py"];

const CONFIG_MARKER_RE = /\bfastapi\b[\s\S]*?\bpydantic\b|\bpydantic\b[\s\S]*?\bfastapi\b/m;
const STRICT_FROZEN_CONFIG_DICT_AND_MODEL_VALIDATOR_RE = /\bConfigDict\s*\(\s*extra\s*=\s*\"forbid\"\s*,\s*frozen\s*=\s*True\b[\s\S]*?@model_validator\s*\(\s*mode\s*=\s*\"after\"\s*\)/;
const ANNOTATED_DEPENDS_PROTOCOL_INJECTION_RE = /\bclass\s+TransferRepository\s*\(\s*Protocol\s*\)[\s\S]*?\bAnnotated\[TransferRepository\s*,\s*Depends\s*\(\s*get_transfer_repo\s*\)\s*\]/;
const RESPONSE_MODEL_IDEMPOTENCY_HEADER_AND409_CONFLICT_RE = /\bresponse_model\s*=\s*TransferResponse\b[\s\S]*?Header\s*\(\s*alias\s*=\s*\"Idempotency-Key\"[\s\S]*?\bHTTP_409_CONFLICT\b/;
const NO_EXTRA_ALLOW_OR_PYDANTIC_V1_VALIDATOR_HYGIENE_ANTI_RE = /\bextra\s*=\s*['\"]allow['\"]|@validator\s*\(/;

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
  const fastapiPydanticPyprojectReady = configsFound.length > 0 && CONFIG_MARKER_RE.test(combinedConfigText);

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

  const strictFrozenConfigDictAndModelValidatorFiles = [];
  const annotatedDependsProtocolInjectionFiles = [];
  const responseModelIdempotencyHeaderAnd409ConflictFiles = [];
  const antiPatternViolations = [];

  for (const file of targetFiles) {
    const res = readFileBounded(realCwd, file.full);
    if (!res.exists || res.error) continue;
    if (STRICT_FROZEN_CONFIG_DICT_AND_MODEL_VALIDATOR_RE.test(res.text)) {
      strictFrozenConfigDictAndModelValidatorFiles.push(file.rel);
    }
    if (ANNOTATED_DEPENDS_PROTOCOL_INJECTION_RE.test(res.text)) {
      annotatedDependsProtocolInjectionFiles.push(file.rel);
    }
    if (RESPONSE_MODEL_IDEMPOTENCY_HEADER_AND409_CONFLICT_RE.test(res.text)) {
      responseModelIdempotencyHeaderAnd409ConflictFiles.push(file.rel);
    }
    if (NO_EXTRA_ALLOW_OR_PYDANTIC_V1_VALIDATOR_HYGIENE_ANTI_RE.test(res.text)) {
      antiPatternViolations.push(file.rel);
    }
  }

  const strictFrozenConfigDictAndModelValidator = strictFrozenConfigDictAndModelValidatorFiles.length > 0;
  const annotatedDependsProtocolInjection = annotatedDependsProtocolInjectionFiles.length > 0;
  const responseModelIdempotencyHeaderAnd409Conflict = responseModelIdempotencyHeaderAnd409ConflictFiles.length > 0;
  const noExtraAllowOrPydanticV1ValidatorHygiene = antiPatternViolations.length === 0;

  const recommendations = [];
  if (!fastapiPydanticPyprojectReady) {
    recommendations.push("Declare fastapi and pydantic>=2.10 in pyproject.toml with requires-python >= 3.12.");
  }
  if (!targetFilesFound) {
    recommendations.push("Add Fastapi Pydantic Kit implementation files (*.py) under src/api/, src/, app/ (e.g. src/api/routers/ledger_transfers.py).");
  } else {
    if (!strictFrozenConfigDictAndModelValidator) {
      recommendations.push("All inbound Pydantic v2 request models enforce ConfigDict(extra='forbid', frozen=True) and cross-field @model_validator checks.");
    }
    if (!annotatedDependsProtocolInjection) {
      recommendations.push("Every route declares an explicit response_model DTO and injects infrastructure collaborators through Annotated[..., Depends(...)].");
    }
    if (!responseModelIdempotencyHeaderAnd409Conflict) {
      recommendations.push("Mutating POST routes require bounded Idempotency-Key headers and map duplicate submissions to HTTP 409.");
    }
  }
  if (!noExtraAllowOrPydanticV1ValidatorHygiene) {
    recommendations.push(`${"Enforce ConfigDict(extra='forbid', frozen=True) and Pydantic v2 @field_validator / @model_validator."} (violations in: ${antiPatternViolations.join(', ')})`);
  }

  const strictFail =
    !fastapiPydanticPyprojectReady ||
    !targetFilesFound ||
    !strictFrozenConfigDictAndModelValidator ||
    !annotatedDependsProtocolInjection ||
    !responseModelIdempotencyHeaderAnd409Conflict ||
    !noExtraAllowOrPydanticV1ValidatorHygiene;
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
        fastapiPydanticPyprojectReady,
        targetFilesFound,
        strictFrozenConfigDictAndModelValidator,
        annotatedDependsProtocolInjection,
        responseModelIdempotencyHeaderAnd409Conflict,
        noExtraAllowOrPydanticV1ValidatorHygiene,
        strictPassed,
      },
      invariantRules: [
        { gate: "strictFrozenConfigDictAndModelValidator", label: "Pydantic v2 ConfigDict(extra='forbid', frozen=True, str_strip_whitespace=True) and @model_validator(mode='after')", matchedFiles: strictFrozenConfigDictAndModelValidatorFiles },
        { gate: "annotatedDependsProtocolInjection", label: "Protocol repository abstraction injected via Annotated[TransferRepository, Depends(get_transfer_repo)]", matchedFiles: annotatedDependsProtocolInjectionFiles },
        { gate: "responseModelIdempotencyHeaderAnd409Conflict", label: "Explicit response_model=TransferResponse, bounded Header(alias='Idempotency-Key'), and HTTP_409_CONFLICT duplicate mapping", matchedFiles: responseModelIdempotencyHeaderAnd409ConflictFiles },
      ],
      antiPatternGuard: {
        gate: "noExtraAllowOrPydanticV1ValidatorHygiene",
        label: "No extra='allow' on request models or deprecated Pydantic v1 @validator decorators",
        violations: antiPatternViolations,
      },
      recommendations,
    };
    process.stdout.write(`${JSON.stringify(schemaReport, null, 2)}\n`);
    return;
  }

  const report = {
    skill: SKILL_SLUG,
    fastapiPydanticPyprojectReady,
    targetFilesFound,
    strictFrozenConfigDictAndModelValidator,
    annotatedDependsProtocolInjection,
    responseModelIdempotencyHeaderAnd409Conflict,
    noExtraAllowOrPydanticV1ValidatorHygiene,
    strictPassed,
    configsFound,
    targetFileCount: targetFiles.length,
    recommendations,
  };

  if (opts.json) {
    process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  } else {
    emitHuman(
      `[${SKILL_SLUG}] fastapiPydanticPyprojectReady=${fastapiPydanticPyprojectReady} targetFilesFound=${targetFilesFound} strictFrozenConfigDictAndModelValidator=${strictFrozenConfigDictAndModelValidator} annotatedDependsProtocolInjection=${annotatedDependsProtocolInjection} responseModelIdempotencyHeaderAnd409Conflict=${responseModelIdempotencyHeaderAnd409Conflict} noExtraAllowOrPydanticV1ValidatorHygiene=${noExtraAllowOrPydanticV1ValidatorHygiene} strictPassed=${strictPassed}`,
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
