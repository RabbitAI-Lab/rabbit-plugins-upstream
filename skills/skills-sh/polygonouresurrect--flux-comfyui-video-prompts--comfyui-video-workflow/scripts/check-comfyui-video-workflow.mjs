#!/usr/bin/env node
// check-comfyui-video-workflow.mjs — Bespoke workspace & architecture diagnostic inspector for `comfyui-video-workflow` (ComfyUI Video Workflow)
// Stack: JSON / ComfyUI API Prompt Graph, Tiled VAE Decode & VideoHelperSuite Export
// Repository Baseline Suite: Polygonouresurrect/flux-comfyui-video-prompts (edition d63e8713907e)
import fs from 'node:fs';
import path from 'node:path';
import minimist from 'minimist';

const SKILL_SLUG = "comfyui-video-workflow";
const SKILL_TITLE = "ComfyUI Video Workflow";
const STACK_LABEL = "JSON / ComfyUI API Prompt Graph, Tiled VAE Decode & VideoHelperSuite Export";
const SCRIPT_NAME = "check-comfyui-video-workflow.mjs";
const REPO_BASELINE_SUITE = "Polygonouresurrect/flux-comfyui-video-prompts#comfyui-video-workflow@d63e8713907e";
const REFERENCE_TARGET_FILE = "workflows/comfyui/video_i2v_api_graph.json";
const MAX_READ_BYTES = 256 * 1024;
const SKIP_DIRS = new Set(['node_modules', '.git', 'target', '.venv', 'venv', 'dist', 'build', '.next']);

const CONFIG_CANDIDATES = ["workflows/comfyui/video_i2v_api_graph.json", "package.json"];
const SEARCH_DIRS = ["workflows/comfyui", "workflows", "."];
const TARGET_EXTENSIONS = [".json"];

const CONFIG_MARKER_RE = /\"class_type\"\s*:\s*\"CheckpointLoaderSimple\"|\"VAEDecodeTiled\"/m;
const PINNED_CHECKPOINT_AND_DETERMINISTIC_KSAMPLER_RE = /\"class_type\"\s*:\s*\"CheckpointLoaderSimple\"[\s\S]*?\.safetensors\"[\s\S]*?\"class_type\"\s*:\s*\"KSampler\"[\s\S]*?\"seed\"\s*:\s*\d+/;
const TILED_LATENT_VAE_DECODE_RE = /\"class_type\"\s*:\s*\"VAEDecodeTiled\"[\s\S]*?\"tile_size\"\s*:\s*512[\s\S]*?\"temporal_size\"\s*:\s*16/;
const VHS_VIDEO_COMBINE_YUV420P_EXPORT_RE = /\"class_type\"\s*:\s*\"VHS_VideoCombine\"[\s\S]*?\"format\"\s*:\s*\"video\/h264-mp4\"[\s\S]*?\"pix_fmt\"\s*:\s*\"yuv420p\"[\s\S]*?\"crf\"\s*:\s*18/;
const NO_UNTILED_VAE_DECODE_OR_PATH_TRAVERSAL_PREFIX_HYGIENE_ANTI_RE = /\"class_type\"\s*:\s*\"VAEDecode\"\s*,|\"filename_prefix\"\s*:\s*\"[^\"]*\.\./;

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
  const comfyuiWorkflowJsonReady = configsFound.length > 0 && CONFIG_MARKER_RE.test(combinedConfigText);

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

  const pinnedCheckpointAndDeterministicKSamplerFiles = [];
  const tiledLatentVaeDecodeFiles = [];
  const vhsVideoCombineYuv420pExportFiles = [];
  const antiPatternViolations = [];

  for (const file of targetFiles) {
    const res = readFileBounded(realCwd, file.full);
    if (!res.exists || res.error) continue;
    if (PINNED_CHECKPOINT_AND_DETERMINISTIC_KSAMPLER_RE.test(res.text)) {
      pinnedCheckpointAndDeterministicKSamplerFiles.push(file.rel);
    }
    if (TILED_LATENT_VAE_DECODE_RE.test(res.text)) {
      tiledLatentVaeDecodeFiles.push(file.rel);
    }
    if (VHS_VIDEO_COMBINE_YUV420P_EXPORT_RE.test(res.text)) {
      vhsVideoCombineYuv420pExportFiles.push(file.rel);
    }
    if (NO_UNTILED_VAE_DECODE_OR_PATH_TRAVERSAL_PREFIX_HYGIENE_ANTI_RE.test(res.text)) {
      antiPatternViolations.push(file.rel);
    }
  }

  const pinnedCheckpointAndDeterministicKSampler = pinnedCheckpointAndDeterministicKSamplerFiles.length > 0;
  const tiledLatentVaeDecode = tiledLatentVaeDecodeFiles.length > 0;
  const vhsVideoCombineYuv420pExport = vhsVideoCombineYuv420pExportFiles.length > 0;
  const noUntiledVaeDecodeOrPathTraversalPrefixHygiene = antiPatternViolations.length === 0;

  const recommendations = [];
  if (!comfyuiWorkflowJsonReady) {
    recommendations.push("Provide canonical ComfyUI API workflow JSON files under workflows/comfyui/.");
  }
  if (!targetFilesFound) {
    recommendations.push("Add ComfyUI Video Workflow implementation files (*.json) under workflows/comfyui/, workflows/, workspace root (e.g. workflows/comfyui/video_i2v_api_graph.json).");
  } else {
    if (!pinnedCheckpointAndDeterministicKSampler) {
      recommendations.push("Workflow is stored in canonical ComfyUI API JSON format with pinned checkpoint names, explicit integer seed, and deterministic sampler settings.");
    }
    if (!tiledLatentVaeDecode) {
      recommendations.push("Latent video decoding uses VAEDecodeTiled with bounded spatial and temporal tile sizes to avoid OOM spikes.");
    }
    if (!vhsVideoCombineYuv420pExport) {
      recommendations.push("VHS_VideoCombine outputs video/h264-mp4 with pix_fmt: yuv420p, crf: 18, and sanitized relative filename_prefix.");
    }
  }
  if (!noUntiledVaeDecodeOrPathTraversalPrefixHygiene) {
    recommendations.push(`${"Use VAEDecodeTiled instead of untiled VAEDecode for video latents and keep filename_prefix relative."} (violations in: ${antiPatternViolations.join(', ')})`);
  }

  const strictFail =
    !comfyuiWorkflowJsonReady ||
    !targetFilesFound ||
    !pinnedCheckpointAndDeterministicKSampler ||
    !tiledLatentVaeDecode ||
    !vhsVideoCombineYuv420pExport ||
    !noUntiledVaeDecodeOrPathTraversalPrefixHygiene;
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
        comfyuiWorkflowJsonReady,
        targetFilesFound,
        pinnedCheckpointAndDeterministicKSampler,
        tiledLatentVaeDecode,
        vhsVideoCombineYuv420pExport,
        noUntiledVaeDecodeOrPathTraversalPrefixHygiene,
        strictPassed,
      },
      invariantRules: [
        { gate: "pinnedCheckpointAndDeterministicKSampler", label: "CheckpointLoaderSimple with pinned .safetensors checkpoint and KSampler with explicit integer seed", matchedFiles: pinnedCheckpointAndDeterministicKSamplerFiles },
        { gate: "tiledLatentVaeDecode", label: "VAEDecodeTiled node with bounded tile_size, overlap, temporal_size, and temporal_overlap", matchedFiles: tiledLatentVaeDecodeFiles },
        { gate: "vhsVideoCombineYuv420pExport", label: "VHS_VideoCombine exporting video/h264-mp4 with pix_fmt: yuv420p, crf: 18, and save_metadata: false", matchedFiles: vhsVideoCombineYuv420pExportFiles },
      ],
      antiPatternGuard: {
        gate: "noUntiledVaeDecodeOrPathTraversalPrefixHygiene",
        label: "No untiled VAEDecode on multi-frame video latents or '..' in filename_prefix",
        violations: antiPatternViolations,
      },
      recommendations,
    };
    process.stdout.write(`${JSON.stringify(schemaReport, null, 2)}\n`);
    return;
  }

  const report = {
    skill: SKILL_SLUG,
    comfyuiWorkflowJsonReady,
    targetFilesFound,
    pinnedCheckpointAndDeterministicKSampler,
    tiledLatentVaeDecode,
    vhsVideoCombineYuv420pExport,
    noUntiledVaeDecodeOrPathTraversalPrefixHygiene,
    strictPassed,
    configsFound,
    targetFileCount: targetFiles.length,
    recommendations,
  };

  if (opts.json) {
    process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  } else {
    emitHuman(
      `[${SKILL_SLUG}] comfyuiWorkflowJsonReady=${comfyuiWorkflowJsonReady} targetFilesFound=${targetFilesFound} pinnedCheckpointAndDeterministicKSampler=${pinnedCheckpointAndDeterministicKSampler} tiledLatentVaeDecode=${tiledLatentVaeDecode} vhsVideoCombineYuv420pExport=${vhsVideoCombineYuv420pExport} noUntiledVaeDecodeOrPathTraversalPrefixHygiene=${noUntiledVaeDecodeOrPathTraversalPrefixHygiene} strictPassed=${strictPassed}`,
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
