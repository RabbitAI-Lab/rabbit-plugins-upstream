#!/usr/bin/env node
// check-xtts-v2-tts.mjs — Bespoke workspace & architecture diagnostic inspector for `xtts-v2-tts` (XTTS-v2 TTS)
// Stack: Python / Coqui XTTS-v2 Conditioning Latent Cache, Sentence Chunking & 24 kHz PCM
// Repository Baseline Suite: WaveMidwifeReactor/xtts-whisper-podcast-kit (edition 05ec717a214b)
import fs from 'node:fs';
import path from 'node:path';
import minimist from 'minimist';

const SKILL_SLUG = "xtts-v2-tts";
const SKILL_TITLE = "XTTS-v2 TTS";
const STACK_LABEL = "Python / Coqui XTTS-v2 Conditioning Latent Cache, Sentence Chunking & 24 kHz PCM";
const SCRIPT_NAME = "check-xtts-v2-tts.mjs";
const REPO_BASELINE_SUITE = "WaveMidwifeReactor/xtts-whisper-podcast-kit#xtts-v2-tts@05ec717a214b";
const REFERENCE_TARGET_FILE = "src/speech/xtts_v2_synthesizer.py";
const MAX_READ_BYTES = 256 * 1024;
const SKIP_DIRS = new Set(['node_modules', '.git', 'target', '.venv', 'venv', 'dist', 'build', '.next']);

const CONFIG_CANDIDATES = ["pyproject.toml", "requirements.txt"];
const SEARCH_DIRS = ["src/speech", "src", "app"];
const TARGET_EXTENSIONS = [".py"];

const CONFIG_MARKER_RE = /\bTTS\b|\btorch\b|requires-python/m;
const SHA256_SPEAKER_LATENT_CACHE_RE = /\bhashlib\.sha256\s*\(\s*reference_wav\.read_bytes\s*\(\s*\)\s*\)[\s\S]*?\bget_conditioning_latents\b[\s\S]*?\bSpeakerLatents\b/;
const PUNCTUATION_AWARE230_CHAR_CHUNKER_RE = /\bMAX_CHUNK_CHARS\s*=\s*230\b[\s\S]*?\bdef\s+chunk_tts_text\b[\s\S]*?\bSUPPORTED_LANGUAGES\b/;
const NATIVE24K_HZ_PAUSE_STITCHING_AND_PENALTIES_RE = /\bSAMPLE_RATE_HZ\s*=\s*24000\b[\s\S]*?\btemperature\s*=\s*0\.65\s*,\s*repetition_penalty\s*=\s*5\.0\b/;
const NO_OVERSIZED_XTTS_CHUNK_CHARS_HYGIENE_ANTI_RE = /\bMAX_CHUNK_CHARS\s*=\s*(?:2[6-9]\d|[3-9]\d{2,})\b/;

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
  const xttsV2PyprojectReady = configsFound.length > 0 && CONFIG_MARKER_RE.test(combinedConfigText);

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

  const sha256SpeakerLatentCacheFiles = [];
  const punctuationAware230CharChunkerFiles = [];
  const native24kHzPauseStitchingAndPenaltiesFiles = [];
  const antiPatternViolations = [];

  for (const file of targetFiles) {
    const res = readFileBounded(realCwd, file.full);
    if (!res.exists || res.error) continue;
    if (SHA256_SPEAKER_LATENT_CACHE_RE.test(res.text)) {
      sha256SpeakerLatentCacheFiles.push(file.rel);
    }
    if (PUNCTUATION_AWARE230_CHAR_CHUNKER_RE.test(res.text)) {
      punctuationAware230CharChunkerFiles.push(file.rel);
    }
    if (NATIVE24K_HZ_PAUSE_STITCHING_AND_PENALTIES_RE.test(res.text)) {
      native24kHzPauseStitchingAndPenaltiesFiles.push(file.rel);
    }
    if (NO_OVERSIZED_XTTS_CHUNK_CHARS_HYGIENE_ANTI_RE.test(res.text)) {
      antiPatternViolations.push(file.rel);
    }
  }

  const sha256SpeakerLatentCache = sha256SpeakerLatentCacheFiles.length > 0;
  const punctuationAware230CharChunker = punctuationAware230CharChunkerFiles.length > 0;
  const native24kHzPauseStitchingAndPenalties = native24kHzPauseStitchingAndPenaltiesFiles.length > 0;
  const noOversizedXttsChunkCharsHygiene = antiPatternViolations.length === 0;

  const recommendations = [];
  if (!xttsV2PyprojectReady) {
    recommendations.push("Declare TTS and torch in pyproject.toml with requires-python >= 3.12.");
  }
  if (!targetFilesFound) {
    recommendations.push("Add XTTS-v2 TTS implementation files (*.py) under src/speech/, src/, app/ (e.g. src/speech/xtts_v2_synthesizer.py).");
  } else {
    if (!sha256SpeakerLatentCache) {
      recommendations.push("Speaker conditioning latents (gpt_cond_latent, speaker_embedding) cache by reference WAV SHA-256 hash rather than recomputing per sentence.");
    }
    if (!punctuationAware230CharChunker) {
      recommendations.push("Text chunker splits narration strictly under MAX_CHUNK_CHARS (230) on sentence/word boundaries with ISO language validation.");
    }
    if (!native24kHzPauseStitchingAndPenalties) {
      recommendations.push("Chunk stitching runs at native 24000 Hz with deterministic inter-sentence pause padding and bounded decoding parameters (temperature=0.65, repetition_penalty=5.0).");
    }
  }
  if (!noOversizedXttsChunkCharsHygiene) {
    recommendations.push(`${"Keep MAX_CHUNK_CHARS <= 230 so XTTS-v2 never truncates or hallucinates on long sentences."} (violations in: ${antiPatternViolations.join(', ')})`);
  }

  const strictFail =
    !xttsV2PyprojectReady ||
    !targetFilesFound ||
    !sha256SpeakerLatentCache ||
    !punctuationAware230CharChunker ||
    !native24kHzPauseStitchingAndPenalties ||
    !noOversizedXttsChunkCharsHygiene;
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
        xttsV2PyprojectReady,
        targetFilesFound,
        sha256SpeakerLatentCache,
        punctuationAware230CharChunker,
        native24kHzPauseStitchingAndPenalties,
        noOversizedXttsChunkCharsHygiene,
        strictPassed,
      },
      invariantRules: [
        { gate: "sha256SpeakerLatentCache", label: "SHA-256 reference WAV caching of (gpt_cond_latent, speaker_embedding) via get_conditioning_latents", matchedFiles: sha256SpeakerLatentCacheFiles },
        { gate: "punctuationAware230CharChunker", label: "MAX_CHUNK_CHARS = 230 punctuation and word-boundary text chunker with SUPPORTED_LANGUAGES validation", matchedFiles: punctuationAware230CharChunkerFiles },
        { gate: "native24kHzPauseStitchingAndPenalties", label: "24000 Hz inter-sentence pause padding with temperature=0.65 and repetition_penalty=5.0", matchedFiles: native24kHzPauseStitchingAndPenaltiesFiles },
      ],
      antiPatternGuard: {
        gate: "noOversizedXttsChunkCharsHygiene",
        label: "No MAX_CHUNK_CHARS > 250 exceeding XTTS-v2's 400-token acoustic decoder limit",
        violations: antiPatternViolations,
      },
      recommendations,
    };
    process.stdout.write(`${JSON.stringify(schemaReport, null, 2)}\n`);
    return;
  }

  const report = {
    skill: SKILL_SLUG,
    xttsV2PyprojectReady,
    targetFilesFound,
    sha256SpeakerLatentCache,
    punctuationAware230CharChunker,
    native24kHzPauseStitchingAndPenalties,
    noOversizedXttsChunkCharsHygiene,
    strictPassed,
    configsFound,
    targetFileCount: targetFiles.length,
    recommendations,
  };

  if (opts.json) {
    process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  } else {
    emitHuman(
      `[${SKILL_SLUG}] xttsV2PyprojectReady=${xttsV2PyprojectReady} targetFilesFound=${targetFilesFound} sha256SpeakerLatentCache=${sha256SpeakerLatentCache} punctuationAware230CharChunker=${punctuationAware230CharChunker} native24kHzPauseStitchingAndPenalties=${native24kHzPauseStitchingAndPenalties} noOversizedXttsChunkCharsHygiene=${noOversizedXttsChunkCharsHygiene} strictPassed=${strictPassed}`,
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
