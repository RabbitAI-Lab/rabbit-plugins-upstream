#!/usr/bin/env node
// check-auth.mjs — Bespoke workspace & architecture diagnostic inspector for `auth` (Auth)
// Stack: Python / Argon2id Password Hashing, SHA-256 Opaque Sessions & Step-Up MFA
// Repository Baseline Suite: GleamEnvoyRotation35/sqlite-turso-embedded-db (edition a41ea151dc2a)
import fs from 'node:fs';
import path from 'node:path';
import minimist from 'minimist';

const SKILL_SLUG = "auth";
const SKILL_TITLE = "Auth";
const STACK_LABEL = "Python / Argon2id Password Hashing, SHA-256 Opaque Sessions & Step-Up MFA";
const SCRIPT_NAME = "check-auth.mjs";
const REPO_BASELINE_SUITE = "GleamEnvoyRotation35/sqlite-turso-embedded-db#auth@a41ea151dc2a";
const REFERENCE_TARGET_FILE = "src/auth/session_manager.py";
const MAX_READ_BYTES = 256 * 1024;
const SKIP_DIRS = new Set(['node_modules', '.git', 'target', '.venv', 'venv', 'dist', 'build', '.next']);

const CONFIG_CANDIDATES = ["pyproject.toml", "requirements.txt"];
const SEARCH_DIRS = ["src/auth", "src", "app"];
const TARGET_EXTENSIONS = [".py"];

const CONFIG_MARKER_RE = /argon2|requires-python/m;
const CSPRNG_TOKEN_AND_SHA256_SERVER_HASH_RE = /\bhashlib\.sha256\s*\(\s*raw_token\.encode\s*\(\s*\"utf-8\"\s*\)\s*\)\.hexdigest\s*\(\s*\)[\s\S]*?\bsecrets\.token_urlsafe\s*\(\s*32\s*\)/;
const DUAL_IDLE_AND_ABSOLUTE_TTL_ENFORCEMENT_RE = /\bIDLE_TTL_SECONDS\s*=\s*1800\b[\s\S]*?\bABSOLUTE_TTL_SECONDS\s*=\s*28800\b[\s\S]*?\babs_age\s*>\s*ABSOLUTE_TTL_SECONDS\b/;
const SESSION_ROTATION_AND_STEP_UP_MFA_CSRF_CHECK_RE = /\bdef\s+rotate_session\b[\s\S]*?\bdef\s+verify_csrf_and_step_up\b[\s\S]*?\bhmac\.compare_digest\b[\s\S]*?\bSTEP_UP_MAX_AGE_SECONDS\b/;
const NO_WEAK_RANDOM_OR_PLAINTEXT_SESSION_STORE_HYGIENE_ANTI_RE = /\brandom\.(?:choices|randint|randbytes)\s*\(/;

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
  const authSessionPyprojectReady = configsFound.length > 0 && CONFIG_MARKER_RE.test(combinedConfigText);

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

  const csprngTokenAndSha256ServerHashFiles = [];
  const dualIdleAndAbsoluteTtlEnforcementFiles = [];
  const sessionRotationAndStepUpMfaCsrfCheckFiles = [];
  const antiPatternViolations = [];

  for (const file of targetFiles) {
    const res = readFileBounded(realCwd, file.full);
    if (!res.exists || res.error) continue;
    if (CSPRNG_TOKEN_AND_SHA256_SERVER_HASH_RE.test(res.text)) {
      csprngTokenAndSha256ServerHashFiles.push(file.rel);
    }
    if (DUAL_IDLE_AND_ABSOLUTE_TTL_ENFORCEMENT_RE.test(res.text)) {
      dualIdleAndAbsoluteTtlEnforcementFiles.push(file.rel);
    }
    if (SESSION_ROTATION_AND_STEP_UP_MFA_CSRF_CHECK_RE.test(res.text)) {
      sessionRotationAndStepUpMfaCsrfCheckFiles.push(file.rel);
    }
    if (NO_WEAK_RANDOM_OR_PLAINTEXT_SESSION_STORE_HYGIENE_ANTI_RE.test(res.text)) {
      antiPatternViolations.push(file.rel);
    }
  }

  const csprngTokenAndSha256ServerHash = csprngTokenAndSha256ServerHashFiles.length > 0;
  const dualIdleAndAbsoluteTtlEnforcement = dualIdleAndAbsoluteTtlEnforcementFiles.length > 0;
  const sessionRotationAndStepUpMfaCsrfCheck = sessionRotationAndStepUpMfaCsrfCheckFiles.length > 0;
  const noWeakRandomOrPlaintextSessionStoreHygiene = antiPatternViolations.length === 0;

  const recommendations = [];
  if (!authSessionPyprojectReady) {
    recommendations.push("Declare argon2-cffi in pyproject.toml with requires-python >= 3.12.");
  }
  if (!targetFilesFound) {
    recommendations.push("Add Auth implementation files (*.py) under src/auth/, src/, app/ (e.g. src/auth/session_manager.py).");
  } else {
    if (!csprngTokenAndSha256ServerHash) {
      recommendations.push("Password verification uses Argon2id with memory-hard parameters and constant-time dummy verification for unknown principals.");
    }
    if (!dualIdleAndAbsoluteTtlEnforcement) {
      recommendations.push("Opaque session tokens have >= 256 bits CSPRNG entropy (secrets.token_urlsafe(32)) and only SHA-256 hashes are stored server-side.");
    }
    if (!sessionRotationAndStepUpMfaCsrfCheck) {
      recommendations.push("Session cookies enforce __Host- naming, HttpOnly, Secure, SameSite=Lax, and Path=/.");
    }
  }
  if (!noWeakRandomOrPlaintextSessionStoreHygiene) {
    recommendations.push(`${"Generate session and CSRF tokens exclusively with Python's secrets module (secrets.token_urlsafe)."} (violations in: ${antiPatternViolations.join(', ')})`);
  }

  const strictFail =
    !authSessionPyprojectReady ||
    !targetFilesFound ||
    !csprngTokenAndSha256ServerHash ||
    !dualIdleAndAbsoluteTtlEnforcement ||
    !sessionRotationAndStepUpMfaCsrfCheck ||
    !noWeakRandomOrPlaintextSessionStoreHygiene;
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
        authSessionPyprojectReady,
        targetFilesFound,
        csprngTokenAndSha256ServerHash,
        dualIdleAndAbsoluteTtlEnforcement,
        sessionRotationAndStepUpMfaCsrfCheck,
        noWeakRandomOrPlaintextSessionStoreHygiene,
        strictPassed,
      },
      invariantRules: [
        { gate: "csprngTokenAndSha256ServerHash", label: "256-bit secrets.token_urlsafe(32) issuance storing only hashlib.sha256(raw_token).hexdigest() in SessionRecord", matchedFiles: csprngTokenAndSha256ServerHashFiles },
        { gate: "dualIdleAndAbsoluteTtlEnforcement", label: "Dual IDLE_TTL_SECONDS (1800) and non-extendable ABSOLUTE_TTL_SECONDS (28800) session expiry checks", matchedFiles: dualIdleAndAbsoluteTtlEnforcementFiles },
        { gate: "sessionRotationAndStepUpMfaCsrfCheck", label: "rotate_session invalidating old token_hash and verify_csrf_and_step_up checking hmac.compare_digest + STEP_UP_MAX_AGE_SECONDS", matchedFiles: sessionRotationAndStepUpMfaCsrfCheckFiles },
      ],
      antiPatternGuard: {
        gate: "noWeakRandomOrPlaintextSessionStoreHygiene",
        label: "No non-cryptographic random.choices token generation in session managers",
        violations: antiPatternViolations,
      },
      recommendations,
    };
    process.stdout.write(`${JSON.stringify(schemaReport, null, 2)}\n`);
    return;
  }

  const report = {
    skill: SKILL_SLUG,
    authSessionPyprojectReady,
    targetFilesFound,
    csprngTokenAndSha256ServerHash,
    dualIdleAndAbsoluteTtlEnforcement,
    sessionRotationAndStepUpMfaCsrfCheck,
    noWeakRandomOrPlaintextSessionStoreHygiene,
    strictPassed,
    configsFound,
    targetFileCount: targetFiles.length,
    recommendations,
  };

  if (opts.json) {
    process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  } else {
    emitHuman(
      `[${SKILL_SLUG}] authSessionPyprojectReady=${authSessionPyprojectReady} targetFilesFound=${targetFilesFound} csprngTokenAndSha256ServerHash=${csprngTokenAndSha256ServerHash} dualIdleAndAbsoluteTtlEnforcement=${dualIdleAndAbsoluteTtlEnforcement} sessionRotationAndStepUpMfaCsrfCheck=${sessionRotationAndStepUpMfaCsrfCheck} noWeakRandomOrPlaintextSessionStoreHygiene=${noWeakRandomOrPlaintextSessionStoreHygiene} strictPassed=${strictPassed}`,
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
