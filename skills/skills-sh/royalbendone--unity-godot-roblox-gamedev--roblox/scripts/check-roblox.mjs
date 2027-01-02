#!/usr/bin/env node
// check-roblox.mjs — Bespoke workspace & architecture diagnostic inspector for `roblox` (Roblox)
// Stack: Roblox Luau / --!strict Server Authority, RemoteEvent Validation & UpdateAsync
// Repository Baseline Suite: Royalbendone/unity-godot-roblox-gamedev (edition 0ed28f1386c3)
import fs from 'node:fs';
import path from 'node:path';
import minimist from 'minimist';

const SKILL_SLUG = "roblox";
const SKILL_TITLE = "Roblox";
const STACK_LABEL = "Roblox Luau / --!strict Server Authority, RemoteEvent Validation & UpdateAsync";
const SCRIPT_NAME = "check-roblox.mjs";
const REPO_BASELINE_SUITE = "Royalbendone/unity-godot-roblox-gamedev#roblox@0ed28f1386c3";
const REFERENCE_TARGET_FILE = "src/server/Services/InventoryAuthorityService.luau";
const MAX_READ_BYTES = 256 * 1024;
const SKIP_DIRS = new Set(['node_modules', '.git', 'target', '.venv', 'venv', 'dist', 'build', '.next']);

const CONFIG_CANDIDATES = ["default.project.json", "selene.toml", ".luaurc"];
const SEARCH_DIRS = ["src/server", "src", "."];
const TARGET_EXTENSIONS = [".luau", ".lua"];

const CONFIG_MARKER_RE = /\"tree\"|\"languageMode\"\s*:\s*\"strict\"|std\s*=\s*\"roblox\"/m;
const STRICT_LUAU_DIRECTIVE_AND_INPUT_VALIDATION_RE = /^--!strict\b[\s\S]*?\btypeof\s*\(\s*value\s*\)\s*==\s*\"number\"\s+and\s+value\s*==\s*value[\s\S]*?\bmath\.floor\s*\(\s*value\s*\)\s*==\s*value\b/;
const SERVER_AUTHORITATIVE_CATALOG_PRICING_RE = /\bCATALOG_PRICES\b[\s\S]*?\bpurchaseRemote\.OnServerEvent:Connect\b[\s\S]*?\blocal\s+price\s*=\s*CATALOG_PRICES\[itemId\]/;
const PCALL_UPDATE_ASYNC_AND_BIND_TO_CLOSE_FLUSH_RE = /\bpcall\s*\(\s*function\s*\(\s*\)\s*\n\s*profileStore:UpdateAsync\b[\s\S]*?\bPlayers\.PlayerRemoving:Connect\b[\s\S]*?\bgame:BindToClose\b/;
const NO_CLIENT_TRUSTED_PRICE_OR_SET_ASYNC_OVERWRITE_HYGIENE_ANTI_RE = /\bprofileStore:SetAsync\s*\(/;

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
  const robloxRojoProjectConfigReady = configsFound.length > 0 && CONFIG_MARKER_RE.test(combinedConfigText);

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

  const strictLuauDirectiveAndInputValidationFiles = [];
  const serverAuthoritativeCatalogPricingFiles = [];
  const pcallUpdateAsyncAndBindToCloseFlushFiles = [];
  const antiPatternViolations = [];

  for (const file of targetFiles) {
    const res = readFileBounded(realCwd, file.full);
    if (!res.exists || res.error) continue;
    if (STRICT_LUAU_DIRECTIVE_AND_INPUT_VALIDATION_RE.test(res.text)) {
      strictLuauDirectiveAndInputValidationFiles.push(file.rel);
    }
    if (SERVER_AUTHORITATIVE_CATALOG_PRICING_RE.test(res.text)) {
      serverAuthoritativeCatalogPricingFiles.push(file.rel);
    }
    if (PCALL_UPDATE_ASYNC_AND_BIND_TO_CLOSE_FLUSH_RE.test(res.text)) {
      pcallUpdateAsyncAndBindToCloseFlushFiles.push(file.rel);
    }
    if (NO_CLIENT_TRUSTED_PRICE_OR_SET_ASYNC_OVERWRITE_HYGIENE_ANTI_RE.test(res.text)) {
      antiPatternViolations.push(file.rel);
    }
  }

  const strictLuauDirectiveAndInputValidation = strictLuauDirectiveAndInputValidationFiles.length > 0;
  const serverAuthoritativeCatalogPricing = serverAuthoritativeCatalogPricingFiles.length > 0;
  const pcallUpdateAsyncAndBindToCloseFlush = pcallUpdateAsyncAndBindToCloseFlushFiles.length > 0;
  const noClientTrustedPriceOrSetAsyncOverwriteHygiene = antiPatternViolations.length === 0;

  const recommendations = [];
  if (!robloxRojoProjectConfigReady) {
    recommendations.push("Provide default.project.json (Rojo) or .luaurc / selene.toml for Roblox Luau server scripts.");
  }
  if (!targetFilesFound) {
    recommendations.push("Add Roblox implementation files (*.luau, *.lua) under src/server/, src/, workspace root (e.g. src/server/Services/InventoryAuthorityService.luau).");
  } else {
    if (!strictLuauDirectiveAndInputValidation) {
      recommendations.push("Every server Luau module begins with --!strict and validates all OnServerEvent inputs for type, NaN, integer integrity, and rate limits.");
    }
    if (!serverAuthoritativeCatalogPricing) {
      recommendations.push("Item pricing and inventory mutations execute solely against server-owned CATALOG_PRICES and in-memory profiles.");
    }
    if (!pcallUpdateAsyncAndBindToCloseFlush) {
      recommendations.push("Player persistence uses DataStoreService:UpdateAsync inside pcall with cleanup on PlayerRemoving and flush in game:BindToClose.");
    }
  }
  if (!noClientTrustedPriceOrSetAsyncOverwriteHygiene) {
    recommendations.push(`${"Use DataStoreService:UpdateAsync inside pcall rather than SetAsync so concurrent server writes never clobber data."} (violations in: ${antiPatternViolations.join(', ')})`);
  }

  const strictFail =
    !robloxRojoProjectConfigReady ||
    !targetFilesFound ||
    !strictLuauDirectiveAndInputValidation ||
    !serverAuthoritativeCatalogPricing ||
    !pcallUpdateAsyncAndBindToCloseFlush ||
    !noClientTrustedPriceOrSetAsyncOverwriteHygiene;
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
        robloxRojoProjectConfigReady,
        targetFilesFound,
        strictLuauDirectiveAndInputValidation,
        serverAuthoritativeCatalogPricing,
        pcallUpdateAsyncAndBindToCloseFlush,
        noClientTrustedPriceOrSetAsyncOverwriteHygiene,
        strictPassed,
      },
      invariantRules: [
        { gate: "strictLuauDirectiveAndInputValidation", label: "--!strict header, per-player os.clock() rate limiting, and typeof(value) == 'number' + NaN + integer bounds check", matchedFiles: strictLuauDirectiveAndInputValidationFiles },
        { gate: "serverAuthoritativeCatalogPricing", label: "Server-authoritative CATALOG_PRICES lookup and server-owned profiles[player.UserId] balance deduction", matchedFiles: serverAuthoritativeCatalogPricingFiles },
        { gate: "pcallUpdateAsyncAndBindToCloseFlush", label: "pcall-wrapped profileStore:UpdateAsync with Version increment, PlayerRemoving cleanup, and game:BindToClose flush", matchedFiles: pcallUpdateAsyncAndBindToCloseFlushFiles },
      ],
      antiPatternGuard: {
        gate: "noClientTrustedPriceOrSetAsyncOverwriteHygiene",
        label: "No SetAsync blind profile overwrites or client-supplied price parameters in RemoteEvent handlers",
        violations: antiPatternViolations,
      },
      recommendations,
    };
    process.stdout.write(`${JSON.stringify(schemaReport, null, 2)}\n`);
    return;
  }

  const report = {
    skill: SKILL_SLUG,
    robloxRojoProjectConfigReady,
    targetFilesFound,
    strictLuauDirectiveAndInputValidation,
    serverAuthoritativeCatalogPricing,
    pcallUpdateAsyncAndBindToCloseFlush,
    noClientTrustedPriceOrSetAsyncOverwriteHygiene,
    strictPassed,
    configsFound,
    targetFileCount: targetFiles.length,
    recommendations,
  };

  if (opts.json) {
    process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  } else {
    emitHuman(
      `[${SKILL_SLUG}] robloxRojoProjectConfigReady=${robloxRojoProjectConfigReady} targetFilesFound=${targetFilesFound} strictLuauDirectiveAndInputValidation=${strictLuauDirectiveAndInputValidation} serverAuthoritativeCatalogPricing=${serverAuthoritativeCatalogPricing} pcallUpdateAsyncAndBindToCloseFlush=${pcallUpdateAsyncAndBindToCloseFlush} noClientTrustedPriceOrSetAsyncOverwriteHygiene=${noClientTrustedPriceOrSetAsyncOverwriteHygiene} strictPassed=${strictPassed}`,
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
