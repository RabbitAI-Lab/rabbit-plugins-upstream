#!/usr/bin/env node
// check-redis.mjs — Bespoke workspace & architecture diagnostic inspector for `redis` (Redis)
// Stack: Lua 5.1 (Redis EVALSHA) / Atomic Token-Bucket Limiter, Hash-Tag Slot Safety & TTL Hygiene
// Repository Baseline Suite: ratiowarblerempty/celery-cron-job-scheduler (edition 14a897a66904)
import fs from 'node:fs';
import path from 'node:path';
import minimist from 'minimist';

const SKILL_SLUG = "redis";
const SKILL_TITLE = "Redis";
const STACK_LABEL = "Lua 5.1 (Redis EVALSHA) / Atomic Token-Bucket Limiter, Hash-Tag Slot Safety & TTL Hygiene";
const SCRIPT_NAME = "check-redis.mjs";
const REPO_BASELINE_SUITE = "ratiowarblerempty/celery-cron-job-scheduler#redis@14a897a66904";
const REFERENCE_TARGET_FILE = "src/redis/scripts/token_bucket_limiter.lua";
const MAX_READ_BYTES = 256 * 1024;
const SKIP_DIRS = new Set(['node_modules', '.git', 'target', '.venv', 'venv', 'dist', 'build', '.next']);

const CONFIG_CANDIDATES = ["src/redis/scripts/token_bucket_limiter.lua", "redis.conf", "package.json", "pyproject.toml"];
const SEARCH_DIRS = ["src/redis/scripts", "src/redis", "src", "scripts"];
const TARGET_EXTENSIONS = [".lua"];

const CONFIG_MARKER_RE = /KEYS\[1\]|maxmemory-policy|redis/m;
const KEYS_AND_VALIDATED_NUMERIC_ARGV_RE = /\blocal\s+key\s*=\s*KEYS\[1\][\s\S]*?\btonumber\s*\(\s*ARGV\[1\]\s*\)[\s\S]*?\bredis\.error_reply\b/;
const REDIS_SERVER_TIME_AND_TOKEN_BUCKET_REFILL_RE = /redis\.call\s*\(\s*\"TIME\"\s*\)[\s\S]*?redis\.call\s*\(\s*\"HMGET\"\s*,\s*key\s*,\s*\"tokens\"\s*,\s*\"ts_ms\"\s*\)/;
const ATOMIC_HSET_AND_BOUNDED_PEXPIRE_TTL_RE = /redis\.call\s*\(\s*\"HSET\"\s*,\s*key\b[\s\S]*?redis\.call\s*\(\s*\"PEXPIRE\"\s*,\s*key\s*,\s*ttl_ms\s*\)/;
const NO_BLOCKING_REDIS_KEYS_STAR_IN_LUA_HYGIENE_ANTI_RE = /redis\.call\s*\(\s*['\"]KEYS['\"]\s*,\s*['\"]\*['\"]\s*\)/;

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
  const redisLuaWorkspaceReady = configsFound.length > 0 && CONFIG_MARKER_RE.test(combinedConfigText);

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

  const keysAndValidatedNumericArgvFiles = [];
  const redisServerTimeAndTokenBucketRefillFiles = [];
  const atomicHsetAndBoundedPexpireTtlFiles = [];
  const antiPatternViolations = [];

  for (const file of targetFiles) {
    const res = readFileBounded(realCwd, file.full);
    if (!res.exists || res.error) continue;
    if (KEYS_AND_VALIDATED_NUMERIC_ARGV_RE.test(res.text)) {
      keysAndValidatedNumericArgvFiles.push(file.rel);
    }
    if (REDIS_SERVER_TIME_AND_TOKEN_BUCKET_REFILL_RE.test(res.text)) {
      redisServerTimeAndTokenBucketRefillFiles.push(file.rel);
    }
    if (ATOMIC_HSET_AND_BOUNDED_PEXPIRE_TTL_RE.test(res.text)) {
      atomicHsetAndBoundedPexpireTtlFiles.push(file.rel);
    }
    if (NO_BLOCKING_REDIS_KEYS_STAR_IN_LUA_HYGIENE_ANTI_RE.test(res.text)) {
      antiPatternViolations.push(file.rel);
    }
  }

  const keysAndValidatedNumericArgv = keysAndValidatedNumericArgvFiles.length > 0;
  const redisServerTimeAndTokenBucketRefill = redisServerTimeAndTokenBucketRefillFiles.length > 0;
  const atomicHsetAndBoundedPexpireTtl = atomicHsetAndBoundedPexpireTtlFiles.length > 0;
  const noBlockingRedisKeysStarInLuaHygiene = antiPatternViolations.length === 0;

  const recommendations = [];
  if (!redisLuaWorkspaceReady) {
    recommendations.push("Provide Redis Lua scripts under src/redis/scripts/*.lua and a workspace manifest.");
  }
  if (!targetFilesFound) {
    recommendations.push("Add Redis implementation files (*.lua) under src/redis/scripts/, src/redis/, src/ (e.g. src/redis/scripts/token_bucket_limiter.lua).");
  } else {
    if (!keysAndValidatedNumericArgv) {
      recommendations.push("Every Lua script receives all accessed keys via KEYS[] and uses {hash_tag} formatting for multi-key Cluster slot affinity.");
    }
    if (!redisServerTimeAndTokenBucketRefill) {
      recommendations.push("Every created cache, session, and rate-limiter key sets an explicit bounded PEXPIRE/EXPIRE TTL atomically.");
    }
    if (!atomicHsetAndBoundedPexpireTtl) {
      recommendations.push("Production code contains zero KEYS * or unbounded SMEMBERS/HGETALL/LRANGE 0 -1 calls.");
    }
  }
  if (!noBlockingRedisKeysStarInLuaHygiene) {
    recommendations.push(`${"Never call KEYS '*' inside Redis Lua scripts; pass explicit hash-tagged keys via KEYS[]."} (violations in: ${antiPatternViolations.join(', ')})`);
  }

  const strictFail =
    !redisLuaWorkspaceReady ||
    !targetFilesFound ||
    !keysAndValidatedNumericArgv ||
    !redisServerTimeAndTokenBucketRefill ||
    !atomicHsetAndBoundedPexpireTtl ||
    !noBlockingRedisKeysStarInLuaHygiene;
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
        redisLuaWorkspaceReady,
        targetFilesFound,
        keysAndValidatedNumericArgv,
        redisServerTimeAndTokenBucketRefill,
        atomicHsetAndBoundedPexpireTtl,
        noBlockingRedisKeysStarInLuaHygiene,
        strictPassed,
      },
      invariantRules: [
        { gate: "keysAndValidatedNumericArgv", label: "Dynamic key access via KEYS[1] with numeric validation of ARGV[1..3] returning redis.error_reply on invalid bounds", matchedFiles: keysAndValidatedNumericArgvFiles },
        { gate: "redisServerTimeAndTokenBucketRefill", label: "Deterministic redis.call('TIME') monotonic refill math and HMGET/HSET bucket state", matchedFiles: redisServerTimeAndTokenBucketRefillFiles },
        { gate: "atomicHsetAndBoundedPexpireTtl", label: "Atomic redis.call('HSET', ...) paired with bounded redis.call('PEXPIRE', key, ttl_ms)", matchedFiles: atomicHsetAndBoundedPexpireTtlFiles },
      ],
      antiPatternGuard: {
        gate: "noBlockingRedisKeysStarInLuaHygiene",
        label: "Zero O(N) blocking redis.call('KEYS', '*') calls inside Redis Lua scripts",
        violations: antiPatternViolations,
      },
      recommendations,
    };
    process.stdout.write(`${JSON.stringify(schemaReport, null, 2)}\n`);
    return;
  }

  const report = {
    skill: SKILL_SLUG,
    redisLuaWorkspaceReady,
    targetFilesFound,
    keysAndValidatedNumericArgv,
    redisServerTimeAndTokenBucketRefill,
    atomicHsetAndBoundedPexpireTtl,
    noBlockingRedisKeysStarInLuaHygiene,
    strictPassed,
    configsFound,
    targetFileCount: targetFiles.length,
    recommendations,
  };

  if (opts.json) {
    process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  } else {
    emitHuman(
      `[${SKILL_SLUG}] redisLuaWorkspaceReady=${redisLuaWorkspaceReady} targetFilesFound=${targetFilesFound} keysAndValidatedNumericArgv=${keysAndValidatedNumericArgv} redisServerTimeAndTokenBucketRefill=${redisServerTimeAndTokenBucketRefill} atomicHsetAndBoundedPexpireTtl=${atomicHsetAndBoundedPexpireTtl} noBlockingRedisKeysStarInLuaHygiene=${noBlockingRedisKeysStarInLuaHygiene} strictPassed=${strictPassed}`,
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
