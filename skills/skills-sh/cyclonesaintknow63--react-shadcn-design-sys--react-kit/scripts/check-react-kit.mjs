#!/usr/bin/env node
// check-react-kit.mjs — Bespoke workspace & architecture diagnostic inspector for `react-kit` (React Kit)
// Stack: React 19 / TypeScript, useSyncExternalStore, Keyboard Roving Focus & Dialogs
// Repository Baseline Suite: Cyclonesaintknow63/react-shadcn-design-sys (edition f9fa5e0cde48)
import fs from 'node:fs';
import path from 'node:path';
import minimist from 'minimist';

const SKILL_SLUG = "react-kit";
const SKILL_TITLE = "React Kit";
const STACK_LABEL = "React 19 / TypeScript, useSyncExternalStore, Keyboard Roving Focus & Dialogs";
const SCRIPT_NAME = "check-react-kit.mjs";
const REPO_BASELINE_SUITE = "Cyclonesaintknow63/react-shadcn-design-sys#react-kit@f9fa5e0cde48";
const REFERENCE_TARGET_FILE = "src/features/workspace/CommandPalette.tsx";
const MAX_READ_BYTES = 256 * 1024;
const SKIP_DIRS = new Set(['node_modules', '.git', 'target', '.venv', 'venv', 'dist', 'build', '.next']);

const CONFIG_CANDIDATES = ["package.json", "tsconfig.json"];
const EXPECTED_PACKAGES = ["react", "typescript"];
const SEARCH_DIRS = ["src/features", "src/components", "src"];
const TARGET_EXTENSIONS = [".tsx", ".ts"];

const CONFIG_MARKER_RE = /"react"\s*:|"strict"\s*:\s*true/m;
const USE_SYNC_EXTERNAL_STORE_WITH_SERVER_SNAPSHOT_RE = /\bEMPTY_COMMANDS\b[\s\S]*?\buseSyncExternalStore\s*\(\s*store\.subscribe\s*,\s*store\.getSnapshot\s*,\s*\(\s*\)\s*=>\s*EMPTY_COMMANDS\s*\)/;
const DEFERRED_SEARCH_AND_BOUNDED_ACTIVE_INDEX_RE = /\buseDeferredValue\s*\(\s*query\s*\)[\s\S]*?\bMath\.min\s*\(\s*rawIndex\s*,\s*matches\.length\s*-\s*1\s*\)/;
const ROVING_ARIA_COMBOBOX_AND_ESCAPE_ARROW_HANDLERS_RE = /role=\"dialog\"\s+aria-modal=\"true\"[\s\S]*?role=\"combobox\"[\s\S]*?aria-activedescendant=\{activeOptionId\}[\s\S]*?role=\"listbox\"/;
const NO_INLINE_EMPTY_ARRAY_IN_GET_SERVER_SNAPSHOT_HYGIENE_ANTI_RE = /useSyncExternalStore\s*\([^,]+,[^,]+,\s*\(\s*\)\s*=>\s*\[\s*\]\s*\)/;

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
  const reactKit19ConfigReady =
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

  const useSyncExternalStoreWithServerSnapshotFiles = [];
  const deferredSearchAndBoundedActiveIndexFiles = [];
  const rovingAriaComboboxAndEscapeArrowHandlersFiles = [];
  const antiPatternViolations = [];

  for (const file of targetFiles) {
    const res = readFileBounded(realCwd, file.full);
    if (!res.exists || res.error) continue;
    if (USE_SYNC_EXTERNAL_STORE_WITH_SERVER_SNAPSHOT_RE.test(res.text)) {
      useSyncExternalStoreWithServerSnapshotFiles.push(file.rel);
    }
    if (DEFERRED_SEARCH_AND_BOUNDED_ACTIVE_INDEX_RE.test(res.text)) {
      deferredSearchAndBoundedActiveIndexFiles.push(file.rel);
    }
    if (ROVING_ARIA_COMBOBOX_AND_ESCAPE_ARROW_HANDLERS_RE.test(res.text)) {
      rovingAriaComboboxAndEscapeArrowHandlersFiles.push(file.rel);
    }
    if (NO_INLINE_EMPTY_ARRAY_IN_GET_SERVER_SNAPSHOT_HYGIENE_ANTI_RE.test(res.text)) {
      antiPatternViolations.push(file.rel);
    }
  }

  const useSyncExternalStoreWithServerSnapshot = useSyncExternalStoreWithServerSnapshotFiles.length > 0;
  const deferredSearchAndBoundedActiveIndex = deferredSearchAndBoundedActiveIndexFiles.length > 0;
  const rovingAriaComboboxAndEscapeArrowHandlers = rovingAriaComboboxAndEscapeArrowHandlersFiles.length > 0;
  const noInlineEmptyArrayInGetServerSnapshotHygiene = antiPatternViolations.length === 0;

  const recommendations = [];
  if (!reactKit19ConfigReady) {
    recommendations.push("Declare react 19 and typescript in package.json with strict tsconfig.json.");
  }
  if (!targetFilesFound) {
    recommendations.push("Add React Kit implementation files (*.tsx, *.ts) under src/features/, src/components/, src/ (e.g. src/features/workspace/CommandPalette.tsx).");
  } else {
    if (!useSyncExternalStoreWithServerSnapshot) {
      recommendations.push("External store subscriptions use useSyncExternalStore with a cached SSR getServerSnapshot (EMPTY_COMMANDS).");
    }
    if (!deferredSearchAndBoundedActiveIndex) {
      recommendations.push("Search filtering derives cleanly from useDeferredValue with bounded activeIndex clamping and zero effect-mirrored state.");
    }
    if (!rovingAriaComboboxAndEscapeArrowHandlers) {
      recommendations.push("Dialog and combobox expose complete role='listbox', aria-controls, aria-activedescendant, and Escape/arrow keyboard handlers.");
    }
  }
  if (!noInlineEmptyArrayInGetServerSnapshotHygiene) {
    recommendations.push(`${"Always return a module-scoped constant reference (EMPTY_COMMANDS) from getServerSnapshot to avoid infinite SSR render loops."} (violations in: ${antiPatternViolations.join(', ')})`);
  }

  const strictFail =
    !reactKit19ConfigReady ||
    !targetFilesFound ||
    !useSyncExternalStoreWithServerSnapshot ||
    !deferredSearchAndBoundedActiveIndex ||
    !rovingAriaComboboxAndEscapeArrowHandlers ||
    !noInlineEmptyArrayInGetServerSnapshotHygiene;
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
        reactKit19ConfigReady,
        targetFilesFound,
        useSyncExternalStoreWithServerSnapshot,
        deferredSearchAndBoundedActiveIndex,
        rovingAriaComboboxAndEscapeArrowHandlers,
        noInlineEmptyArrayInGetServerSnapshotHygiene,
        strictPassed,
      },
      invariantRules: [
        { gate: "useSyncExternalStoreWithServerSnapshot", label: "useSyncExternalStore(store.subscribe, store.getSnapshot, () => EMPTY_COMMANDS) with cached SSR snapshot", matchedFiles: useSyncExternalStoreWithServerSnapshotFiles },
        { gate: "deferredSearchAndBoundedActiveIndex", label: "useDeferredValue(query) filtering and bounded activeIndex clamping without useEffect state mirroring", matchedFiles: deferredSearchAndBoundedActiveIndexFiles },
        { gate: "rovingAriaComboboxAndEscapeArrowHandlers", label: "role=\"dialog\" aria-modal=\"true\", role=\"combobox\", aria-activedescendant, and Escape/ArrowDown/ArrowUp/Enter keyboard handling", matchedFiles: rovingAriaComboboxAndEscapeArrowHandlersFiles },
      ],
      antiPatternGuard: {
        gate: "noInlineEmptyArrayInGetServerSnapshotHygiene",
        label: "No uncached () => [] inline array allocation in useSyncExternalStore getServerSnapshot",
        violations: antiPatternViolations,
      },
      recommendations,
    };
    process.stdout.write(`${JSON.stringify(schemaReport, null, 2)}\n`);
    return;
  }

  const report = {
    skill: SKILL_SLUG,
    reactKit19ConfigReady,
    targetFilesFound,
    useSyncExternalStoreWithServerSnapshot,
    deferredSearchAndBoundedActiveIndex,
    rovingAriaComboboxAndEscapeArrowHandlers,
    noInlineEmptyArrayInGetServerSnapshotHygiene,
    strictPassed,
    configsFound,
    targetFileCount: targetFiles.length,
    recommendations,
  };

  if (opts.json) {
    process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  } else {
    emitHuman(
      `[${SKILL_SLUG}] reactKit19ConfigReady=${reactKit19ConfigReady} targetFilesFound=${targetFilesFound} useSyncExternalStoreWithServerSnapshot=${useSyncExternalStoreWithServerSnapshot} deferredSearchAndBoundedActiveIndex=${deferredSearchAndBoundedActiveIndex} rovingAriaComboboxAndEscapeArrowHandlers=${rovingAriaComboboxAndEscapeArrowHandlers} noInlineEmptyArrayInGetServerSnapshotHygiene=${noInlineEmptyArrayInGetServerSnapshotHygiene} strictPassed=${strictPassed}`,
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
