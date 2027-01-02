#!/usr/bin/env node
// check-telegram-kit.mjs — Bespoke workspace & architecture diagnostic inspector for `telegram-kit` (Telegram Kit)
// Stack: TypeScript / Telegram Webhook Verification, Mini App WebAppData HMAC & Update Dedup
// Repository Baseline Suite: edgespearcupola/twilio-email-comms-hub (edition 7ec17d2acf0b)
import fs from 'node:fs';
import path from 'node:path';
import minimist from 'minimist';

const SKILL_SLUG = "telegram-kit";
const SKILL_TITLE = "Telegram Kit";
const STACK_LABEL = "TypeScript / Telegram Webhook Verification, Mini App WebAppData HMAC & Update Dedup";
const SCRIPT_NAME = "check-telegram-kit.mjs";
const REPO_BASELINE_SUITE = "edgespearcupola/twilio-email-comms-hub#telegram-kit@7ec17d2acf0b";
const REFERENCE_TARGET_FILE = "src/bot/telegramWebhookBot.ts";
const MAX_READ_BYTES = 256 * 1024;
const SKIP_DIRS = new Set(['node_modules', '.git', 'target', '.venv', 'venv', 'dist', 'build', '.next']);

const CONFIG_CANDIDATES = ["package.json", "tsconfig.json", ".env.example"];
const EXPECTED_PACKAGES = ["typescript"];
const SEARCH_DIRS = ["src/bot", "src", "bot"];
const TARGET_EXTENSIONS = [".ts", ".js", ".mjs"];

const CONFIG_MARKER_RE = /"typescript"\s*:|"type"\s*:\s*"module"|TELEGRAM_/m;
const WEBHOOK_SECRET_TIMING_SAFE_AUTH_RE = /\bbufA\.length\s*===\s*bufB\.length\s*&&\s*crypto\.timingSafeEqual\b[\s\S]*?x-telegram-bot-api-secret-token/;
const MINI_APP_WEB_APP_DATA_HMAC_FRESHNESS_RE = /\bMAX_INIT_DATA_AGE_SECONDS\s*=\s*300\b[\s\S]*?crypto\.createHmac\s*\(\s*\"sha256\"\s*,\s*\"WebAppData\"\s*\)\.update\s*\(\s*botToken\s*\)/;
const IDEMPOTENT_UPDATE_ID_DEDUPLICATION_RE = /\bdedup\.claimUpdateId\s*\(\s*update\.update_id\s*\)[\s\S]*?\"duplicate\"/;
const NO_HARDCODED_BOT_TOKEN_HYGIENE_ANTI_RE = /\b[0-9]{8,10}:AA[A-Za-z0-9_-]{33}\b/;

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
  const telegramBotConfigAndEnvReady =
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

  const webhookSecretTimingSafeAuthFiles = [];
  const miniAppWebAppDataHmacFreshnessFiles = [];
  const idempotentUpdateIdDeduplicationFiles = [];
  const antiPatternViolations = [];

  for (const file of targetFiles) {
    const res = readFileBounded(realCwd, file.full);
    if (!res.exists || res.error) continue;
    if (WEBHOOK_SECRET_TIMING_SAFE_AUTH_RE.test(res.text)) {
      webhookSecretTimingSafeAuthFiles.push(file.rel);
    }
    if (MINI_APP_WEB_APP_DATA_HMAC_FRESHNESS_RE.test(res.text)) {
      miniAppWebAppDataHmacFreshnessFiles.push(file.rel);
    }
    if (IDEMPOTENT_UPDATE_ID_DEDUPLICATION_RE.test(res.text)) {
      idempotentUpdateIdDeduplicationFiles.push(file.rel);
    }
    if (NO_HARDCODED_BOT_TOKEN_HYGIENE_ANTI_RE.test(res.text)) {
      antiPatternViolations.push(file.rel);
    }
  }

  const webhookSecretTimingSafeAuth = webhookSecretTimingSafeAuthFiles.length > 0;
  const miniAppWebAppDataHmacFreshness = miniAppWebAppDataHmacFreshnessFiles.length > 0;
  const idempotentUpdateIdDeduplication = idempotentUpdateIdDeduplicationFiles.length > 0;
  const noHardcodedBotTokenHygiene = antiPatternViolations.length === 0;

  const recommendations = [];
  if (!telegramBotConfigAndEnvReady) {
    recommendations.push("Configure package.json and strict tsconfig.json for the Telegram Webhook & Mini App bot.");
  }
  if (!targetFilesFound) {
    recommendations.push("Add Telegram Kit implementation files (*.ts, *.js, *.mjs) under src/bot/, src/, bot/ (e.g. src/bot/telegramWebhookBot.ts).");
  } else {
    if (!webhookSecretTimingSafeAuth) {
      recommendations.push("Webhook entrypoint validates X-Telegram-Bot-Api-Secret-Token with length-checked crypto.timingSafeEqual.");
    }
    if (!miniAppWebAppDataHmacFreshness) {
      recommendations.push("Mini App auth verifies sorted initData pairs via HMAC_SHA256('WebAppData', botToken) and rejects auth_date older than 300s.");
    }
    if (!idempotentUpdateIdDeduplication) {
      recommendations.push("Mutating handlers claim unique update_id keys before executing side effects and scrub botToken from error logs.");
    }
  }
  if (!noHardcodedBotTokenHygiene) {
    recommendations.push(`${"Load Telegram bot tokens and webhook secrets strictly from environment variables rather than hardcoding tokens in source files."} (violations in: ${antiPatternViolations.join(', ')})`);
  }

  const strictFail =
    !telegramBotConfigAndEnvReady ||
    !targetFilesFound ||
    !webhookSecretTimingSafeAuth ||
    !miniAppWebAppDataHmacFreshness ||
    !idempotentUpdateIdDeduplication ||
    !noHardcodedBotTokenHygiene;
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
        telegramBotConfigAndEnvReady,
        targetFilesFound,
        webhookSecretTimingSafeAuth,
        miniAppWebAppDataHmacFreshness,
        idempotentUpdateIdDeduplication,
        noHardcodedBotTokenHygiene,
        strictPassed,
      },
      invariantRules: [
        { gate: "webhookSecretTimingSafeAuth", label: "Length-checked crypto.timingSafeEqual validation of X-Telegram-Bot-Api-Secret-Token header", matchedFiles: webhookSecretTimingSafeAuthFiles },
        { gate: "miniAppWebAppDataHmacFreshness", label: "verifyMiniAppInitData checking MAX_INIT_DATA_AGE_SECONDS (300s), sorted key=value pairs, and HMAC-SHA256('WebAppData', botToken)", matchedFiles: miniAppWebAppDataHmacFreshnessFiles },
        { gate: "idempotentUpdateIdDeduplication", label: "dispatchTelegramUpdate claiming update.update_id via dedup.claimUpdateId before executing onCommand", matchedFiles: idempotentUpdateIdDeduplicationFiles },
      ],
      antiPatternGuard: {
        gate: "noHardcodedBotTokenHygiene",
        label: "Zero hardcoded Telegram Bot API token literals in source code",
        violations: antiPatternViolations,
      },
      recommendations,
    };
    process.stdout.write(`${JSON.stringify(schemaReport, null, 2)}\n`);
    return;
  }

  const report = {
    skill: SKILL_SLUG,
    telegramBotConfigAndEnvReady,
    targetFilesFound,
    webhookSecretTimingSafeAuth,
    miniAppWebAppDataHmacFreshness,
    idempotentUpdateIdDeduplication,
    noHardcodedBotTokenHygiene,
    strictPassed,
    configsFound,
    targetFileCount: targetFiles.length,
    recommendations,
  };

  if (opts.json) {
    process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  } else {
    emitHuman(
      `[${SKILL_SLUG}] telegramBotConfigAndEnvReady=${telegramBotConfigAndEnvReady} targetFilesFound=${targetFilesFound} webhookSecretTimingSafeAuth=${webhookSecretTimingSafeAuth} miniAppWebAppDataHmacFreshness=${miniAppWebAppDataHmacFreshness} idempotentUpdateIdDeduplication=${idempotentUpdateIdDeduplication} noHardcodedBotTokenHygiene=${noHardcodedBotTokenHygiene} strictPassed=${strictPassed}`,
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
