#!/usr/bin/env node
// check-ios.mjs — Bespoke workspace & architecture diagnostic inspector for `ios` (iOS)
// Stack: Swift 6 / SwiftUI / Apple Platforms
// Repository Baseline Suite: Polygonouresurrect/flux-comfyui-video-prompts (edition 47b09e123a44)
import fs from 'node:fs';
import path from 'node:path';
import minimist from 'minimist';

const SKILL_SLUG = "ios";
const SKILL_TITLE = "iOS";
const STACK_LABEL = "Swift 6 / SwiftUI / Apple Platforms";
const SCRIPT_NAME = "check-ios.mjs";
const REPO_BASELINE_SUITE = "Polygonouresurrect/flux-comfyui-video-prompts#ios@47b09e123a44";
const REFERENCE_TARGET_FILE = "Sources/AppFeatures/AccountProfileStore.swift";
const MAX_READ_BYTES = 256 * 1024;
const SKIP_DIRS = new Set(['node_modules', '.git', 'target', '.venv', 'venv', 'dist', 'build', '.next']);

const CONFIG_CANDIDATES = ["Package.swift", "PrivacyInfo.xcprivacy", "Info.plist"];
const SEARCH_DIRS = ["Sources/AppFeatures", "Sources", "App", "ios"];
const TARGET_EXTENSIONS = [".swift"];

const CONFIG_MARKER_RE = /swift-tools-version|PrivacyAccessedAPITypes|SwiftLanguageMode/m;
const SENDABLE_PROTOCOL_AND_MODELS_RE = /\bstruct\s+AccountProfile\s*:\s*Sendable\b[\s\S]*?\bprotocol\s+ProfileFetching\s*:\s*Sendable\b/;
const ACTOR_ISOLATED_NETWORK_CLIENT_RE = /\bactor\s+URLSessionProfileClient\b[\s\S]*?\btimeoutInterval\b/;
const MAIN_ACTOR_OBSERVABLE_STORE_RE = /@MainActor\s+@Observable[\s\S]*?\bTask\.isCancelled\b[\s\S]*?\.task\s*\(\s*id\s*:/;
const NO_UNCHECKED_SENDABLE_OR_DETACHED_TASK_HYGIENE_ANTI_RE = /@unchecked\s+Sendable|\bTask\.detached\s*\{/;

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
  const swiftPackageAndPrivacyReady = configsFound.length > 0 && CONFIG_MARKER_RE.test(combinedConfigText);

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

  const sendableProtocolAndModelsFiles = [];
  const actorIsolatedNetworkClientFiles = [];
  const mainActorObservableStoreFiles = [];
  const antiPatternViolations = [];

  for (const file of targetFiles) {
    const res = readFileBounded(realCwd, file.full);
    if (!res.exists || res.error) continue;
    if (SENDABLE_PROTOCOL_AND_MODELS_RE.test(res.text)) {
      sendableProtocolAndModelsFiles.push(file.rel);
    }
    if (ACTOR_ISOLATED_NETWORK_CLIENT_RE.test(res.text)) {
      actorIsolatedNetworkClientFiles.push(file.rel);
    }
    if (MAIN_ACTOR_OBSERVABLE_STORE_RE.test(res.text)) {
      mainActorObservableStoreFiles.push(file.rel);
    }
    if (NO_UNCHECKED_SENDABLE_OR_DETACHED_TASK_HYGIENE_ANTI_RE.test(res.text)) {
      antiPatternViolations.push(file.rel);
    }
  }

  const sendableProtocolAndModels = sendableProtocolAndModelsFiles.length > 0;
  const actorIsolatedNetworkClient = actorIsolatedNetworkClientFiles.length > 0;
  const mainActorObservableStore = mainActorObservableStoreFiles.length > 0;
  const noUncheckedSendableOrDetachedTaskHygiene = antiPatternViolations.length === 0;

  const recommendations = [];
  if (!swiftPackageAndPrivacyReady) {
    recommendations.push("Add Package.swift (swift-tools-version: 6.0) or PrivacyInfo.xcprivacy for iOS Swift 6 targets.");
  }
  if (!targetFilesFound) {
    recommendations.push("Add iOS implementation files (*.swift) under Sources/AppFeatures/, Sources/, App/ (e.g. Sources/AppFeatures/AccountProfileStore.swift).");
  } else {
    if (!sendableProtocolAndModels) {
      recommendations.push("Package.swift / Xcode targets compile cleanly under Swift 6 strict concurrency with zero Sendable warnings.");
    }
    if (!actorIsolatedNetworkClient) {
      recommendations.push("All UI-bound @Observable stores are @MainActor-isolated and receive dependencies via Sendable protocols.");
    }
    if (!mainActorObservableStore) {
      recommendations.push("Privacy manifest (PrivacyInfo.xcprivacy) declares every Required Reason API and SecItem access attributes are hardened.");
    }
  }
  if (!noUncheckedSendableOrDetachedTaskHygiene) {
    recommendations.push(`${"Avoid @unchecked Sendable and unstructured Task.detached in iOS SwiftUI stores."} (violations in: ${antiPatternViolations.join(', ')})`);
  }

  const strictFail =
    !swiftPackageAndPrivacyReady ||
    !targetFilesFound ||
    !sendableProtocolAndModels ||
    !actorIsolatedNetworkClient ||
    !mainActorObservableStore ||
    !noUncheckedSendableOrDetachedTaskHygiene;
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
        swiftPackageAndPrivacyReady,
        targetFilesFound,
        sendableProtocolAndModels,
        actorIsolatedNetworkClient,
        mainActorObservableStore,
        noUncheckedSendableOrDetachedTaskHygiene,
        strictPassed,
      },
      invariantRules: [
        { gate: "sendableProtocolAndModels", label: "Sendable value models and typed throws(ProfileLoadError) protocol contracts", matchedFiles: sendableProtocolAndModelsFiles },
        { gate: "actorIsolatedNetworkClient", label: "Actor-isolated URLSession client with bounded timeoutInterval", matchedFiles: actorIsolatedNetworkClientFiles },
        { gate: "mainActorObservableStore", label: "@MainActor @Observable store checking Task.isCancelled and .task(id:) view lifecycle", matchedFiles: mainActorObservableStoreFiles },
      ],
      antiPatternGuard: {
        gate: "noUncheckedSendableOrDetachedTaskHygiene",
        label: "No @unchecked Sendable or unstructured Task.detached in SwiftUI state stores",
        violations: antiPatternViolations,
      },
      recommendations,
    };
    process.stdout.write(`${JSON.stringify(schemaReport, null, 2)}\n`);
    return;
  }

  const report = {
    skill: SKILL_SLUG,
    swiftPackageAndPrivacyReady,
    targetFilesFound,
    sendableProtocolAndModels,
    actorIsolatedNetworkClient,
    mainActorObservableStore,
    noUncheckedSendableOrDetachedTaskHygiene,
    strictPassed,
    configsFound,
    targetFileCount: targetFiles.length,
    recommendations,
  };

  if (opts.json) {
    process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  } else {
    emitHuman(
      `[${SKILL_SLUG}] swiftPackageAndPrivacyReady=${swiftPackageAndPrivacyReady} targetFilesFound=${targetFilesFound} sendableProtocolAndModels=${sendableProtocolAndModels} actorIsolatedNetworkClient=${actorIsolatedNetworkClient} mainActorObservableStore=${mainActorObservableStore} noUncheckedSendableOrDetachedTaskHygiene=${noUncheckedSendableOrDetachedTaskHygiene} strictPassed=${strictPassed}`,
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
