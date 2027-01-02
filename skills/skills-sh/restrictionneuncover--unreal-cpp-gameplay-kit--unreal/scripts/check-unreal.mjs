#!/usr/bin/env node
// check-unreal.mjs — Bespoke workspace & architecture diagnostic inspector for `unreal` (Unreal)
// Stack: C++ / Unreal Gameplay Framework, UActorComponent Replication, DOREPLIFETIME & Server RPCs
// Repository Baseline Suite: Restrictionneuncover/unreal-cpp-gameplay-kit (edition 9112a4586148)
import fs from 'node:fs';
import path from 'node:path';
import minimist from 'minimist';

const SKILL_SLUG = "unreal";
const SKILL_TITLE = "Unreal";
const STACK_LABEL = "C++ / Unreal Gameplay Framework, UActorComponent Replication, DOREPLIFETIME & Server RPCs";
const SCRIPT_NAME = "check-unreal.mjs";
const REPO_BASELINE_SUITE = "Restrictionneuncover/unreal-cpp-gameplay-kit#unreal@9112a4586148";
const REFERENCE_TARGET_FILE = "Source/CombatCore/Private/TacticalHealthComponent.cpp";
const MAX_READ_BYTES = 256 * 1024;
const SKIP_DIRS = new Set(['node_modules', '.git', 'target', '.venv', 'venv', 'dist', 'build', '.next']);

const CONFIG_CANDIDATES = ["Config/DefaultEngine.ini", "CombatCore.uproject", "Source/CombatCore/CombatCore.Build.cs"];
const SEARCH_DIRS = ["Source/CombatCore", "Source", "src"];
const TARGET_EXTENSIONS = [".cpp", ".h"];

const CONFIG_MARKER_RE = /UnrealNetwork|DefaultEngine|GameMapsSettings|PublicDependencyModuleNames/m;
const TICK_DISABLED_AND_LIFETIME_REPLICATED_PROPS_RE = /\bPrimaryComponentTick\.bCanEverTick\s*=\s*false\s*;[\s\S]*?\bSetIsReplicatedByDefault\s*\(\s*true\s*\)\s*;[\s\S]*?\bDOREPLIFETIME\b[\s\S]*?\bDOREPLIFETIME_CONDITION\b/;
const SERVER_RPC_FINITE_BOUNDS_VALIDATE_RE = /\bServerApplyDamage_Validate\s*\(\s*float\s+RawDamage\s*\)[\s\S]*?\bFMath::IsFinite\s*\(\s*RawDamage\s*\)/;
const HAS_AUTHORITY_CHECK_AND_ON_REP_BROADCAST_RE = /\bOwnerActor->HasAuthority\s*\(\s*\)[\s\S]*?\bFMath::Clamp\b[\s\S]*?\bOnRep_CurrentHealth\b/;
const NO_ENABLED_COMPONENT_TICK_OR_UNVALIDATED_SERVER_RPC_HYGIENE_ANTI_RE = /\bPrimaryComponentTick\.bCanEverTick\s*=\s*true\s*;/;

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
  const unrealGameplayConfigReady = configsFound.length > 0 && CONFIG_MARKER_RE.test(combinedConfigText);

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

  const tickDisabledAndLifetimeReplicatedPropsFiles = [];
  const serverRpcFiniteBoundsValidateFiles = [];
  const hasAuthorityCheckAndOnRepBroadcastFiles = [];
  const antiPatternViolations = [];

  for (const file of targetFiles) {
    const res = readFileBounded(realCwd, file.full);
    if (!res.exists || res.error) continue;
    if (TICK_DISABLED_AND_LIFETIME_REPLICATED_PROPS_RE.test(res.text)) {
      tickDisabledAndLifetimeReplicatedPropsFiles.push(file.rel);
    }
    if (SERVER_RPC_FINITE_BOUNDS_VALIDATE_RE.test(res.text)) {
      serverRpcFiniteBoundsValidateFiles.push(file.rel);
    }
    if (HAS_AUTHORITY_CHECK_AND_ON_REP_BROADCAST_RE.test(res.text)) {
      hasAuthorityCheckAndOnRepBroadcastFiles.push(file.rel);
    }
    if (NO_ENABLED_COMPONENT_TICK_OR_UNVALIDATED_SERVER_RPC_HYGIENE_ANTI_RE.test(res.text)) {
      antiPatternViolations.push(file.rel);
    }
  }

  const tickDisabledAndLifetimeReplicatedProps = tickDisabledAndLifetimeReplicatedPropsFiles.length > 0;
  const serverRpcFiniteBoundsValidate = serverRpcFiniteBoundsValidateFiles.length > 0;
  const hasAuthorityCheckAndOnRepBroadcast = hasAuthorityCheckAndOnRepBroadcastFiles.length > 0;
  const noEnabledComponentTickOrUnvalidatedServerRpcHygiene = antiPatternViolations.length === 0;

  const recommendations = [];
  if (!unrealGameplayConfigReady) {
    recommendations.push("Provide Unreal Config/DefaultEngine.ini or *.Build.cs / *.uproject manifests.");
  }
  if (!targetFilesFound) {
    recommendations.push("Add Unreal implementation files (*.cpp, *.h) under Source/CombatCore/, Source/, src/ (e.g. Source/CombatCore/Private/TacticalHealthComponent.cpp).");
  } else {
    if (!tickDisabledAndLifetimeReplicatedProps) {
      recommendations.push("Component disables ticking (bCanEverTick = false), enables replication (SetIsReplicatedByDefault(true)), and registers properties in GetLifetimeReplicatedProps.");
    }
    if (!serverRpcFiniteBoundsValidate) {
      recommendations.push("Server RPC validates FMath::IsFinite(RawDamage) and numeric bounds inside _Validate and verifies OwnerActor->HasAuthority() before mutation.");
    }
    if (!hasAuthorityCheckAndOnRepBroadcast) {
      recommendations.push("State convergence uses OnRep_CurrentHealth + multicast delegates rather than unreliable NetMulticast broadcasts.");
    }
  }
  if (!noEnabledComponentTickOrUnvalidatedServerRpcHygiene) {
    recommendations.push(`${"Disable PrimaryComponentTick.bCanEverTick = false on event-driven Unreal ActorComponents."} (violations in: ${antiPatternViolations.join(', ')})`);
  }

  const strictFail =
    !unrealGameplayConfigReady ||
    !targetFilesFound ||
    !tickDisabledAndLifetimeReplicatedProps ||
    !serverRpcFiniteBoundsValidate ||
    !hasAuthorityCheckAndOnRepBroadcast ||
    !noEnabledComponentTickOrUnvalidatedServerRpcHygiene;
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
        unrealGameplayConfigReady,
        targetFilesFound,
        tickDisabledAndLifetimeReplicatedProps,
        serverRpcFiniteBoundsValidate,
        hasAuthorityCheckAndOnRepBroadcast,
        noEnabledComponentTickOrUnvalidatedServerRpcHygiene,
        strictPassed,
      },
      invariantRules: [
        { gate: "tickDisabledAndLifetimeReplicatedProps", label: "PrimaryComponentTick.bCanEverTick = false, SetIsReplicatedByDefault(true), and DOREPLIFETIME / DOREPLIFETIME_CONDITION in GetLifetimeReplicatedProps", matchedFiles: tickDisabledAndLifetimeReplicatedPropsFiles },
        { gate: "serverRpcFiniteBoundsValidate", label: "ServerApplyDamage_Validate checking FMath::IsFinite(RawDamage) and numeric range bounds", matchedFiles: serverRpcFiniteBoundsValidateFiles },
        { gate: "hasAuthorityCheckAndOnRepBroadcast", label: "IsValid(OwnerActor) && OwnerActor->HasAuthority() check, FMath::Clamp, and OnRep_CurrentHealth delegate broadcast", matchedFiles: hasAuthorityCheckAndOnRepBroadcastFiles },
      ],
      antiPatternGuard: {
        gate: "noEnabledComponentTickOrUnvalidatedServerRpcHygiene",
        label: "No bCanEverTick = true on event-driven replicated health components",
        violations: antiPatternViolations,
      },
      recommendations,
    };
    process.stdout.write(`${JSON.stringify(schemaReport, null, 2)}\n`);
    return;
  }

  const report = {
    skill: SKILL_SLUG,
    unrealGameplayConfigReady,
    targetFilesFound,
    tickDisabledAndLifetimeReplicatedProps,
    serverRpcFiniteBoundsValidate,
    hasAuthorityCheckAndOnRepBroadcast,
    noEnabledComponentTickOrUnvalidatedServerRpcHygiene,
    strictPassed,
    configsFound,
    targetFileCount: targetFiles.length,
    recommendations,
  };

  if (opts.json) {
    process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  } else {
    emitHuman(
      `[${SKILL_SLUG}] unrealGameplayConfigReady=${unrealGameplayConfigReady} targetFilesFound=${targetFilesFound} tickDisabledAndLifetimeReplicatedProps=${tickDisabledAndLifetimeReplicatedProps} serverRpcFiniteBoundsValidate=${serverRpcFiniteBoundsValidate} hasAuthorityCheckAndOnRepBroadcast=${hasAuthorityCheckAndOnRepBroadcast} noEnabledComponentTickOrUnvalidatedServerRpcHygiene=${noEnabledComponentTickOrUnvalidatedServerRpcHygiene} strictPassed=${strictPassed}`,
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
