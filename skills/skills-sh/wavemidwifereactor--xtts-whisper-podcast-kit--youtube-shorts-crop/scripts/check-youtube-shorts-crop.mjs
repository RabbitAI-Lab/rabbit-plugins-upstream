#!/usr/bin/env node
// check-youtube-shorts-crop.mjs — Bespoke workspace & architecture diagnostic inspector for `youtube-shorts-crop` (YouTube Shorts Crop)
// Stack: Python / FFmpeg 9:16 Vertical Reframing, EMA Pan Smoothing & Safe-Zone Guards
// Repository Baseline Suite: WaveMidwifeReactor/xtts-whisper-podcast-kit (edition 78fffc011de3)
import fs from 'node:fs';
import path from 'node:path';
import minimist from 'minimist';

const SKILL_SLUG = "youtube-shorts-crop";
const SKILL_TITLE = "YouTube Shorts Crop";
const STACK_LABEL = "Python / FFmpeg 9:16 Vertical Reframing, EMA Pan Smoothing & Safe-Zone Guards";
const SCRIPT_NAME = "check-youtube-shorts-crop.mjs";
const REPO_BASELINE_SUITE = "WaveMidwifeReactor/xtts-whisper-podcast-kit#youtube-shorts-crop@78fffc011de3";
const REFERENCE_TARGET_FILE = "src/shorts/vertical_reframer.py";
const MAX_READ_BYTES = 256 * 1024;
const SKIP_DIRS = new Set(['node_modules', '.git', 'target', '.venv', 'venv', 'dist', 'build', '.next']);

const CONFIG_CANDIDATES = ["pyproject.toml", "requirements.txt"];
const SEARCH_DIRS = ["src/shorts", "src", "app"];
const TARGET_EXTENSIONS = [".py"];

const CONFIG_MARKER_RE = /requires-python|shorts|reframer/m;
const EVEN_INTEGER9X16_CROP_GEOMETRY_RE = /crop_h\s*=\s*cfg\.src_height\s*&\s*~1[\s\S]*?int\s*\(\s*crop_h\s*\*\s*9\s*\/\s*16\s*\)\s*\)\s*&\s*~1/;
const DEADBAND_EMA_AND_SCENE_CUT_RESET_RE = /\bif\s+sample\.is_scene_cut\s*:[\s\S]*?\bcfg\.deadband_px\b[\s\S]*?\bcfg\.max_pan_px_per_frame\b/;
const LANCZOS1080X1920_FASTSTART_ENCODE_RE = /flags=lanczos[\s\S]*?setsar=1,format=yuv420p[\s\S]*?\+faststart/;
const NO_ODD_PIXEL_CROP_OR_SHELL_TRUE_HYGIENE_ANTI_RE = /\bshell\s*=\s*True\b/;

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
  const shortsReframerPyprojectReady = configsFound.length > 0 && CONFIG_MARKER_RE.test(combinedConfigText);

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

  const evenInteger9x16CropGeometryFiles = [];
  const deadbandEmaAndSceneCutResetFiles = [];
  const lanczos1080x1920FaststartEncodeFiles = [];
  const antiPatternViolations = [];

  for (const file of targetFiles) {
    const res = readFileBounded(realCwd, file.full);
    if (!res.exists || res.error) continue;
    if (EVEN_INTEGER9X16_CROP_GEOMETRY_RE.test(res.text)) {
      evenInteger9x16CropGeometryFiles.push(file.rel);
    }
    if (DEADBAND_EMA_AND_SCENE_CUT_RESET_RE.test(res.text)) {
      deadbandEmaAndSceneCutResetFiles.push(file.rel);
    }
    if (LANCZOS1080X1920_FASTSTART_ENCODE_RE.test(res.text)) {
      lanczos1080x1920FaststartEncodeFiles.push(file.rel);
    }
    if (NO_ODD_PIXEL_CROP_OR_SHELL_TRUE_HYGIENE_ANTI_RE.test(res.text)) {
      antiPatternViolations.push(file.rel);
    }
  }

  const evenInteger9x16CropGeometry = evenInteger9x16CropGeometryFiles.length > 0;
  const deadbandEmaAndSceneCutReset = deadbandEmaAndSceneCutResetFiles.length > 0;
  const lanczos1080x1920FaststartEncode = lanczos1080x1920FaststartEncodeFiles.length > 0;
  const noOddPixelCropOrShellTrueHygiene = antiPatternViolations.length === 0;

  const recommendations = [];
  if (!shortsReframerPyprojectReady) {
    recommendations.push("Create pyproject.toml with requires-python >= 3.12 for the 9:16 vertical reframer.");
  }
  if (!targetFilesFound) {
    recommendations.push("Add YouTube Shorts Crop implementation files (*.py) under src/shorts/, src/, app/ (e.g. src/shorts/vertical_reframer.py).");
  } else {
    if (!evenInteger9x16CropGeometry) {
      recommendations.push("Crop width and height compute strictly as even integers inside source dimensions with exact 9:16 ratio before scaling.");
    }
    if (!deadbandEmaAndSceneCutReset) {
      recommendations.push("Pan smoother enforces both deadband_px hysteresis and max_pan_px_per_frame clamps with instant reset on is_scene_cut.");
    }
    if (!lanczos1080x1920FaststartEncode) {
      recommendations.push("Output profile pins 1080x1920, yuv420p, setsar=1, +faststart, and safe-zone overlays clear of Shorts chrome.");
    }
  }
  if (!noOddPixelCropOrShellTrueHygiene) {
    recommendations.push(`${"Keep shell=False and enforce even-integer (& ~1) crop dimensions for yuv420p compatibility."} (violations in: ${antiPatternViolations.join(', ')})`);
  }

  const strictFail =
    !shortsReframerPyprojectReady ||
    !targetFilesFound ||
    !evenInteger9x16CropGeometry ||
    !deadbandEmaAndSceneCutReset ||
    !lanczos1080x1920FaststartEncode ||
    !noOddPixelCropOrShellTrueHygiene;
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
        shortsReframerPyprojectReady,
        targetFilesFound,
        evenInteger9x16CropGeometry,
        deadbandEmaAndSceneCutReset,
        lanczos1080x1920FaststartEncode,
        noOddPixelCropOrShellTrueHygiene,
        strictPassed,
      },
      invariantRules: [
        { gate: "evenInteger9x16CropGeometry", label: "Even-integer bitmask (& ~1) 9:16 crop geometry computation within source bounds", matchedFiles: evenInteger9x16CropGeometryFiles },
        { gate: "deadbandEmaAndSceneCutReset", label: "is_scene_cut instant pan reset, deadband_px hysteresis, and max_pan_px_per_frame velocity clamp", matchedFiles: deadbandEmaAndSceneCutResetFiles },
        { gate: "lanczos1080x1920FaststartEncode", label: "FFmpeg crop/scale filter with flags=lanczos, setsar=1, format=yuv420p, and -movflags +faststart", matchedFiles: lanczos1080x1920FaststartEncodeFiles },
      ],
      antiPatternGuard: {
        gate: "noOddPixelCropOrShellTrueHygiene",
        label: "No shell=True subprocess calls in vertical short rendering",
        violations: antiPatternViolations,
      },
      recommendations,
    };
    process.stdout.write(`${JSON.stringify(schemaReport, null, 2)}\n`);
    return;
  }

  const report = {
    skill: SKILL_SLUG,
    shortsReframerPyprojectReady,
    targetFilesFound,
    evenInteger9x16CropGeometry,
    deadbandEmaAndSceneCutReset,
    lanczos1080x1920FaststartEncode,
    noOddPixelCropOrShellTrueHygiene,
    strictPassed,
    configsFound,
    targetFileCount: targetFiles.length,
    recommendations,
  };

  if (opts.json) {
    process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  } else {
    emitHuman(
      `[${SKILL_SLUG}] shortsReframerPyprojectReady=${shortsReframerPyprojectReady} targetFilesFound=${targetFilesFound} evenInteger9x16CropGeometry=${evenInteger9x16CropGeometry} deadbandEmaAndSceneCutReset=${deadbandEmaAndSceneCutReset} lanczos1080x1920FaststartEncode=${lanczos1080x1920FaststartEncode} noOddPixelCropOrShellTrueHygiene=${noOddPixelCropOrShellTrueHygiene} strictPassed=${strictPassed}`,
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
