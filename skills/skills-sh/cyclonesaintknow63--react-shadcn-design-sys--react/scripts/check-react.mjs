#!/usr/bin/env node
// check-react.mjs — Bespoke workspace & architecture diagnostic inspector for `react` (React)
// Stack: React 19 / TypeScript, Concurrent Transitions, Reducer State & Abortable Effects
// Repository Baseline Suite: Cyclonesaintknow63/react-shadcn-design-sys (edition 71fd4be5e9d9)
import fs from 'node:fs';
import path from 'node:path';
import minimist from 'minimist';

const SKILL_SLUG = "react";
const SKILL_TITLE = "React";
const STACK_LABEL = "React 19 / TypeScript, Concurrent Transitions, Reducer State & Abortable Effects";
const SCRIPT_NAME = "check-react.mjs";
const REPO_BASELINE_SUITE = "Cyclonesaintknow63/react-shadcn-design-sys#react@71fd4be5e9d9";
const REFERENCE_TARGET_FILE = "src/components/CatalogFilterBar.tsx";
const MAX_READ_BYTES = 256 * 1024;
const SKIP_DIRS = new Set(['node_modules', '.git', 'target', '.venv', 'venv', 'dist', 'build', '.next']);

const CONFIG_CANDIDATES = ["package.json", "tsconfig.json"];
const EXPECTED_PACKAGES = ["react", "typescript"];
const SEARCH_DIRS = ["src/components", "src", "app"];
const TARGET_EXTENSIONS = [".tsx", ".ts"];

const CONFIG_MARKER_RE = /"react"\s*:|"jsx"\s*:\s*"react-jsx"/m;
const CONCURRENT_HOOKS_AND_REDUCER_STATE_RE = /\buseTransition\s*\(\s*\)[\s\S]*?\buseDeferredValue\s*\(\s*query\s*\)[\s\S]*?\buseReducer\s*\(\s*filterReducer\b/;
const ABORT_CONTROLLER_EFFECT_CLEANUP_RE = /\bnew\s+AbortController\s*\(\s*\)[\s\S]*?\bsignal\s*:\s*controller\.signal\b[\s\S]*?\bcontroller\.abort\s*\(\s*\)/;
const ACCESSIBLE_USE_ID_AND_ARIA_LIVE_STATUS_RE = /\buseId\s*\(\s*\)[\s\S]*?\baria-busy=\{isPending[\s\S]*?\brole=\"status\"\s+aria-live=\"polite\"/;
const NO_UNTYPED_ANY_PROPS_OR_MISSING_EFFECT_CLEANUP_HYGIENE_ANTI_RE = /:\s*any\b|\bdangerouslySetInnerHTML\b/;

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
  const react19TsConfigReady =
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

  const concurrentHooksAndReducerStateFiles = [];
  const abortControllerEffectCleanupFiles = [];
  const accessibleUseIdAndAriaLiveStatusFiles = [];
  const antiPatternViolations = [];

  for (const file of targetFiles) {
    const res = readFileBounded(realCwd, file.full);
    if (!res.exists || res.error) continue;
    if (CONCURRENT_HOOKS_AND_REDUCER_STATE_RE.test(res.text)) {
      concurrentHooksAndReducerStateFiles.push(file.rel);
    }
    if (ABORT_CONTROLLER_EFFECT_CLEANUP_RE.test(res.text)) {
      abortControllerEffectCleanupFiles.push(file.rel);
    }
    if (ACCESSIBLE_USE_ID_AND_ARIA_LIVE_STATUS_RE.test(res.text)) {
      accessibleUseIdAndAriaLiveStatusFiles.push(file.rel);
    }
    if (NO_UNTYPED_ANY_PROPS_OR_MISSING_EFFECT_CLEANUP_HYGIENE_ANTI_RE.test(res.text)) {
      antiPatternViolations.push(file.rel);
    }
  }

  const concurrentHooksAndReducerState = concurrentHooksAndReducerStateFiles.length > 0;
  const abortControllerEffectCleanup = abortControllerEffectCleanupFiles.length > 0;
  const accessibleUseIdAndAriaLiveStatus = accessibleUseIdAndAriaLiveStatusFiles.length > 0;
  const noUntypedAnyPropsOrMissingEffectCleanupHygiene = antiPatternViolations.length === 0;

  const recommendations = [];
  if (!react19TsConfigReady) {
    recommendations.push("Declare react 19 and typescript in package.json with strict tsconfig.json.");
  }
  if (!targetFilesFound) {
    recommendations.push("Add React implementation files (*.tsx, *.ts) under src/components/, src/, app/ (e.g. src/components/CatalogFilterBar.tsx).");
  } else {
    if (!concurrentHooksAndReducerState) {
      recommendations.push("TypeScript strict mode and JSX automatic runtime are enabled with zero untyped any props across exported components.");
    }
    if (!abortControllerEffectCleanup) {
      recommendations.push("Every data-fetching effect pairs AbortController with cleanup teardown and handles non-2xx HTTP statuses explicitly.");
    }
    if (!accessibleUseIdAndAriaLiveStatus) {
      recommendations.push("All form controls use useId() label bindings and expose pending or error states via accessible ARIA live regions.");
    }
  }
  if (!noUntypedAnyPropsOrMissingEffectCleanupHygiene) {
    recommendations.push(`${"Type all React component props explicitly and avoid any or unguarded dangerouslySetInnerHTML."} (violations in: ${antiPatternViolations.join(', ')})`);
  }

  const strictFail =
    !react19TsConfigReady ||
    !targetFilesFound ||
    !concurrentHooksAndReducerState ||
    !abortControllerEffectCleanup ||
    !accessibleUseIdAndAriaLiveStatus ||
    !noUntypedAnyPropsOrMissingEffectCleanupHygiene;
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
        react19TsConfigReady,
        targetFilesFound,
        concurrentHooksAndReducerState,
        abortControllerEffectCleanup,
        accessibleUseIdAndAriaLiveStatus,
        noUntypedAnyPropsOrMissingEffectCleanupHygiene,
        strictPassed,
      },
      invariantRules: [
        { gate: "concurrentHooksAndReducerState", label: "useTransition, useDeferredValue, and discriminated-union useReducer state machine", matchedFiles: concurrentHooksAndReducerStateFiles },
        { gate: "abortControllerEffectCleanup", label: "AbortController signal wired into effect request with return () => controller.abort() cleanup", matchedFiles: abortControllerEffectCleanupFiles },
        { gate: "accessibleUseIdAndAriaLiveStatus", label: "useId() label/input binding with aria-busy and role=\"status\" aria-live=\"polite\" announcements", matchedFiles: accessibleUseIdAndAriaLiveStatusFiles },
      ],
      antiPatternGuard: {
        gate: "noUntypedAnyPropsOrMissingEffectCleanupHygiene",
        label: "No untyped : any component props or dangerouslySetInnerHTML without sanitization",
        violations: antiPatternViolations,
      },
      recommendations,
    };
    process.stdout.write(`${JSON.stringify(schemaReport, null, 2)}\n`);
    return;
  }

  const report = {
    skill: SKILL_SLUG,
    react19TsConfigReady,
    targetFilesFound,
    concurrentHooksAndReducerState,
    abortControllerEffectCleanup,
    accessibleUseIdAndAriaLiveStatus,
    noUntypedAnyPropsOrMissingEffectCleanupHygiene,
    strictPassed,
    configsFound,
    targetFileCount: targetFiles.length,
    recommendations,
  };

  if (opts.json) {
    process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  } else {
    emitHuman(
      `[${SKILL_SLUG}] react19TsConfigReady=${react19TsConfigReady} targetFilesFound=${targetFilesFound} concurrentHooksAndReducerState=${concurrentHooksAndReducerState} abortControllerEffectCleanup=${abortControllerEffectCleanup} accessibleUseIdAndAriaLiveStatus=${accessibleUseIdAndAriaLiveStatus} noUntypedAnyPropsOrMissingEffectCleanupHygiene=${noUntypedAnyPropsOrMissingEffectCleanupHygiene} strictPassed=${strictPassed}`,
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
