#!/usr/bin/env node
// check-video-scene-detection.mjs — Bespoke workspace & architecture diagnostic inspector for `video-scene-detection` (Video Scene Detection)
// Stack: Python 3.12 / FFmpeg (showinfo + ffprobe) Streaming Shot-Boundary Detection
// Repository Baseline Suite: MajestyWidowBeam/solana-spl-anchor-kit (edition 733c8752b784)
import fs from 'node:fs';
import path from 'node:path';
import minimist from 'minimist';

const SKILL_SLUG = "video-scene-detection";
const SKILL_TITLE = "Video Scene Detection";
const STACK_LABEL = "Python 3.12 / FFmpeg (showinfo + ffprobe) Streaming Shot-Boundary Detection";
const SCRIPT_NAME = "check-video-scene-detection.mjs";
const REPO_BASELINE_SUITE = "MajestyWidowBeam/solana-spl-anchor-kit#video-scene-detection@733c8752b784";
const REFERENCE_TARGET_FILE = "src/video/scene_detector.py";
const MAX_READ_BYTES = 256 * 1024;
const SKIP_DIRS = new Set(['node_modules', '.git', 'target', '.venv', 'venv', 'dist', 'build', '.next']);

const CONFIG_CANDIDATES = ["pyproject.toml", "requirements.txt"];
const SEARCH_DIRS = ["src/video", "src", "app"];
const TARGET_EXTENSIONS = [".py"];

const CONFIG_MARKER_RE = /requires-python|scene|video/m;
const FFPROBE_DURATION_AND_THRESHOLD_VALIDATION_RE = /\bffprobe\b[\s\S]*?0\.0\s*<\s*threshold\s*<\s*1\.0/;
const STREAMING_DOWNSCALED_SHOWINFO_FILTER_RE = /scale=320:-2:flags=fast_bilinear,select='gt\(scene,[\s\S]*?-nostdin[\s\S]*?-an\b/;
const PTS_TIME_DEBOUNCE_AND_CONTIGUOUS_SEGMENTS_RE = /\bPTS_TIME_RE\b[\s\S]*?\bmin_scene_sec\b[\s\S]*?\bSceneSegment\b/;
const NO_SHELL_TRUE_FFMPEG_SCENE_SCAN_HYGIENE_ANTI_RE = /\bshell\s*=\s*True\b/;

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
  const videoScenePyprojectReady = configsFound.length > 0 && CONFIG_MARKER_RE.test(combinedConfigText);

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

  const ffprobeDurationAndThresholdValidationFiles = [];
  const streamingDownscaledShowinfoFilterFiles = [];
  const ptsTimeDebounceAndContiguousSegmentsFiles = [];
  const antiPatternViolations = [];

  for (const file of targetFiles) {
    const res = readFileBounded(realCwd, file.full);
    if (!res.exists || res.error) continue;
    if (FFPROBE_DURATION_AND_THRESHOLD_VALIDATION_RE.test(res.text)) {
      ffprobeDurationAndThresholdValidationFiles.push(file.rel);
    }
    if (STREAMING_DOWNSCALED_SHOWINFO_FILTER_RE.test(res.text)) {
      streamingDownscaledShowinfoFilterFiles.push(file.rel);
    }
    if (PTS_TIME_DEBOUNCE_AND_CONTIGUOUS_SEGMENTS_RE.test(res.text)) {
      ptsTimeDebounceAndContiguousSegmentsFiles.push(file.rel);
    }
    if (NO_SHELL_TRUE_FFMPEG_SCENE_SCAN_HYGIENE_ANTI_RE.test(res.text)) {
      antiPatternViolations.push(file.rel);
    }
  }

  const ffprobeDurationAndThresholdValidation = ffprobeDurationAndThresholdValidationFiles.length > 0;
  const streamingDownscaledShowinfoFilter = streamingDownscaledShowinfoFilterFiles.length > 0;
  const ptsTimeDebounceAndContiguousSegments = ptsTimeDebounceAndContiguousSegmentsFiles.length > 0;
  const noShellTrueFfmpegSceneScanHygiene = antiPatternViolations.length === 0;

  const recommendations = [];
  if (!videoScenePyprojectReady) {
    recommendations.push("Create pyproject.toml with requires-python >= 3.12 for the FFmpeg scene-detection module.");
  }
  if (!targetFilesFound) {
    recommendations.push("Add Video Scene Detection implementation files (*.py) under src/video/, src/, app/ (e.g. src/video/scene_detector.py).");
  } else {
    if (!ffprobeDurationAndThresholdValidation) {
      recommendations.push("FFmpeg and ffprobe execute with shell=False, -nostdin, explicit timeouts, and validated (0.0, 1.0) threshold bounds.");
    }
    if (!streamingDownscaledShowinfoFilter) {
      recommendations.push("Analysis filtergraph downscales high-resolution frames prior to select='gt(scene,...)' and strips audio (-an).");
    }
    if (!ptsTimeDebounceAndContiguousSegments) {
      recommendations.push("Debounce logic enforces min_scene_sec and produces contiguous, monotonic [start_sec, end_sec) segments covering full duration.");
    }
  }
  if (!noShellTrueFfmpegSceneScanHygiene) {
    recommendations.push(`${"Run ffmpeg and ffprobe with argument lists and shell=False to prevent filename command injection."} (violations in: ${antiPatternViolations.join(', ')})`);
  }

  const strictFail =
    !videoScenePyprojectReady ||
    !targetFilesFound ||
    !ffprobeDurationAndThresholdValidation ||
    !streamingDownscaledShowinfoFilter ||
    !ptsTimeDebounceAndContiguousSegments ||
    !noShellTrueFfmpegSceneScanHygiene;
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
        videoScenePyprojectReady,
        targetFilesFound,
        ffprobeDurationAndThresholdValidation,
        streamingDownscaledShowinfoFilter,
        ptsTimeDebounceAndContiguousSegments,
        noShellTrueFfmpegSceneScanHygiene,
        strictPassed,
      },
      invariantRules: [
        { gate: "ffprobeDurationAndThresholdValidation", label: "ffprobe duration validation and strict 0.0 < threshold < 1.0 bounds check", matchedFiles: ffprobeDurationAndThresholdValidationFiles },
        { gate: "streamingDownscaledShowinfoFilter", label: "FFmpeg -nostdin -an streaming filtergraph with scale=320:-2, select='gt(scene,...)', and showinfo", matchedFiles: streamingDownscaledShowinfoFilterFiles },
        { gate: "ptsTimeDebounceAndContiguousSegments", label: "PTS_TIME_RE pts_time parsing with min_scene_sec debounce and contiguous SceneSegment slices", matchedFiles: ptsTimeDebounceAndContiguousSegmentsFiles },
      ],
      antiPatternGuard: {
        gate: "noShellTrueFfmpegSceneScanHygiene",
        label: "No shell=True subprocess execution when invoking ffmpeg or ffprobe",
        violations: antiPatternViolations,
      },
      recommendations,
    };
    process.stdout.write(`${JSON.stringify(schemaReport, null, 2)}\n`);
    return;
  }

  const report = {
    skill: SKILL_SLUG,
    videoScenePyprojectReady,
    targetFilesFound,
    ffprobeDurationAndThresholdValidation,
    streamingDownscaledShowinfoFilter,
    ptsTimeDebounceAndContiguousSegments,
    noShellTrueFfmpegSceneScanHygiene,
    strictPassed,
    configsFound,
    targetFileCount: targetFiles.length,
    recommendations,
  };

  if (opts.json) {
    process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  } else {
    emitHuman(
      `[${SKILL_SLUG}] videoScenePyprojectReady=${videoScenePyprojectReady} targetFilesFound=${targetFilesFound} ffprobeDurationAndThresholdValidation=${ffprobeDurationAndThresholdValidation} streamingDownscaledShowinfoFilter=${streamingDownscaledShowinfoFilter} ptsTimeDebounceAndContiguousSegments=${ptsTimeDebounceAndContiguousSegments} noShellTrueFfmpegSceneScanHygiene=${noShellTrueFfmpegSceneScanHygiene} strictPassed=${strictPassed}`,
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
