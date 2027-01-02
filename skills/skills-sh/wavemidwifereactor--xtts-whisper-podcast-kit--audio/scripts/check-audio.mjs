#!/usr/bin/env node
// check-audio.mjs — Bespoke workspace & architecture diagnostic inspector for `audio` (Audio)
// Stack: Rust / Streaming PCM Audio DSP & Codec Framing
// Repository Baseline Suite: WaveMidwifeReactor/xtts-whisper-podcast-kit (edition 1615a6dcda97)
import fs from 'node:fs';
import path from 'node:path';
import minimist from 'minimist';

const SKILL_SLUG = "audio";
const SKILL_TITLE = "Audio";
const STACK_LABEL = "Rust / Streaming PCM Audio DSP & Codec Framing";
const SCRIPT_NAME = "check-audio.mjs";
const REPO_BASELINE_SUITE = "WaveMidwifeReactor/xtts-whisper-podcast-kit#audio@1615a6dcda97";
const REFERENCE_TARGET_FILE = "src/audio/pcm_framer.rs";
const MAX_READ_BYTES = 256 * 1024;
const SKIP_DIRS = new Set(['node_modules', '.git', 'target', '.venv', 'venv', 'dist', 'build', '.next']);

const CONFIG_CANDIDATES = ["Cargo.toml", "Cargo.lock", "rust-toolchain.toml"];
const SEARCH_DIRS = ["src/audio", "src", "crates"];
const TARGET_EXTENSIONS = [".rs"];

const CONFIG_MARKER_RE = /\[package\]|edition\s*=\s*"202[14]"/m;
const SAMPLE_RATE_AND_FRAME_DURATION_VALIDATION_RE = /\bUnsupportedSampleRate\b[\s\S]*?\bInvalidFrameDurationMs\b[\s\S]*?\bZeroCapacity\b/;
const DC_BLOCKING_AND_RING_BACKPRESSURE_RE = /\bis_finite\s*\(\s*\)[\s\S]*?\bdc_prev_in\b[\s\S]*?\bmax_buffered_samples\b/;
const CLAMPED_PCM16_AND_RMS_METRICS_RE = /\.clamp\s*\(\s*-1\.0\s*,\s*1\.0\s*\)[\s\S]*?\bi16::MAX\b[\s\S]*?\brms_dbfs\b/;
const NO_UNCHECKED_FLOAT_TO_INT_CAST_HYGIENE_ANTI_RE = /\braw\s*\*\s*32768\.0\s+as\s+i16\b|\bunwrap\s*\(\s*\)/;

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
  const audioCargoManifestReady = configsFound.length > 0 && CONFIG_MARKER_RE.test(combinedConfigText);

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

  const sampleRateAndFrameDurationValidationFiles = [];
  const dcBlockingAndRingBackpressureFiles = [];
  const clampedPcm16AndRmsMetricsFiles = [];
  const antiPatternViolations = [];

  for (const file of targetFiles) {
    const res = readFileBounded(realCwd, file.full);
    if (!res.exists || res.error) continue;
    if (SAMPLE_RATE_AND_FRAME_DURATION_VALIDATION_RE.test(res.text)) {
      sampleRateAndFrameDurationValidationFiles.push(file.rel);
    }
    if (DC_BLOCKING_AND_RING_BACKPRESSURE_RE.test(res.text)) {
      dcBlockingAndRingBackpressureFiles.push(file.rel);
    }
    if (CLAMPED_PCM16_AND_RMS_METRICS_RE.test(res.text)) {
      clampedPcm16AndRmsMetricsFiles.push(file.rel);
    }
    if (NO_UNCHECKED_FLOAT_TO_INT_CAST_HYGIENE_ANTI_RE.test(res.text)) {
      antiPatternViolations.push(file.rel);
    }
  }

  const sampleRateAndFrameDurationValidation = sampleRateAndFrameDurationValidationFiles.length > 0;
  const dcBlockingAndRingBackpressure = dcBlockingAndRingBackpressureFiles.length > 0;
  const clampedPcm16AndRmsMetrics = clampedPcm16AndRmsMetricsFiles.length > 0;
  const noUncheckedFloatToIntCastHygiene = antiPatternViolations.length === 0;

  const recommendations = [];
  if (!audioCargoManifestReady) {
    recommendations.push("Create a Cargo.toml manifest with explicit Rust edition for the audio DSP crate.");
  }
  if (!targetFilesFound) {
    recommendations.push("Add Audio implementation files (*.rs) under src/audio/, src/, crates/ (e.g. src/audio/pcm_framer.rs).");
  } else {
    if (!sampleRateAndFrameDurationValidation) {
      recommendations.push("Supported sample rates, channel counts, and codec frame sizes are validated explicitly at stream initialization.");
    }
    if (!dcBlockingAndRingBackpressure) {
      recommendations.push("Ring buffers enforce a hard maximum frame capacity with explicit drop telemetry instead of unbounded queue growth.");
    }
    if (!clampedPcm16AndRmsMetrics) {
      recommendations.push("All float-to-PCM16 conversions sanitize non-finite values and clamp to [-1.0, 1.0] prior to quantization.");
    }
  }
  if (!noUncheckedFloatToIntCastHygiene) {
    recommendations.push(`${"Sanitize non-finite samples and clamp to [-1.0, 1.0] before quantizing float audio to i16."} (violations in: ${antiPatternViolations.join(', ')})`);
  }

  const strictFail =
    !audioCargoManifestReady ||
    !targetFilesFound ||
    !sampleRateAndFrameDurationValidation ||
    !dcBlockingAndRingBackpressure ||
    !clampedPcm16AndRmsMetrics ||
    !noUncheckedFloatToIntCastHygiene;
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
        audioCargoManifestReady,
        targetFilesFound,
        sampleRateAndFrameDurationValidation,
        dcBlockingAndRingBackpressure,
        clampedPcm16AndRmsMetrics,
        noUncheckedFloatToIntCastHygiene,
        strictPassed,
      },
      invariantRules: [
        { gate: "sampleRateAndFrameDurationValidation", label: "Explicit sample_rate_hz (16kHz/48kHz) and frame_ms (10/20/30ms) validation", matchedFiles: sampleRateAndFrameDurationValidationFiles },
        { gate: "dcBlockingAndRingBackpressure", label: "Finite sample sanitization, DC-blocking high-pass filter, and bounded VecDeque ring buffer", matchedFiles: dcBlockingAndRingBackpressureFiles },
        { gate: "clampedPcm16AndRmsMetrics", label: "Sample clamping to [-1.0, 1.0] before i16::MAX quantization and RMS dBFS metrics", matchedFiles: clampedPcm16AndRmsMetricsFiles },
      ],
      antiPatternGuard: {
        gate: "noUncheckedFloatToIntCastHygiene",
        label: "No unclamped raw float-to-i16 cast without .clamp(-1.0, 1.0)",
        violations: antiPatternViolations,
      },
      recommendations,
    };
    process.stdout.write(`${JSON.stringify(schemaReport, null, 2)}\n`);
    return;
  }

  const report = {
    skill: SKILL_SLUG,
    audioCargoManifestReady,
    targetFilesFound,
    sampleRateAndFrameDurationValidation,
    dcBlockingAndRingBackpressure,
    clampedPcm16AndRmsMetrics,
    noUncheckedFloatToIntCastHygiene,
    strictPassed,
    configsFound,
    targetFileCount: targetFiles.length,
    recommendations,
  };

  if (opts.json) {
    process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  } else {
    emitHuman(
      `[${SKILL_SLUG}] audioCargoManifestReady=${audioCargoManifestReady} targetFilesFound=${targetFilesFound} sampleRateAndFrameDurationValidation=${sampleRateAndFrameDurationValidation} dcBlockingAndRingBackpressure=${dcBlockingAndRingBackpressure} clampedPcm16AndRmsMetrics=${clampedPcm16AndRmsMetrics} noUncheckedFloatToIntCastHygiene=${noUncheckedFloatToIntCastHygiene} strictPassed=${strictPassed}`,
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
