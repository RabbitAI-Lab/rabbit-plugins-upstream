#!/usr/bin/env node
// check-udio-audio-generation.mjs — Bespoke workspace & architecture diagnostic inspector for `udio-audio-generation` (Udio Audio Generation)
// Stack: Python / Udio Extension Equal-Power Crossfading & 48 kHz EBU R128 Mastering
// Repository Baseline Suite: WaveMidwifeReactor/xtts-whisper-podcast-kit (edition 88a70813ae68)
import fs from 'node:fs';
import path from 'node:path';
import minimist from 'minimist';

const SKILL_SLUG = "udio-audio-generation";
const SKILL_TITLE = "Udio Audio Generation";
const STACK_LABEL = "Python / Udio Extension Equal-Power Crossfading & 48 kHz EBU R128 Mastering";
const SCRIPT_NAME = "check-udio-audio-generation.mjs";
const REPO_BASELINE_SUITE = "WaveMidwifeReactor/xtts-whisper-podcast-kit#udio-audio-generation@88a70813ae68";
const REFERENCE_TARGET_FILE = "src/audio/udio_mastering.py";
const MAX_READ_BYTES = 256 * 1024;
const SKIP_DIRS = new Set(['node_modules', '.git', 'target', '.venv', 'venv', 'dist', 'build', '.next']);

const CONFIG_CANDIDATES = ["pyproject.toml", "requirements.txt"];
const SEARCH_DIRS = ["src/audio", "src", "app"];
const TARGET_EXTENSIONS = [".py"];

const CONFIG_MARKER_RE = /requires-python|udio|mastering/m;
const DC_OFFSET_REMOVAL_AND_SAMPLE_CLAMPING_RE = /\bdef\s+remove_dc_offset\b[\s\S]*?\bmean\s*=\s*sum\s*\(\s*samples\s*\)\s*\/\s*len\s*\(\s*samples\s*\)[\s\S]*?\bmax\s*\(\s*-1\.0\s*,\s*min\s*\(\s*1\.0\b/;
const EQUAL_POWER_COS_SIN_CROSSFADE_RE = /\bdef\s+equal_power_crossfade\b[\s\S]*?\bmath\.cos\s*\(\s*phase\s*\)[\s\S]*?\bmath\.sin\s*\(\s*phase\s*\)/;
const HIGHPASS_LOUDNORM_AND_PCM24_LE_ATOMIC_WAV_RE = /highpass=f=22,loudnorm=I=[\s\S]*?pcm_s24le[\s\S]*?\bos\.replace\s*\(\s*tmp_wav\s*,\s*output_wav\s*\)/;
const NO_SHELL_TRUE_FFMPEG_MASTERING_HYGIENE_ANTI_RE = /\bshell\s*=\s*True\b/;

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
  const udioMasteringPyprojectReady = configsFound.length > 0 && CONFIG_MARKER_RE.test(combinedConfigText);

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

  const dcOffsetRemovalAndSampleClampingFiles = [];
  const equalPowerCosSinCrossfadeFiles = [];
  const highpassLoudnormAndPcm24LeAtomicWavFiles = [];
  const antiPatternViolations = [];

  for (const file of targetFiles) {
    const res = readFileBounded(realCwd, file.full);
    if (!res.exists || res.error) continue;
    if (DC_OFFSET_REMOVAL_AND_SAMPLE_CLAMPING_RE.test(res.text)) {
      dcOffsetRemovalAndSampleClampingFiles.push(file.rel);
    }
    if (EQUAL_POWER_COS_SIN_CROSSFADE_RE.test(res.text)) {
      equalPowerCosSinCrossfadeFiles.push(file.rel);
    }
    if (HIGHPASS_LOUDNORM_AND_PCM24_LE_ATOMIC_WAV_RE.test(res.text)) {
      highpassLoudnormAndPcm24LeAtomicWavFiles.push(file.rel);
    }
    if (NO_SHELL_TRUE_FFMPEG_MASTERING_HYGIENE_ANTI_RE.test(res.text)) {
      antiPatternViolations.push(file.rel);
    }
  }

  const dcOffsetRemovalAndSampleClamping = dcOffsetRemovalAndSampleClampingFiles.length > 0;
  const equalPowerCosSinCrossfade = equalPowerCosSinCrossfadeFiles.length > 0;
  const highpassLoudnormAndPcm24LeAtomicWav = highpassLoudnormAndPcm24LeAtomicWavFiles.length > 0;
  const noShellTrueFfmpegMasteringHygiene = antiPatternViolations.length === 0;

  const recommendations = [];
  if (!udioMasteringPyprojectReady) {
    recommendations.push("Create pyproject.toml with requires-python >= 3.12 for the Udio audio mastering pipeline.");
  }
  if (!targetFilesFound) {
    recommendations.push("Add Udio Audio Generation implementation files (*.py) under src/audio/, src/, app/ (e.g. src/audio/udio_mastering.py).");
  } else {
    if (!dcOffsetRemovalAndSampleClamping) {
      recommendations.push("Extension boundary splicing uses equal-power cos/sin gain curves with DC-offset removal and sample clamping.");
    }
    if (!equalPowerCosSinCrossfade) {
      recommendations.push("Mastering chain enforces subsonic high-pass (22 Hz), EBU R128 loudnorm (-14.0 LUFS, -1.0 dBTP), and 48000 Hz pcm_s24le WAV output.");
    }
    if (!highpassLoudnormAndPcm24LeAtomicWav) {
      recommendations.push("Output writes to .tmp.wav and promotes atomically via os.replace() with cleanup in finally.");
    }
  }
  if (!noShellTrueFfmpegMasteringHygiene) {
    recommendations.push(`${"Run FFmpeg audio mastering via argument arrays with shell=False and atomic .tmp.wav replacement."} (violations in: ${antiPatternViolations.join(', ')})`);
  }

  const strictFail =
    !udioMasteringPyprojectReady ||
    !targetFilesFound ||
    !dcOffsetRemovalAndSampleClamping ||
    !equalPowerCosSinCrossfade ||
    !highpassLoudnormAndPcm24LeAtomicWav ||
    !noShellTrueFfmpegMasteringHygiene;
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
        udioMasteringPyprojectReady,
        targetFilesFound,
        dcOffsetRemovalAndSampleClamping,
        equalPowerCosSinCrossfade,
        highpassLoudnormAndPcm24LeAtomicWav,
        noShellTrueFfmpegMasteringHygiene,
        strictPassed,
      },
      invariantRules: [
        { gate: "dcOffsetRemovalAndSampleClamping", label: "remove_dc_offset subtracting mean and clamping samples to [-1.0, 1.0]", matchedFiles: dcOffsetRemovalAndSampleClampingFiles },
        { gate: "equalPowerCosSinCrossfade", label: "equal_power_crossfade using math.cos(phase) and math.sin(phase) quarter-wave gain curves", matchedFiles: equalPowerCosSinCrossfadeFiles },
        { gate: "highpassLoudnormAndPcm24LeAtomicWav", label: "22 Hz highpass + EBU R128 loudnorm (-14.0 LUFS, -1.0 dBTP) + 48kHz pcm_s24le atomic .tmp.wav export", matchedFiles: highpassLoudnormAndPcm24LeAtomicWavFiles },
      ],
      antiPatternGuard: {
        gate: "noShellTrueFfmpegMasteringHygiene",
        label: "No shell=True subprocess execution in audio mastering pipelines",
        violations: antiPatternViolations,
      },
      recommendations,
    };
    process.stdout.write(`${JSON.stringify(schemaReport, null, 2)}\n`);
    return;
  }

  const report = {
    skill: SKILL_SLUG,
    udioMasteringPyprojectReady,
    targetFilesFound,
    dcOffsetRemovalAndSampleClamping,
    equalPowerCosSinCrossfade,
    highpassLoudnormAndPcm24LeAtomicWav,
    noShellTrueFfmpegMasteringHygiene,
    strictPassed,
    configsFound,
    targetFileCount: targetFiles.length,
    recommendations,
  };

  if (opts.json) {
    process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  } else {
    emitHuman(
      `[${SKILL_SLUG}] udioMasteringPyprojectReady=${udioMasteringPyprojectReady} targetFilesFound=${targetFilesFound} dcOffsetRemovalAndSampleClamping=${dcOffsetRemovalAndSampleClamping} equalPowerCosSinCrossfade=${equalPowerCosSinCrossfade} highpassLoudnormAndPcm24LeAtomicWav=${highpassLoudnormAndPcm24LeAtomicWav} noShellTrueFfmpegMasteringHygiene=${noShellTrueFfmpegMasteringHygiene} strictPassed=${strictPassed}`,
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
