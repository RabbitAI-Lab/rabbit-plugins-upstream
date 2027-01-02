#!/usr/bin/env node
// check-wan-2-1-video-gen.mjs — Bespoke workspace & architecture diagnostic inspector for `wan-2-1-video-gen` (Wan 2.1 Video Gen)
// Stack: Python / Diffusers WanPipeline, FP32 AutoencoderKLWan & Flow-Shift Scheduling
// Repository Baseline Suite: OhmStarfishRedeem/whisper-xtts-audio-stack (edition 7a40ddce2a8b)
import fs from 'node:fs';
import path from 'node:path';
import minimist from 'minimist';

const SKILL_SLUG = "wan-2-1-video-gen";
const SKILL_TITLE = "Wan 2.1 Video Gen";
const STACK_LABEL = "Python / Diffusers WanPipeline, FP32 AutoencoderKLWan & Flow-Shift Scheduling";
const SCRIPT_NAME = "check-wan-2-1-video-gen.mjs";
const REPO_BASELINE_SUITE = "OhmStarfishRedeem/whisper-xtts-audio-stack#wan-2-1-video-gen@7a40ddce2a8b";
const REFERENCE_TARGET_FILE = "src/diffusion/wan21_video_runner.py";
const MAX_READ_BYTES = 256 * 1024;
const SKIP_DIRS = new Set(['node_modules', '.git', 'target', '.venv', 'venv', 'dist', 'build', '.next']);

const CONFIG_CANDIDATES = ["pyproject.toml", "requirements.txt"];
const SEARCH_DIRS = ["src/diffusion", "src", "app"];
const TARGET_EXTENSIONS = [".py"];

const CONFIG_MARKER_RE = /\bdiffusers\b[\s\S]*?\btorch\b|\btorch\b[\s\S]*?\bdiffusers\b/m;
const FP32_AUTOENCODER_KL_WAN_AND_BF16_TRANSFORMER_RE = /\bAutoencoderKLWan\.from_pretrained\b[^)]*\btorch_dtype\s*=\s*torch\.float32\b[\s\S]*?\bWanPipeline\.from_pretrained\b[^)]*\btorch_dtype\s*=\s*torch\.bfloat16\b/;
const UNIPC_FLOW_PREDICTION_AND_RESOLUTION_FLOW_SHIFT_RE = /\bflow_shift\s*=\s*5\.0\s+if\s+height\s*>=\s*720\s+else\s+3\.0\b[\s\S]*?\bUniPCMultistepScheduler\.from_config\b[\s\S]*?prediction_type\s*=\s*\"flow_prediction\"/;
const WAN_FRAME4N_PLUS1_AND16_FPS_ATOMIC_EXPORT_RE = /\(\s*job\.num_frames\s*-\s*1\s*\)\s*%\s*4\s*!=\s*0[\s\S]*?\bexport_to_video\s*\(\s*output\s*,\s*str\s*\(\s*tmp_path\s*\)\s*,\s*fps\s*=\s*16\s*\)[\s\S]*?\bos\.replace\b/;
const NO_FP16_AUTOENCODER_KL_WAN_PRECISION_LOSS_HYGIENE_ANTI_RE = /AutoencoderKLWan\.from_pretrained\([^)]*torch_dtype\s*=\s*torch\.(?:float16|bfloat16)\b/;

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
  const wan21DiffusersPyprojectReady = configsFound.length > 0 && CONFIG_MARKER_RE.test(combinedConfigText);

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

  const fp32AutoencoderKlWanAndBf16TransformerFiles = [];
  const unipcFlowPredictionAndResolutionFlowShiftFiles = [];
  const wanFrame4nPlus1And16FpsAtomicExportFiles = [];
  const antiPatternViolations = [];

  for (const file of targetFiles) {
    const res = readFileBounded(realCwd, file.full);
    if (!res.exists || res.error) continue;
    if (FP32_AUTOENCODER_KL_WAN_AND_BF16_TRANSFORMER_RE.test(res.text)) {
      fp32AutoencoderKlWanAndBf16TransformerFiles.push(file.rel);
    }
    if (UNIPC_FLOW_PREDICTION_AND_RESOLUTION_FLOW_SHIFT_RE.test(res.text)) {
      unipcFlowPredictionAndResolutionFlowShiftFiles.push(file.rel);
    }
    if (WAN_FRAME4N_PLUS1_AND16_FPS_ATOMIC_EXPORT_RE.test(res.text)) {
      wanFrame4nPlus1And16FpsAtomicExportFiles.push(file.rel);
    }
    if (NO_FP16_AUTOENCODER_KL_WAN_PRECISION_LOSS_HYGIENE_ANTI_RE.test(res.text)) {
      antiPatternViolations.push(file.rel);
    }
  }

  const fp32AutoencoderKlWanAndBf16Transformer = fp32AutoencoderKlWanAndBf16TransformerFiles.length > 0;
  const unipcFlowPredictionAndResolutionFlowShift = unipcFlowPredictionAndResolutionFlowShiftFiles.length > 0;
  const wanFrame4nPlus1And16FpsAtomicExport = wanFrame4nPlus1And16FpsAtomicExportFiles.length > 0;
  const noFp16AutoencoderKlWanPrecisionLossHygiene = antiPatternViolations.length === 0;

  const recommendations = [];
  if (!wan21DiffusersPyprojectReady) {
    recommendations.push("Declare torch and diffusers in pyproject.toml for Wan 2.1 video generation.");
  }
  if (!targetFilesFound) {
    recommendations.push("Add Wan 2.1 Video Gen implementation files (*.py) under src/diffusion/, src/, app/ (e.g. src/diffusion/wan21_video_runner.py).");
  } else {
    if (!fp32AutoencoderKlWanAndBf16Transformer) {
      recommendations.push("AutoencoderKLWan loads strictly in torch.float32 while the main transformer uses torch.bfloat16.");
    }
    if (!unipcFlowPredictionAndResolutionFlowShift) {
      recommendations.push("UniPCMultistepScheduler sets prediction_type='flow_prediction' with flow_shift=3.0 (480p) or 5.0 (720p).");
    }
    if (!wanFrame4nPlus1And16FpsAtomicExport) {
      recommendations.push("Job validator rejects non-4n + 1 frame counts and non-multiple-of-16 dimensions prior to GPU inference.");
    }
  }
  if (!noFp16AutoencoderKlWanPrecisionLossHygiene) {
    recommendations.push(`${"Always load AutoencoderKLWan in torch.float32 to prevent 3D causal VAE color and flicker artifacts."} (violations in: ${antiPatternViolations.join(', ')})`);
  }

  const strictFail =
    !wan21DiffusersPyprojectReady ||
    !targetFilesFound ||
    !fp32AutoencoderKlWanAndBf16Transformer ||
    !unipcFlowPredictionAndResolutionFlowShift ||
    !wanFrame4nPlus1And16FpsAtomicExport ||
    !noFp16AutoencoderKlWanPrecisionLossHygiene;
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
        wan21DiffusersPyprojectReady,
        targetFilesFound,
        fp32AutoencoderKlWanAndBf16Transformer,
        unipcFlowPredictionAndResolutionFlowShift,
        wanFrame4nPlus1And16FpsAtomicExport,
        noFp16AutoencoderKlWanPrecisionLossHygiene,
        strictPassed,
      },
      invariantRules: [
        { gate: "fp32AutoencoderKlWanAndBf16Transformer", label: "AutoencoderKLWan loaded in torch.float32 paired with WanPipeline in torch.bfloat16", matchedFiles: fp32AutoencoderKlWanAndBf16TransformerFiles },
        { gate: "unipcFlowPredictionAndResolutionFlowShift", label: "UniPCMultistepScheduler with prediction_type='flow_prediction' and resolution-matched flow_shift (5.0 vs 3.0)", matchedFiles: unipcFlowPredictionAndResolutionFlowShiftFiles },
        { gate: "wanFrame4nPlus1And16FpsAtomicExport", label: "(job.num_frames - 1) % 4 == 0 check, torch.inference_mode(), and 16 FPS atomic os.replace export", matchedFiles: wanFrame4nPlus1And16FpsAtomicExportFiles },
      ],
      antiPatternGuard: {
        gate: "noFp16AutoencoderKlWanPrecisionLossHygiene",
        label: "No torch.float16 or torch.bfloat16 on AutoencoderKLWan (causes 3D causal VAE decoding artifacts)",
        violations: antiPatternViolations,
      },
      recommendations,
    };
    process.stdout.write(`${JSON.stringify(schemaReport, null, 2)}\n`);
    return;
  }

  const report = {
    skill: SKILL_SLUG,
    wan21DiffusersPyprojectReady,
    targetFilesFound,
    fp32AutoencoderKlWanAndBf16Transformer,
    unipcFlowPredictionAndResolutionFlowShift,
    wanFrame4nPlus1And16FpsAtomicExport,
    noFp16AutoencoderKlWanPrecisionLossHygiene,
    strictPassed,
    configsFound,
    targetFileCount: targetFiles.length,
    recommendations,
  };

  if (opts.json) {
    process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  } else {
    emitHuman(
      `[${SKILL_SLUG}] wan21DiffusersPyprojectReady=${wan21DiffusersPyprojectReady} targetFilesFound=${targetFilesFound} fp32AutoencoderKlWanAndBf16Transformer=${fp32AutoencoderKlWanAndBf16Transformer} unipcFlowPredictionAndResolutionFlowShift=${unipcFlowPredictionAndResolutionFlowShift} wanFrame4nPlus1And16FpsAtomicExport=${wanFrame4nPlus1And16FpsAtomicExport} noFp16AutoencoderKlWanPrecisionLossHygiene=${noFp16AutoencoderKlWanPrecisionLossHygiene} strictPassed=${strictPassed}`,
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
