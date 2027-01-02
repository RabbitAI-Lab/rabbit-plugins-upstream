#!/usr/bin/env node
// check-webview2.mjs — Bespoke workspace & architecture diagnostic inspector for `webview2` (WebView2)
// Stack: C# / Microsoft.Web.WebView2, Virtual Host Mapping, Strict IPC & Isolated UserDataFolder
// Repository Baseline Suite: TopazRogueArm/electron-webview2-desktop (edition 3207549621c4)
import fs from 'node:fs';
import path from 'node:path';
import minimist from 'minimist';

const SKILL_SLUG = "webview2";
const SKILL_TITLE = "WebView2";
const STACK_LABEL = "C# / Microsoft.Web.WebView2, Virtual Host Mapping, Strict IPC & Isolated UserDataFolder";
const SCRIPT_NAME = "check-webview2.mjs";
const REPO_BASELINE_SUITE = "TopazRogueArm/electron-webview2-desktop#webview2@3207549621c4";
const REFERENCE_TARGET_FILE = "src/DesktopHost/SecureWebViewHost.cs";
const MAX_READ_BYTES = 256 * 1024;
const SKIP_DIRS = new Set(['node_modules', '.git', 'target', '.venv', 'venv', 'dist', 'build', '.next']);

const CONFIG_CANDIDATES = ["Directory.Build.props", "global.json"];
const EXPECTED_PACKAGES = ["Microsoft.Web.WebView2"];
const SEARCH_DIRS = ["src/DesktopHost", "src", "."];
const TARGET_EXTENSIONS = [".cs"];

const CONFIG_MARKER_RE = /Microsoft\.Web\.WebView2|<Nullable>enable<\/Nullable>/m;
const ISOLATED_USER_DATA_FOLDER_AND_HOST_OBJECTS_DISABLED_RE = /\bSpecialFolder\.LocalApplicationData\b[\s\S]*?\bCoreWebView2Environment\.CreateAsync\s*\(\s*null\s*,\s*userDataDir\s*\)[\s\S]*?\bAreHostObjectsAllowed\s*=\s*false\b/;
const VIRTUAL_HOST_DENY_CORS_AND_HTTPS_NAVIGATION_LOCK_RE = /\bSetVirtualHostNameToFolderMapping\s*\(\s*VirtualHost\s*,\s*assetsDir\s*,\s*CoreWebView2HostResourceAccessKind\.DenyCors\s*\)[\s\S]*?\btarget\.Scheme\s*!=\s*Uri\.UriSchemeHttps[\s\S]*?\bargs\.Cancel\s*=\s*true\b/;
const ORIGIN_VERIFIED_JSON_IPC_AND_DISPOSE_UNWIRE_RE = /\bOnWebMessageReceived\b[\s\S]*?\bJsonDocument\.Parse\s*\(\s*args\.WebMessageAsJson\s*\)[\s\S]*?\b_core\.NavigationStarting\s*-=\s*OnNavigationStarting\b[\s\S]*?\b_core\.WebMessageReceived\s*-=\s*OnWebMessageReceived\b/;
const NO_ARE_HOST_OBJECTS_ALLOWED_TRUE_OR_ADD_HOST_OBJECT_HYGIENE_ANTI_RE = /\bAreHostObjectsAllowed\s*=\s*true\b|\bAddHostObjectToScript\s*\(/;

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
  const webview2DesktopPropsReady =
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

  const isolatedUserDataFolderAndHostObjectsDisabledFiles = [];
  const virtualHostDenyCorsAndHttpsNavigationLockFiles = [];
  const originVerifiedJsonIpcAndDisposeUnwireFiles = [];
  const antiPatternViolations = [];

  for (const file of targetFiles) {
    const res = readFileBounded(realCwd, file.full);
    if (!res.exists || res.error) continue;
    if (ISOLATED_USER_DATA_FOLDER_AND_HOST_OBJECTS_DISABLED_RE.test(res.text)) {
      isolatedUserDataFolderAndHostObjectsDisabledFiles.push(file.rel);
    }
    if (VIRTUAL_HOST_DENY_CORS_AND_HTTPS_NAVIGATION_LOCK_RE.test(res.text)) {
      virtualHostDenyCorsAndHttpsNavigationLockFiles.push(file.rel);
    }
    if (ORIGIN_VERIFIED_JSON_IPC_AND_DISPOSE_UNWIRE_RE.test(res.text)) {
      originVerifiedJsonIpcAndDisposeUnwireFiles.push(file.rel);
    }
    if (NO_ARE_HOST_OBJECTS_ALLOWED_TRUE_OR_ADD_HOST_OBJECT_HYGIENE_ANTI_RE.test(res.text)) {
      antiPatternViolations.push(file.rel);
    }
  }

  const isolatedUserDataFolderAndHostObjectsDisabled = isolatedUserDataFolderAndHostObjectsDisabledFiles.length > 0;
  const virtualHostDenyCorsAndHttpsNavigationLock = virtualHostDenyCorsAndHttpsNavigationLockFiles.length > 0;
  const originVerifiedJsonIpcAndDisposeUnwire = originVerifiedJsonIpcAndDisposeUnwireFiles.length > 0;
  const noAreHostObjectsAllowedTrueOrAddHostObjectHygiene = antiPatternViolations.length === 0;

  const recommendations = [];
  if (!webview2DesktopPropsReady) {
    recommendations.push("Provide Directory.Build.props or *.csproj referencing Microsoft.Web.WebView2 with <Nullable>enable</Nullable>.");
  }
  if (!targetFilesFound) {
    recommendations.push("Add WebView2 implementation files (*.cs) under src/DesktopHost/, src/, workspace root (e.g. src/DesktopHost/SecureWebViewHost.cs).");
  } else {
    if (!isolatedUserDataFolderAndHostObjectsDisabled) {
      recommendations.push("CoreWebView2Environment.CreateAsync isolates browser state inside a dedicated LocalApplicationData directory and sets AreHostObjectsAllowed = false.");
    }
    if (!virtualHostDenyCorsAndHttpsNavigationLock) {
      recommendations.push("Local UI assets map through SetVirtualHostNameToFolderMapping (DenyCors), and NavigationStarting cancels non-allowlisted hosts or non-HTTPS schemes.");
    }
    if (!originVerifiedJsonIpcAndDisposeUnwire) {
      recommendations.push("WebMessageReceived verifies args.Source host equality and dispatches strictly allowlisted JSON actions, with Dispose() detaching all handlers.");
    }
  }
  if (!noAreHostObjectsAllowedTrueOrAddHostObjectHygiene) {
    recommendations.push(`${"Keep AreHostObjectsAllowed = false and communicate exclusively via origin-verified JSON WebMessageReceived."} (violations in: ${antiPatternViolations.join(', ')})`);
  }

  const strictFail =
    !webview2DesktopPropsReady ||
    !targetFilesFound ||
    !isolatedUserDataFolderAndHostObjectsDisabled ||
    !virtualHostDenyCorsAndHttpsNavigationLock ||
    !originVerifiedJsonIpcAndDisposeUnwire ||
    !noAreHostObjectsAllowedTrueOrAddHostObjectHygiene;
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
        webview2DesktopPropsReady,
        targetFilesFound,
        isolatedUserDataFolderAndHostObjectsDisabled,
        virtualHostDenyCorsAndHttpsNavigationLock,
        originVerifiedJsonIpcAndDisposeUnwire,
        noAreHostObjectsAllowedTrueOrAddHostObjectHygiene,
        strictPassed,
      },
      invariantRules: [
        { gate: "isolatedUserDataFolderAndHostObjectsDisabled", label: "Isolated LocalApplicationData userDataDir in CoreWebView2Environment.CreateAsync and Settings.AreHostObjectsAllowed = false", matchedFiles: isolatedUserDataFolderAndHostObjectsDisabledFiles },
        { gate: "virtualHostDenyCorsAndHttpsNavigationLock", label: "SetVirtualHostNameToFolderMapping(..., CoreWebView2HostResourceAccessKind.DenyCors) and OnNavigationStarting canceling non-HTTPS or foreign hosts", matchedFiles: virtualHostDenyCorsAndHttpsNavigationLockFiles },
        { gate: "originVerifiedJsonIpcAndDisposeUnwire", label: "OnWebMessageReceived verifying origin.Host == VirtualHost, parsing with JsonDocument.Parse, and detaching handlers in Dispose()", matchedFiles: originVerifiedJsonIpcAndDisposeUnwireFiles },
      ],
      antiPatternGuard: {
        gate: "noAreHostObjectsAllowedTrueOrAddHostObjectHygiene",
        label: "Zero AreHostObjectsAllowed = true or broad AddHostObjectToScript exposures in WebView2 hosts",
        violations: antiPatternViolations,
      },
      recommendations,
    };
    process.stdout.write(`${JSON.stringify(schemaReport, null, 2)}\n`);
    return;
  }

  const report = {
    skill: SKILL_SLUG,
    webview2DesktopPropsReady,
    targetFilesFound,
    isolatedUserDataFolderAndHostObjectsDisabled,
    virtualHostDenyCorsAndHttpsNavigationLock,
    originVerifiedJsonIpcAndDisposeUnwire,
    noAreHostObjectsAllowedTrueOrAddHostObjectHygiene,
    strictPassed,
    configsFound,
    targetFileCount: targetFiles.length,
    recommendations,
  };

  if (opts.json) {
    process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  } else {
    emitHuman(
      `[${SKILL_SLUG}] webview2DesktopPropsReady=${webview2DesktopPropsReady} targetFilesFound=${targetFilesFound} isolatedUserDataFolderAndHostObjectsDisabled=${isolatedUserDataFolderAndHostObjectsDisabled} virtualHostDenyCorsAndHttpsNavigationLock=${virtualHostDenyCorsAndHttpsNavigationLock} originVerifiedJsonIpcAndDisposeUnwire=${originVerifiedJsonIpcAndDisposeUnwire} noAreHostObjectsAllowedTrueOrAddHostObjectHygiene=${noAreHostObjectsAllowedTrueOrAddHostObjectHygiene} strictPassed=${strictPassed}`,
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
