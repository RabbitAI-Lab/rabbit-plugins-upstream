#!/usr/bin/env node
// check-deep-learning.mjs — Bespoke workspace & architecture diagnostic inspector for `deep-learning` (Deep Learning)
// Stack: Python / PyTorch 2 AMP (bfloat16/fp16), AdamW Decay Split, Grad Clipping & Atomic Checkpoints
// Repository Baseline Suite: DetectiveMound86/pandas-numpy-ml-pipelines (edition 2ff88170bdc4)
import fs from 'node:fs';
import path from 'node:path';
import minimist from 'minimist';

const SKILL_SLUG = "deep-learning";
const SKILL_TITLE = "Deep Learning";
const STACK_LABEL = "Python / PyTorch 2 AMP (bfloat16/fp16), AdamW Decay Split, Grad Clipping & Atomic Checkpoints";
const SCRIPT_NAME = "check-deep-learning.mjs";
const REPO_BASELINE_SUITE = "DetectiveMound86/pandas-numpy-ml-pipelines#deep-learning@2ff88170bdc4";
const REFERENCE_TARGET_FILE = "src/training/train_step.py";
const MAX_READ_BYTES = 256 * 1024;
const SKIP_DIRS = new Set(['node_modules', '.git', 'target', '.venv', 'venv', 'dist', 'build', '.next']);

const CONFIG_CANDIDATES = ["pyproject.toml", "requirements.txt"];
const SEARCH_DIRS = ["src/training", "src", "app"];
const TARGET_EXTENSIONS = [".py"];

const CONFIG_MARKER_RE = /\btorch\b/m;
const ADAMW_BIAS_AND_NORM_WEIGHT_DECAY_SPLIT_RE = /\bdef\s+build_adamw\b[\s\S]*?param\.ndim\s*<\s*2\s+or\s+name\.endswith\s*\(\s*\"\.bias\"\s*\)\s+or\s+\"norm\"\s+in\s+name\.lower\s*\(\s*\)[\s\S]*?\"weight_decay\"\s*:\s*0\.0/;
const AMP_AUTOCAST_FINITE_LOSS_AND_UNSCALE_BEFORE_CLIP_RE = /\boptimizer\.zero_grad\s*\(\s*set_to_none\s*=\s*True\s*\)[\s\S]*?\btorch\.amp\.autocast\b[\s\S]*?\btorch\.isfinite\s*\(\s*loss\s*\)[\s\S]*?\bscaler\.unscale_\s*\(\s*optimizer\s*\)[\s\S]*?\bclip_grad_norm_\b/;
const ATOMIC_TMP_CHECKPOINT_SAVE_RE = /\bdef\s+save_checkpoint_atomic\b[\s\S]*?\btorch\.save\s*\(\s*payload\s*,\s*tmp_path\s*\)[\s\S]*?\btmp_path\.replace\s*\(\s*path\s*\)/;
const NO_CLIP_GRAD_BEFORE_UNSCALE_IN_AMP_HYGIENE_ANTI_RE = /clip_grad_norm_[^\n]*\n\s*scaler\.unscale_/;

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
  const pytorchTrainingPyprojectReady = configsFound.length > 0 && CONFIG_MARKER_RE.test(combinedConfigText);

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

  const adamwBiasAndNormWeightDecaySplitFiles = [];
  const ampAutocastFiniteLossAndUnscaleBeforeClipFiles = [];
  const atomicTmpCheckpointSaveFiles = [];
  const antiPatternViolations = [];

  for (const file of targetFiles) {
    const res = readFileBounded(realCwd, file.full);
    if (!res.exists || res.error) continue;
    if (ADAMW_BIAS_AND_NORM_WEIGHT_DECAY_SPLIT_RE.test(res.text)) {
      adamwBiasAndNormWeightDecaySplitFiles.push(file.rel);
    }
    if (AMP_AUTOCAST_FINITE_LOSS_AND_UNSCALE_BEFORE_CLIP_RE.test(res.text)) {
      ampAutocastFiniteLossAndUnscaleBeforeClipFiles.push(file.rel);
    }
    if (ATOMIC_TMP_CHECKPOINT_SAVE_RE.test(res.text)) {
      atomicTmpCheckpointSaveFiles.push(file.rel);
    }
    if (NO_CLIP_GRAD_BEFORE_UNSCALE_IN_AMP_HYGIENE_ANTI_RE.test(res.text)) {
      antiPatternViolations.push(file.rel);
    }
  }

  const adamwBiasAndNormWeightDecaySplit = adamwBiasAndNormWeightDecaySplitFiles.length > 0;
  const ampAutocastFiniteLossAndUnscaleBeforeClip = ampAutocastFiniteLossAndUnscaleBeforeClipFiles.length > 0;
  const atomicTmpCheckpointSave = atomicTmpCheckpointSaveFiles.length > 0;
  const noClipGradBeforeUnscaleInAmpHygiene = antiPatternViolations.length === 0;

  const recommendations = [];
  if (!pytorchTrainingPyprojectReady) {
    recommendations.push("Declare torch>=2.5 in pyproject.toml with requires-python >= 3.12.");
  }
  if (!targetFilesFound) {
    recommendations.push("Add Deep Learning implementation files (*.py) under src/training/, src/, app/ (e.g. src/training/train_step.py).");
  } else {
    if (!adamwBiasAndNormWeightDecaySplit) {
      recommendations.push("build_adamw excludes biases and 1D normalization weights from weight_decay (0.0).");
    }
    if (!ampAutocastFiniteLossAndUnscaleBeforeClip) {
      recommendations.push("Training loop runs torch.amp.autocast paired with GradScaler, calling scaler.unscale_(optimizer) before clip_grad_norm_.");
    }
    if (!atomicTmpCheckpointSave) {
      recommendations.push("Every microbatch checks torch.isfinite(loss) before backward accumulation and clears grads via optimizer.zero_grad(set_to_none=True).");
    }
  }
  if (!noClipGradBeforeUnscaleInAmpHygiene) {
    recommendations.push(`${"Always call scaler.unscale_(optimizer) BEFORE torch.nn.utils.clip_grad_norm_."} (violations in: ${antiPatternViolations.join(', ')})`);
  }

  const strictFail =
    !pytorchTrainingPyprojectReady ||
    !targetFilesFound ||
    !adamwBiasAndNormWeightDecaySplit ||
    !ampAutocastFiniteLossAndUnscaleBeforeClip ||
    !atomicTmpCheckpointSave ||
    !noClipGradBeforeUnscaleInAmpHygiene;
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
        pytorchTrainingPyprojectReady,
        targetFilesFound,
        adamwBiasAndNormWeightDecaySplit,
        ampAutocastFiniteLossAndUnscaleBeforeClip,
        atomicTmpCheckpointSave,
        noClipGradBeforeUnscaleInAmpHygiene,
        strictPassed,
      },
      invariantRules: [
        { gate: "adamwBiasAndNormWeightDecaySplit", label: "build_adamw separating 1D/bias/norm parameters into weight_decay: 0.0 parameter group", matchedFiles: adamwBiasAndNormWeightDecaySplitFiles },
        { gate: "ampAutocastFiniteLossAndUnscaleBeforeClip", label: "torch.amp.autocast, torch.isfinite(loss) guard, scaler.unscale_(optimizer) BEFORE clip_grad_norm_, and zero_grad(set_to_none=True)", matchedFiles: ampAutocastFiniteLossAndUnscaleBeforeClipFiles },
        { gate: "atomicTmpCheckpointSave", label: "save_checkpoint_atomic writing to .tmp suffix and promoting via tmp_path.replace(path)", matchedFiles: atomicTmpCheckpointSaveFiles },
      ],
      antiPatternGuard: {
        gate: "noClipGradBeforeUnscaleInAmpHygiene",
        label: "No clip_grad_norm_ called before scaler.unscale_(optimizer) in AMP training loops",
        violations: antiPatternViolations,
      },
      recommendations,
    };
    process.stdout.write(`${JSON.stringify(schemaReport, null, 2)}\n`);
    return;
  }

  const report = {
    skill: SKILL_SLUG,
    pytorchTrainingPyprojectReady,
    targetFilesFound,
    adamwBiasAndNormWeightDecaySplit,
    ampAutocastFiniteLossAndUnscaleBeforeClip,
    atomicTmpCheckpointSave,
    noClipGradBeforeUnscaleInAmpHygiene,
    strictPassed,
    configsFound,
    targetFileCount: targetFiles.length,
    recommendations,
  };

  if (opts.json) {
    process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  } else {
    emitHuman(
      `[${SKILL_SLUG}] pytorchTrainingPyprojectReady=${pytorchTrainingPyprojectReady} targetFilesFound=${targetFilesFound} adamwBiasAndNormWeightDecaySplit=${adamwBiasAndNormWeightDecaySplit} ampAutocastFiniteLossAndUnscaleBeforeClip=${ampAutocastFiniteLossAndUnscaleBeforeClip} atomicTmpCheckpointSave=${atomicTmpCheckpointSave} noClipGradBeforeUnscaleInAmpHygiene=${noClipGradBeforeUnscaleInAmpHygiene} strictPassed=${strictPassed}`,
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
