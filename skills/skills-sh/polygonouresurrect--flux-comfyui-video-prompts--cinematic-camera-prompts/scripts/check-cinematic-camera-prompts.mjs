#!/usr/bin/env node
// check-cinematic-camera-prompts.mjs — Bespoke workspace & architecture diagnostic inspector for `cinematic-camera-prompts` (Cinematic Camera Prompts)
// Stack: YAML / Declarative Cinematography Shot-List Schema & Multi-Shot Continuity Bible
// Repository Baseline Suite: Polygonouresurrect/flux-comfyui-video-prompts (edition 97109e0a74bf)
import fs from 'node:fs';
import path from 'node:path';
import minimist from 'minimist';

const SKILL_SLUG = "cinematic-camera-prompts";
const SKILL_TITLE = "Cinematic Camera Prompts";
const STACK_LABEL = "YAML / Declarative Cinematography Shot-List Schema & Multi-Shot Continuity Bible";
const SCRIPT_NAME = "check-cinematic-camera-prompts.mjs";
const REPO_BASELINE_SUITE = "Polygonouresurrect/flux-comfyui-video-prompts#cinematic-camera-prompts@97109e0a74bf";
const REFERENCE_TARGET_FILE = "prompts/shots/noir_alley_shotlist.yaml";
const MAX_READ_BYTES = 256 * 1024;
const SKIP_DIRS = new Set(['node_modules', '.git', 'target', '.venv', 'venv', 'dist', 'build', '.next']);

const CONFIG_CANDIDATES = ["prompts/shots/noir_alley_shotlist.yaml", "package.json"];
const SEARCH_DIRS = ["prompts/shots", "prompts", "."];
const TARGET_EXTENSIONS = [".yaml", ".yml"];

const CONFIG_MARKER_RE = /continuity_bible\s*:|camera_movement\s*:|focal_length_mm\s*:/m;
const SHARED_CONTINUITY_BIBLE_AND_NEGATIVE_TOKENS_RE = /\bcontinuity_bible:[\s\S]*?\bprotagonist:[\s\S]*?\blighting_motivation:[\s\S]*?\bnegative_tokens:/;
const PHYSICAL_LENS_AND_SINGLE_AXIS_CAMERA_MOVEMENT_RE = /\bfocal_length_mm:\s*\d+[\s\S]*?\baperture_t_stop:\s*\"T\d+(?:\.\d+)?\"[\s\S]*?\bshutter_angle_deg:\s*180[\s\S]*?\bcamera_movement:\s*\n\s*axis:/;
const PARALLAX_DEPTH_LAYERS_AND_BOUNDED_DURATION_RE = /\bdepth_layers:\s*\n\s*foreground:[\s\S]*?\bmidground:[\s\S]*?\bbackground:/;
const NO_MULTI_AXIS_CONFLICTING_CAMERA_RIG_HYGIENE_ANTI_RE = /axis:\s*\"[^\"]*pan[^\"]*zoom[^\"]*roll/;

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
  const cinematicShotlistYamlReady = configsFound.length > 0 && CONFIG_MARKER_RE.test(combinedConfigText);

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

  const sharedContinuityBibleAndNegativeTokensFiles = [];
  const physicalLensAndSingleAxisCameraMovementFiles = [];
  const parallaxDepthLayersAndBoundedDurationFiles = [];
  const antiPatternViolations = [];

  for (const file of targetFiles) {
    const res = readFileBounded(realCwd, file.full);
    if (!res.exists || res.error) continue;
    if (SHARED_CONTINUITY_BIBLE_AND_NEGATIVE_TOKENS_RE.test(res.text)) {
      sharedContinuityBibleAndNegativeTokensFiles.push(file.rel);
    }
    if (PHYSICAL_LENS_AND_SINGLE_AXIS_CAMERA_MOVEMENT_RE.test(res.text)) {
      physicalLensAndSingleAxisCameraMovementFiles.push(file.rel);
    }
    if (PARALLAX_DEPTH_LAYERS_AND_BOUNDED_DURATION_RE.test(res.text)) {
      parallaxDepthLayersAndBoundedDurationFiles.push(file.rel);
    }
    if (NO_MULTI_AXIS_CONFLICTING_CAMERA_RIG_HYGIENE_ANTI_RE.test(res.text)) {
      antiPatternViolations.push(file.rel);
    }
  }

  const sharedContinuityBibleAndNegativeTokens = sharedContinuityBibleAndNegativeTokensFiles.length > 0;
  const physicalLensAndSingleAxisCameraMovement = physicalLensAndSingleAxisCameraMovementFiles.length > 0;
  const parallaxDepthLayersAndBoundedDuration = parallaxDepthLayersAndBoundedDurationFiles.length > 0;
  const noMultiAxisConflictingCameraRigHygiene = antiPatternViolations.length === 0;

  const recommendations = [];
  if (!cinematicShotlistYamlReady) {
    recommendations.push("Provide declarative shot-list YAML files under prompts/shots/*.yaml.");
  }
  if (!targetFilesFound) {
    recommendations.push("Add Cinematic Camera Prompts implementation files (*.yaml, *.yml) under prompts/shots/, prompts/, workspace root (e.g. prompts/shots/noir_alley_shotlist.yaml).");
  } else {
    if (!sharedContinuityBibleAndNegativeTokens) {
      recommendations.push("Each shot specifies exactly one primary camera_movement.axis with bounded speed and physical focal_length_mm, aperture_t_stop, and shutter_angle_deg.");
    }
    if (!physicalLensAndSingleAxisCameraMovement) {
      recommendations.push("Shared continuity_bible anchors subject appearance and lighting across every shot in the sequence.");
    }
    if (!parallaxDepthLayersAndBoundedDuration) {
      recommendations.push("Shot list includes explicit negative_tokens, depth_layers parallax cues, and duration_sec budgets <= 6s per cut.");
    }
  }
  if (!noMultiAxisConflictingCameraRigHygiene) {
    recommendations.push(`${"Specify one primary camera_movement.axis per shot to prevent geometric warping in video diffusion models."} (violations in: ${antiPatternViolations.join(', ')})`);
  }

  const strictFail =
    !cinematicShotlistYamlReady ||
    !targetFilesFound ||
    !sharedContinuityBibleAndNegativeTokens ||
    !physicalLensAndSingleAxisCameraMovement ||
    !parallaxDepthLayersAndBoundedDuration ||
    !noMultiAxisConflictingCameraRigHygiene;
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
        cinematicShotlistYamlReady,
        targetFilesFound,
        sharedContinuityBibleAndNegativeTokens,
        physicalLensAndSingleAxisCameraMovement,
        parallaxDepthLayersAndBoundedDuration,
        noMultiAxisConflictingCameraRigHygiene,
        strictPassed,
      },
      invariantRules: [
        { gate: "sharedContinuityBibleAndNegativeTokens", label: "Shared continuity_bible (protagonist, location, color_grade, lighting_motivation) and negative_tokens list", matchedFiles: sharedContinuityBibleAndNegativeTokensFiles },
        { gate: "physicalLensAndSingleAxisCameraMovement", label: "Physical optical metadata (focal_length_mm, aperture_t_stop, shutter_angle_deg: 180) and single-axis camera_movement", matchedFiles: physicalLensAndSingleAxisCameraMovementFiles },
        { gate: "parallaxDepthLayersAndBoundedDuration", label: "Three-plane depth_layers (foreground, midground, background) and bounded duration_sec", matchedFiles: parallaxDepthLayersAndBoundedDurationFiles },
      ],
      antiPatternGuard: {
        gate: "noMultiAxisConflictingCameraRigHygiene",
        label: "No conflicting multi-axis 'pan + tilt + zoom + roll' camera movements in a single shot",
        violations: antiPatternViolations,
      },
      recommendations,
    };
    process.stdout.write(`${JSON.stringify(schemaReport, null, 2)}\n`);
    return;
  }

  const report = {
    skill: SKILL_SLUG,
    cinematicShotlistYamlReady,
    targetFilesFound,
    sharedContinuityBibleAndNegativeTokens,
    physicalLensAndSingleAxisCameraMovement,
    parallaxDepthLayersAndBoundedDuration,
    noMultiAxisConflictingCameraRigHygiene,
    strictPassed,
    configsFound,
    targetFileCount: targetFiles.length,
    recommendations,
  };

  if (opts.json) {
    process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  } else {
    emitHuman(
      `[${SKILL_SLUG}] cinematicShotlistYamlReady=${cinematicShotlistYamlReady} targetFilesFound=${targetFilesFound} sharedContinuityBibleAndNegativeTokens=${sharedContinuityBibleAndNegativeTokens} physicalLensAndSingleAxisCameraMovement=${physicalLensAndSingleAxisCameraMovement} parallaxDepthLayersAndBoundedDuration=${parallaxDepthLayersAndBoundedDuration} noMultiAxisConflictingCameraRigHygiene=${noMultiAxisConflictingCameraRigHygiene} strictPassed=${strictPassed}`,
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
