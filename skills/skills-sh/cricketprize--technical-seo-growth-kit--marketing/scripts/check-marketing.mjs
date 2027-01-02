#!/usr/bin/env node
// check-marketing.mjs — Bespoke workspace & architecture diagnostic inspector for `marketing` (Marketing)
// Stack: TypeScript / Server-Side Attribution & Consent-Safe Analytics
// Repository Baseline Suite: CricketPrize/technical-seo-growth-kit (edition dd66f87dd79e)
import fs from 'node:fs';
import path from 'node:path';
import minimist from 'minimist';

const SKILL_SLUG = "marketing";
const SKILL_TITLE = "Marketing";
const STACK_LABEL = "TypeScript / Server-Side Attribution & Consent-Safe Analytics";
const SCRIPT_NAME = "check-marketing.mjs";
const REPO_BASELINE_SUITE = "CricketPrize/technical-seo-growth-kit#marketing@dd66f87dd79e";
const REFERENCE_TARGET_FILE = "src/attribution/utmIngestion.ts";
const MAX_READ_BYTES = 256 * 1024;
const SKIP_DIRS = new Set(['node_modules', '.git', 'target', '.venv', 'venv', 'dist', 'build', '.next']);

const CONFIG_CANDIDATES = ["package.json", "tsconfig.json"];
const EXPECTED_PACKAGES = ["typescript"];
const SEARCH_DIRS = ["src/attribution", "src", "app"];
const TARGET_EXTENSIONS = [".ts", ".js", ".mjs"];

const CONFIG_MARKER_RE = /"typescript"\s*:|"strict"\s*:\s*true|"type"\s*:\s*"module"/m;
const CANONICAL_UTM_MEDIUM_ALLOWLIST_RE = /\bALLOWED_MEDIUMS\b[\s\S]*?\bcanonicalizeUtm\b/;
const DETERMINISTIC_HMAC_EVENT_ID_RE = /\bcreateHmac\s*\(\s*['\"]sha256['\"][\s\S]*?\borderId\b/;
const CONSENT_AND_GPC_GATE_BEFORE_HASHING_RE = /\bconsent\.ads\s*&&\s*!payload\.consent\.globalPrivacyControl\b|\bglobalPrivacyControl\b[\s\S]*?\bhashedMatchKey\b/;
const NO_RAW_PII_IN_EVENT_ENVELOPE_HYGIENE_ANTI_RE = /\brawEmail\s*:\s*payload\.customerIdentifier\b|\bmd5\s*\(/;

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
  const marketingAttributionConfigReady =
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

  const canonicalUtmMediumAllowlistFiles = [];
  const deterministicHmacEventIdFiles = [];
  const consentAndGpcGateBeforeHashingFiles = [];
  const antiPatternViolations = [];

  for (const file of targetFiles) {
    const res = readFileBounded(realCwd, file.full);
    if (!res.exists || res.error) continue;
    if (CANONICAL_UTM_MEDIUM_ALLOWLIST_RE.test(res.text)) {
      canonicalUtmMediumAllowlistFiles.push(file.rel);
    }
    if (DETERMINISTIC_HMAC_EVENT_ID_RE.test(res.text)) {
      deterministicHmacEventIdFiles.push(file.rel);
    }
    if (CONSENT_AND_GPC_GATE_BEFORE_HASHING_RE.test(res.text)) {
      consentAndGpcGateBeforeHashingFiles.push(file.rel);
    }
    if (NO_RAW_PII_IN_EVENT_ENVELOPE_HYGIENE_ANTI_RE.test(res.text)) {
      antiPatternViolations.push(file.rel);
    }
  }

  const canonicalUtmMediumAllowlist = canonicalUtmMediumAllowlistFiles.length > 0;
  const deterministicHmacEventId = deterministicHmacEventIdFiles.length > 0;
  const consentAndGpcGateBeforeHashing = consentAndGpcGateBeforeHashingFiles.length > 0;
  const noRawPiiInEventEnvelopeHygiene = antiPatternViolations.length === 0;

  const recommendations = [];
  if (!marketingAttributionConfigReady) {
    recommendations.push("Configure package.json and tsconfig.json for server-side marketing attribution ingestion.");
  }
  if (!targetFilesFound) {
    recommendations.push("Add Marketing implementation files (*.ts, *.js, *.mjs) under src/attribution/, src/, app/ (e.g. src/attribution/utmIngestion.ts).");
  } else {
    if (!canonicalUtmMediumAllowlist) {
      recommendations.push("UTM normalization enforces an explicit medium allowlist and length/character sanitization prior to warehouse ingestion.");
    }
    if (!deterministicHmacEventId) {
      recommendations.push("Server-side and client-side conversion events emit an identical deterministic eventId derived from the authoritative order/transaction ID.");
    }
    if (!consentAndGpcGateBeforeHashing) {
      recommendations.push("Consent state (consent.ads and Sec-GPC) is checked server-side before hashing match keys or dispatching CAPI payloads.");
    }
  }
  if (!noRawPiiInEventEnvelopeHygiene) {
    recommendations.push(`${"Never forward unhashed customer identifiers or weak MD5 hashes; gate on consent + Sec-GPC and use SHA-256."} (violations in: ${antiPatternViolations.join(', ')})`);
  }

  const strictFail =
    !marketingAttributionConfigReady ||
    !targetFilesFound ||
    !canonicalUtmMediumAllowlist ||
    !deterministicHmacEventId ||
    !consentAndGpcGateBeforeHashing ||
    !noRawPiiInEventEnvelopeHygiene;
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
        marketingAttributionConfigReady,
        targetFilesFound,
        canonicalUtmMediumAllowlist,
        deterministicHmacEventId,
        consentAndGpcGateBeforeHashing,
        noRawPiiInEventEnvelopeHygiene,
        strictPassed,
      },
      invariantRules: [
        { gate: "canonicalUtmMediumAllowlist", label: "ALLOWED_MEDIUMS allowlist and token normalization for UTM parameters", matchedFiles: canonicalUtmMediumAllowlistFiles },
        { gate: "deterministicHmacEventId", label: "Deterministic HMAC-SHA256 eventId derived from eventName and authoritative orderId", matchedFiles: deterministicHmacEventIdFiles },
        { gate: "consentAndGpcGateBeforeHashing", label: "Server-side consent.ads and !consent.globalPrivacyControl gate prior to SHA-256 match-key hashing", matchedFiles: consentAndGpcGateBeforeHashingFiles },
      ],
      antiPatternGuard: {
        gate: "noRawPiiInEventEnvelopeHygiene",
        label: "No unhashed raw email or phone fields forwarded in ad-platform attribution envelopes",
        violations: antiPatternViolations,
      },
      recommendations,
    };
    process.stdout.write(`${JSON.stringify(schemaReport, null, 2)}\n`);
    return;
  }

  const report = {
    skill: SKILL_SLUG,
    marketingAttributionConfigReady,
    targetFilesFound,
    canonicalUtmMediumAllowlist,
    deterministicHmacEventId,
    consentAndGpcGateBeforeHashing,
    noRawPiiInEventEnvelopeHygiene,
    strictPassed,
    configsFound,
    targetFileCount: targetFiles.length,
    recommendations,
  };

  if (opts.json) {
    process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  } else {
    emitHuman(
      `[${SKILL_SLUG}] marketingAttributionConfigReady=${marketingAttributionConfigReady} targetFilesFound=${targetFilesFound} canonicalUtmMediumAllowlist=${canonicalUtmMediumAllowlist} deterministicHmacEventId=${deterministicHmacEventId} consentAndGpcGateBeforeHashing=${consentAndGpcGateBeforeHashing} noRawPiiInEventEnvelopeHygiene=${noRawPiiInEventEnvelopeHygiene} strictPassed=${strictPassed}`,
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
