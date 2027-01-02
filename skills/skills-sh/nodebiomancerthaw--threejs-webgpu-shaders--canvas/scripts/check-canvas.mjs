#!/usr/bin/env node
// check-canvas.mjs — Bespoke workspace & architecture diagnostic inspector for `canvas` (Canvas)
// Stack: HTML5 2D Canvas / HiDPI DPR Scaling, ResizeObserver, requestAnimationFrame & Path2D
// Repository Baseline Suite: NodeBiomancerThaw/threejs-webgpu-shaders (edition d8b7f75808dd)
import fs from 'node:fs';
import path from 'node:path';
import minimist from 'minimist';

const SKILL_SLUG = "canvas";
const SKILL_TITLE = "Canvas";
const STACK_LABEL = "HTML5 2D Canvas / HiDPI DPR Scaling, ResizeObserver, requestAnimationFrame & Path2D";
const SCRIPT_NAME = "check-canvas.mjs";
const REPO_BASELINE_SUITE = "NodeBiomancerThaw/threejs-webgpu-shaders#canvas@d8b7f75808dd";
const REFERENCE_TARGET_FILE = "src/canvas/viewportRenderer.ts";
const MAX_READ_BYTES = 256 * 1024;
const SKIP_DIRS = new Set(['node_modules', '.git', 'target', '.venv', 'venv', 'dist', 'build', '.next']);

const CONFIG_CANDIDATES = ["package.json", "tsconfig.json"];
const EXPECTED_PACKAGES = ["typescript"];
const SEARCH_DIRS = ["src/canvas", "src"];
const TARGET_EXTENSIONS = [".ts", ".js"];

const CONFIG_MARKER_RE = /"typescript"\s*:|"strict"\s*:\s*true/m;
const CACHED_PATH2D_AND_ALPHA_FALSE_CONTEXT_RE = /getContext\s*\(\s*\"2d\"\s*,\s*\{\s*alpha\s*:\s*false\s*\}\s*\)[\s\S]*?\bnew\s+Path2D\s*\(\s*\)[\s\S]*?\bisPointInPath\b/;
const RESIZE_OBSERVER_CLAMPED_DPR_AND_SET_TRANSFORM_RE = /\bnew\s+ResizeObserver\b[\s\S]*?Math\.min\s*\(\s*window\.devicePixelRatio\s*\|\|\s*1\s*,\s*2\s*\)[\s\S]*?\bthis\.ctx\.setTransform\s*\(\s*dpr\s*,\s*0\s*,\s*0\s*,\s*dpr\s*,\s*0\s*,\s*0\s*\)/;
const DIRTY_FLAG_DOCUMENT_HIDDEN_AND_DISPOSE_RE = /\bthis\.dirty\s*&&\s*!document\.hidden\b[\s\S]*?\bcancelAnimationFrame\s*\(\s*this\.rafId\s*\)[\s\S]*?\bthis\.observer\.disconnect\s*\(\s*\)/;
const NO_CUMULATIVE_CTX_SCALE_IN_FRAME_LOOP_HYGIENE_ANTI_RE = /requestAnimationFrame[\s\S]{0,160}\bthis\.ctx\.scale\s*\(\s*dpr\s*,\s*dpr\s*\)/;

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
  const canvas2dTsConfigReady =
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

  const cachedPath2dAndAlphaFalseContextFiles = [];
  const resizeObserverClampedDprAndSetTransformFiles = [];
  const dirtyFlagDocumentHiddenAndDisposeFiles = [];
  const antiPatternViolations = [];

  for (const file of targetFiles) {
    const res = readFileBounded(realCwd, file.full);
    if (!res.exists || res.error) continue;
    if (CACHED_PATH2D_AND_ALPHA_FALSE_CONTEXT_RE.test(res.text)) {
      cachedPath2dAndAlphaFalseContextFiles.push(file.rel);
    }
    if (RESIZE_OBSERVER_CLAMPED_DPR_AND_SET_TRANSFORM_RE.test(res.text)) {
      resizeObserverClampedDprAndSetTransformFiles.push(file.rel);
    }
    if (DIRTY_FLAG_DOCUMENT_HIDDEN_AND_DISPOSE_RE.test(res.text)) {
      dirtyFlagDocumentHiddenAndDisposeFiles.push(file.rel);
    }
    if (NO_CUMULATIVE_CTX_SCALE_IN_FRAME_LOOP_HYGIENE_ANTI_RE.test(res.text)) {
      antiPatternViolations.push(file.rel);
    }
  }

  const cachedPath2dAndAlphaFalseContext = cachedPath2dAndAlphaFalseContextFiles.length > 0;
  const resizeObserverClampedDprAndSetTransform = resizeObserverClampedDprAndSetTransformFiles.length > 0;
  const dirtyFlagDocumentHiddenAndDispose = dirtyFlagDocumentHiddenAndDisposeFiles.length > 0;
  const noCumulativeCtxScaleInFrameLoopHygiene = antiPatternViolations.length === 0;

  const recommendations = [];
  if (!canvas2dTsConfigReady) {
    recommendations.push("Configure package.json and strict tsconfig.json for the HTML5 2D Canvas renderer.");
  }
  if (!targetFilesFound) {
    recommendations.push("Add Canvas implementation files (*.ts, *.js) under src/canvas/, src/ (e.g. src/canvas/viewportRenderer.ts).");
  } else {
    if (!cachedPath2dAndAlphaFalseContext) {
      recommendations.push("Backing buffer width/height synchronize with ResizeObserver and capped devicePixelRatio, applying ctx.setTransform cleanly.");
    }
    if (!resizeObserverClampedDprAndSetTransform) {
      recommendations.push("Static geometry uses cached Path2D objects and renders on demand via dirty flags rather than burning idle GPU frames.");
    }
    if (!dirtyFlagDocumentHiddenAndDispose) {
      recommendations.push("Canvas elements declare accessible descriptions and keyboard/fallback representations for non-visual users.");
    }
  }
  if (!noCumulativeCtxScaleInFrameLoopHygiene) {
    recommendations.push(`${"Use ctx.setTransform(dpr, 0, 0, dpr, 0, 0) instead of cumulative ctx.scale(dpr, dpr) on each frame."} (violations in: ${antiPatternViolations.join(', ')})`);
  }

  const strictFail =
    !canvas2dTsConfigReady ||
    !targetFilesFound ||
    !cachedPath2dAndAlphaFalseContext ||
    !resizeObserverClampedDprAndSetTransform ||
    !dirtyFlagDocumentHiddenAndDispose ||
    !noCumulativeCtxScaleInFrameLoopHygiene;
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
        canvas2dTsConfigReady,
        targetFilesFound,
        cachedPath2dAndAlphaFalseContext,
        resizeObserverClampedDprAndSetTransform,
        dirtyFlagDocumentHiddenAndDispose,
        noCumulativeCtxScaleInFrameLoopHygiene,
        strictPassed,
      },
      invariantRules: [
        { gate: "cachedPath2dAndAlphaFalseContext", label: "getContext('2d', { alpha: false }) and pre-cached Path2D geometry map with isPointInPath hit-testing", matchedFiles: cachedPath2dAndAlphaFalseContextFiles },
        { gate: "resizeObserverClampedDprAndSetTransform", label: "ResizeObserver clamping devicePixelRatio <= 2 and resetting transform via ctx.setTransform(dpr, 0, 0, dpr, 0, 0)", matchedFiles: resizeObserverClampedDprAndSetTransformFiles },
        { gate: "dirtyFlagDocumentHiddenAndDispose", label: "On-demand dirty && !document.hidden frame rendering and dispose() canceling RAF + ResizeObserver", matchedFiles: dirtyFlagDocumentHiddenAndDisposeFiles },
      ],
      antiPatternGuard: {
        gate: "noCumulativeCtxScaleInFrameLoopHygiene",
        label: "No cumulative ctx.scale(dpr, dpr) without setTransform reset inside requestAnimationFrame",
        violations: antiPatternViolations,
      },
      recommendations,
    };
    process.stdout.write(`${JSON.stringify(schemaReport, null, 2)}\n`);
    return;
  }

  const report = {
    skill: SKILL_SLUG,
    canvas2dTsConfigReady,
    targetFilesFound,
    cachedPath2dAndAlphaFalseContext,
    resizeObserverClampedDprAndSetTransform,
    dirtyFlagDocumentHiddenAndDispose,
    noCumulativeCtxScaleInFrameLoopHygiene,
    strictPassed,
    configsFound,
    targetFileCount: targetFiles.length,
    recommendations,
  };

  if (opts.json) {
    process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  } else {
    emitHuman(
      `[${SKILL_SLUG}] canvas2dTsConfigReady=${canvas2dTsConfigReady} targetFilesFound=${targetFilesFound} cachedPath2dAndAlphaFalseContext=${cachedPath2dAndAlphaFalseContext} resizeObserverClampedDprAndSetTransform=${resizeObserverClampedDprAndSetTransform} dirtyFlagDocumentHiddenAndDispose=${dirtyFlagDocumentHiddenAndDispose} noCumulativeCtxScaleInFrameLoopHygiene=${noCumulativeCtxScaleInFrameLoopHygiene} strictPassed=${strictPassed}`,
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
