#!/usr/bin/env node
// check-cogvideox-inference.mjs — Bespoke workspace & architecture diagnostic inspector for `cogvideox-inference` (CogVideoX Inference)
// Stack: Python / Diffusers CogVideoXPipeline, 3D-VAE Slicing & CPU Offload
// Repository Baseline Suite: WaveMidwifeReactor/xtts-whisper-podcast-kit (edition b69952b1078b)
import fs from 'node:fs';
import path from 'node:path';
import minimist from 'minimist';

const SKILL_SLUG = "cogvideox-inference";
const SKILL_TITLE = "CogVideoX Inference";
const STACK_LABEL = "Python / Diffusers CogVideoXPipeline, 3D-VAE Slicing & CPU Offload";
const SCRIPT_NAME = "check-cogvideox-inference.mjs";
const REPO_BASELINE_SUITE = "WaveMidwifeReactor/xtts-whisper-podcast-kit#cogvideox-inference@b69952b1078b";
const REFERENCE_TARGET_FILE = "src/diffusion/cogvideox_worker.py";
const MAX_READ_BYTES = 256 * 1024;
const SKIP_DIRS = new Set(['node_modules', '.git', 'target', '.venv', 'venv', 'dist', 'build', '.next']);

const CONFIG_CANDIDATES = ["pyproject.toml", "requirements.txt"];
const SEARCH_DIRS = ["src/diffusion", "src", "app"];
const TARGET_EXTENSIONS = [".py"];

const CONFIG_MARKER_RE = /\bdiffusers\b[\s\S]*?\btorch\b|\btorch\b[\s\S]*?\bdiffusers\b/m;
const DPM_TRAILING_SCHEDULER_AND3D_VAE_TILING_RE = /\bCogVideoXDPMScheduler\.from_config\b[\s\S]*?timestep_spacing\s*=\s*\"trailing\"[\s\S]*?\benable_model_cpu_offload\s*\(\s*\)[\s\S]*?\bvae\.enable_slicing\s*\(\s*\)[\s\S]*?\bvae\.enable_tiling\s*\(\s*\)/;
const FRAME_COUNT4K_PLUS1_AND_MOD16_GUARD_RE = /\(\s*req\.num_frames\s*-\s*1\s*\)\s*%\s*4\s*!=\s*0[\s\S]*?req\.width\s*%\s*16\s*!=\s*0/;
const INFERENCE_MODE_DYNAMIC_CFG_AND_ATOMIC_EXPORT_RE = /\btorch\.inference_mode\s*\(\s*\)[\s\S]*?\buse_dynamic_cfg\s*=\s*True\b[\s\S]*?\bexport_to_video\b[\s\S]*?\bos\.replace\b/;
const NO_UNTILED_COG_VIDEO_XVAE_OR_TRUST_REMOTE_CODE_HYGIENE_ANTI_RE = /\btrust_remote_code\s*=\s*True\b/;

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
  const cogvideoxDiffusersPyprojectReady = configsFound.length > 0 && CONFIG_MARKER_RE.test(combinedConfigText);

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

  const dpmTrailingSchedulerAnd3dVaeTilingFiles = [];
  const frameCount4kPlus1AndMod16GuardFiles = [];
  const inferenceModeDynamicCfgAndAtomicExportFiles = [];
  const antiPatternViolations = [];

  for (const file of targetFiles) {
    const res = readFileBounded(realCwd, file.full);
    if (!res.exists || res.error) continue;
    if (DPM_TRAILING_SCHEDULER_AND3D_VAE_TILING_RE.test(res.text)) {
      dpmTrailingSchedulerAnd3dVaeTilingFiles.push(file.rel);
    }
    if (FRAME_COUNT4K_PLUS1_AND_MOD16_GUARD_RE.test(res.text)) {
      frameCount4kPlus1AndMod16GuardFiles.push(file.rel);
    }
    if (INFERENCE_MODE_DYNAMIC_CFG_AND_ATOMIC_EXPORT_RE.test(res.text)) {
      inferenceModeDynamicCfgAndAtomicExportFiles.push(file.rel);
    }
    if (NO_UNTILED_COG_VIDEO_XVAE_OR_TRUST_REMOTE_CODE_HYGIENE_ANTI_RE.test(res.text)) {
      antiPatternViolations.push(file.rel);
    }
  }

  const dpmTrailingSchedulerAnd3dVaeTiling = dpmTrailingSchedulerAnd3dVaeTilingFiles.length > 0;
  const frameCount4kPlus1AndMod16Guard = frameCount4kPlus1AndMod16GuardFiles.length > 0;
  const inferenceModeDynamicCfgAndAtomicExport = inferenceModeDynamicCfgAndAtomicExportFiles.length > 0;
  const noUntiledCogVideoXVaeOrTrustRemoteCodeHygiene = antiPatternViolations.length === 0;

  const recommendations = [];
  if (!cogvideoxDiffusersPyprojectReady) {
    recommendations.push("Declare torch and diffusers in pyproject.toml for CogVideoX inference.");
  }
  if (!targetFilesFound) {
    recommendations.push("Add CogVideoX Inference implementation files (*.py) under src/diffusion/, src/, app/ (e.g. src/diffusion/cogvideox_worker.py).");
  } else {
    if (!dpmTrailingSchedulerAnd3dVaeTiling) {
      recommendations.push("num_frames strictly validates (num_frames - 1) % 4 == 0 and spatial dimensions validate multiples of 16.");
    }
    if (!frameCount4kPlus1AndMod16Guard) {
      recommendations.push("Pipeline configures CogVideoXDPMScheduler(..., timestep_spacing='trailing'), enable_model_cpu_offload(), vae.enable_slicing(), and vae.enable_tiling().");
    }
    if (!inferenceModeDynamicCfgAndAtomicExport) {
      recommendations.push("Inference executes under torch.inference_mode() with a seeded torch.Generator and atomic os.replace MP4 write.");
    }
  }
  if (!noUntiledCogVideoXVaeOrTrustRemoteCodeHygiene) {
    recommendations.push(`${"Keep trust_remote_code=False and always enable 3D-VAE slicing and tiling on CogVideoXPipeline."} (violations in: ${antiPatternViolations.join(', ')})`);
  }

  const strictFail =
    !cogvideoxDiffusersPyprojectReady ||
    !targetFilesFound ||
    !dpmTrailingSchedulerAnd3dVaeTiling ||
    !frameCount4kPlus1AndMod16Guard ||
    !inferenceModeDynamicCfgAndAtomicExport ||
    !noUntiledCogVideoXVaeOrTrustRemoteCodeHygiene;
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
        cogvideoxDiffusersPyprojectReady,
        targetFilesFound,
        dpmTrailingSchedulerAnd3dVaeTiling,
        frameCount4kPlus1AndMod16Guard,
        inferenceModeDynamicCfgAndAtomicExport,
        noUntiledCogVideoXVaeOrTrustRemoteCodeHygiene,
        strictPassed,
      },
      invariantRules: [
        { gate: "dpmTrailingSchedulerAnd3dVaeTiling", label: "CogVideoXDPMScheduler(timestep_spacing='trailing'), enable_model_cpu_offload(), vae.enable_slicing(), and vae.enable_tiling()", matchedFiles: dpmTrailingSchedulerAnd3dVaeTilingFiles },
        { gate: "frameCount4kPlus1AndMod16Guard", label: "Strict validation that (req.num_frames - 1) % 4 == 0 and width/height % 16 == 0", matchedFiles: frameCount4kPlus1AndMod16GuardFiles },
        { gate: "inferenceModeDynamicCfgAndAtomicExport", label: "torch.inference_mode() with use_dynamic_cfg=True, export_to_video, and atomic os.replace", matchedFiles: inferenceModeDynamicCfgAndAtomicExportFiles },
      ],
      antiPatternGuard: {
        gate: "noUntiledCogVideoXVaeOrTrustRemoteCodeHygiene",
        label: "No trust_remote_code=True in CogVideoX pipeline initialization",
        violations: antiPatternViolations,
      },
      recommendations,
    };
    process.stdout.write(`${JSON.stringify(schemaReport, null, 2)}\n`);
    return;
  }

  const report = {
    skill: SKILL_SLUG,
    cogvideoxDiffusersPyprojectReady,
    targetFilesFound,
    dpmTrailingSchedulerAnd3dVaeTiling,
    frameCount4kPlus1AndMod16Guard,
    inferenceModeDynamicCfgAndAtomicExport,
    noUntiledCogVideoXVaeOrTrustRemoteCodeHygiene,
    strictPassed,
    configsFound,
    targetFileCount: targetFiles.length,
    recommendations,
  };

  if (opts.json) {
    process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  } else {
    emitHuman(
      `[${SKILL_SLUG}] cogvideoxDiffusersPyprojectReady=${cogvideoxDiffusersPyprojectReady} targetFilesFound=${targetFilesFound} dpmTrailingSchedulerAnd3dVaeTiling=${dpmTrailingSchedulerAnd3dVaeTiling} frameCount4kPlus1AndMod16Guard=${frameCount4kPlus1AndMod16Guard} inferenceModeDynamicCfgAndAtomicExport=${inferenceModeDynamicCfgAndAtomicExport} noUntiledCogVideoXVaeOrTrustRemoteCodeHygiene=${noUntiledCogVideoXVaeOrTrustRemoteCodeHygiene} strictPassed=${strictPassed}`,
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
