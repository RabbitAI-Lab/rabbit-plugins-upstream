#!/usr/bin/env node
// check-security-kit.mjs — Bespoke workspace & architecture diagnostic inspector for `security-kit` (Security Kit)
// Stack: Python / SSRF DNS-Pinning Egress Guard, Constant-Time HMAC & Replay Protection
// Repository Baseline Suite: MajestyWidowBeam/solana-spl-anchor-kit (edition 1896f3821e62)
import fs from 'node:fs';
import path from 'node:path';
import minimist from 'minimist';

const SKILL_SLUG = "security-kit";
const SKILL_TITLE = "Security Kit";
const STACK_LABEL = "Python / SSRF DNS-Pinning Egress Guard, Constant-Time HMAC & Replay Protection";
const SCRIPT_NAME = "check-security-kit.mjs";
const REPO_BASELINE_SUITE = "MajestyWidowBeam/solana-spl-anchor-kit#security-kit@1896f3821e62";
const REFERENCE_TARGET_FILE = "src/security/webhook_ssrf_guard.py";
const MAX_READ_BYTES = 256 * 1024;
const SKIP_DIRS = new Set(['node_modules', '.git', 'target', '.venv', 'venv', 'dist', 'build', '.next']);

const CONFIG_CANDIDATES = ["pyproject.toml", "requirements.txt"];
const SEARCH_DIRS = ["src/security", "src", "app"];
const TARGET_EXTENSIONS = [".py"];

const CONFIG_MARKER_RE = /requires-python|security|ssrf/m;
const HTTPS_PORT443_AND_NO_USERINFO_VALIDATION_RE = /\bALLOWED_PORTS\s*=\s*frozenset\s*\(\s*\{\s*443\s*\}\s*\)[\s\S]*?\bparsed\.scheme\s*!=\s*\"https\"[\s\S]*?\bparsed\.username\s+or\s+parsed\.password\b/;
const DNS_RESOLUTION_AND_IS_GLOBAL_IP_ENFORCEMENT_RE = /\bsocket\.getaddrinfo\b[\s\S]*?\bipaddress\.ip_address\b[\s\S]*?\bnot\s+addr\.is_global\s+or\s+addr\.is_multicast\s+or\s+addr\.is_private\s+or\s+addr\.is_loopback\s+or\s+addr\.is_link_local\b/;
const REPLAY_WINDOW_AND_CONSTANT_TIME_WEBHOOK_HMAC_RE = /\bMAX_REPLAY_SKEW_SECONDS\s*=\s*300\b[\s\S]*?\babs\s*\(\s*current\s*-\s*ts\s*\)\s*>\s*MAX_REPLAY_SKEW_SECONDS[\s\S]*?\bhmac\.compare_digest\b/;
const NO_STRING_PREFIX_LOOPBACK_ONLY_SSRF_CHECK_HYGIENE_ANTI_RE = /raw_url\.startswith\s*\(\s*['\"]http:\/\/localhost['\"]\s*\)/;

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
  const securityKitPyprojectReady = configsFound.length > 0 && CONFIG_MARKER_RE.test(combinedConfigText);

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

  const httpsPort443AndNoUserinfoValidationFiles = [];
  const dnsResolutionAndIsGlobalIpEnforcementFiles = [];
  const replayWindowAndConstantTimeWebhookHmacFiles = [];
  const antiPatternViolations = [];

  for (const file of targetFiles) {
    const res = readFileBounded(realCwd, file.full);
    if (!res.exists || res.error) continue;
    if (HTTPS_PORT443_AND_NO_USERINFO_VALIDATION_RE.test(res.text)) {
      httpsPort443AndNoUserinfoValidationFiles.push(file.rel);
    }
    if (DNS_RESOLUTION_AND_IS_GLOBAL_IP_ENFORCEMENT_RE.test(res.text)) {
      dnsResolutionAndIsGlobalIpEnforcementFiles.push(file.rel);
    }
    if (REPLAY_WINDOW_AND_CONSTANT_TIME_WEBHOOK_HMAC_RE.test(res.text)) {
      replayWindowAndConstantTimeWebhookHmacFiles.push(file.rel);
    }
    if (NO_STRING_PREFIX_LOOPBACK_ONLY_SSRF_CHECK_HYGIENE_ANTI_RE.test(res.text)) {
      antiPatternViolations.push(file.rel);
    }
  }

  const httpsPort443AndNoUserinfoValidation = httpsPort443AndNoUserinfoValidationFiles.length > 0;
  const dnsResolutionAndIsGlobalIpEnforcement = dnsResolutionAndIsGlobalIpEnforcementFiles.length > 0;
  const replayWindowAndConstantTimeWebhookHmac = replayWindowAndConstantTimeWebhookHmacFiles.length > 0;
  const noStringPrefixLoopbackOnlySsrfCheckHygiene = antiPatternViolations.length === 0;

  const recommendations = [];
  if (!securityKitPyprojectReady) {
    recommendations.push("Create pyproject.toml with requires-python >= 3.12 for the SSRF and webhook security kit.");
  }
  if (!targetFilesFound) {
    recommendations.push("Add Security Kit implementation files (*.py) under src/security/, src/, app/ (e.g. src/security/webhook_ssrf_guard.py).");
  } else {
    if (!httpsPort443AndNoUserinfoValidation) {
      recommendations.push("Egress validator restricts scheme to https, allowlists port 443, rejects URL userinfo, and enforces ipaddress.ip_address(...).is_global on every DNS record.");
    }
    if (!dnsResolutionAndIsGlobalIpEnforcement) {
      recommendations.push("Webhook verification validates raw bytes over {timestamp}.{raw_body} via hmac.compare_digest with a <= 300s skew window.");
    }
    if (!replayWindowAndConstantTimeWebhookHmac) {
      recommendations.push("HTTP client disables automatic redirects unless each hop re-runs validate_egress_url and pins the resolved address.");
    }
  }
  if (!noStringPrefixLoopbackOnlySsrfCheckHygiene) {
    recommendations.push(`${"Always resolve DNS via socket.getaddrinfo and verify ipaddress.ip_address(ip).is_global on every record."} (violations in: ${antiPatternViolations.join(', ')})`);
  }

  const strictFail =
    !securityKitPyprojectReady ||
    !targetFilesFound ||
    !httpsPort443AndNoUserinfoValidation ||
    !dnsResolutionAndIsGlobalIpEnforcement ||
    !replayWindowAndConstantTimeWebhookHmac ||
    !noStringPrefixLoopbackOnlySsrfCheckHygiene;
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
        securityKitPyprojectReady,
        targetFilesFound,
        httpsPort443AndNoUserinfoValidation,
        dnsResolutionAndIsGlobalIpEnforcement,
        replayWindowAndConstantTimeWebhookHmac,
        noStringPrefixLoopbackOnlySsrfCheckHygiene,
        strictPassed,
      },
      invariantRules: [
        { gate: "httpsPort443AndNoUserinfoValidation", label: "validate_egress_url enforcing parsed.scheme == 'https', rejecting username/password, and checking ALLOWED_PORTS = frozenset({443})", matchedFiles: httpsPort443AndNoUserinfoValidationFiles },
        { gate: "dnsResolutionAndIsGlobalIpEnforcement", label: "socket.getaddrinfo resolution verifying addr.is_global and blocking multicast/private/loopback/link_local IPs", matchedFiles: dnsResolutionAndIsGlobalIpEnforcementFiles },
        { gate: "replayWindowAndConstantTimeWebhookHmac", label: "MAX_REPLAY_SKEW_SECONDS = 300 window check and hmac.compare_digest over '{ts}.' + raw_body HMAC-SHA256", matchedFiles: replayWindowAndConstantTimeWebhookHmacFiles },
      ],
      antiPatternGuard: {
        gate: "noStringPrefixLoopbackOnlySsrfCheckHygiene",
        label: "No naive raw_url.startswith('localhost') string-prefix SSRF checks bypassing DNS resolution",
        violations: antiPatternViolations,
      },
      recommendations,
    };
    process.stdout.write(`${JSON.stringify(schemaReport, null, 2)}\n`);
    return;
  }

  const report = {
    skill: SKILL_SLUG,
    securityKitPyprojectReady,
    targetFilesFound,
    httpsPort443AndNoUserinfoValidation,
    dnsResolutionAndIsGlobalIpEnforcement,
    replayWindowAndConstantTimeWebhookHmac,
    noStringPrefixLoopbackOnlySsrfCheckHygiene,
    strictPassed,
    configsFound,
    targetFileCount: targetFiles.length,
    recommendations,
  };

  if (opts.json) {
    process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  } else {
    emitHuman(
      `[${SKILL_SLUG}] securityKitPyprojectReady=${securityKitPyprojectReady} targetFilesFound=${targetFilesFound} httpsPort443AndNoUserinfoValidation=${httpsPort443AndNoUserinfoValidation} dnsResolutionAndIsGlobalIpEnforcement=${dnsResolutionAndIsGlobalIpEnforcement} replayWindowAndConstantTimeWebhookHmac=${replayWindowAndConstantTimeWebhookHmac} noStringPrefixLoopbackOnlySsrfCheckHygiene=${noStringPrefixLoopbackOnlySsrfCheckHygiene} strictPassed=${strictPassed}`,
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
