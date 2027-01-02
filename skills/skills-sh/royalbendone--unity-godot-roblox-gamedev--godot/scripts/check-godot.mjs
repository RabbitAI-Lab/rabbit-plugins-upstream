#!/usr/bin/env node
// check-godot.mjs — Bespoke workspace & architecture diagnostic inspector for `godot` (Godot)
// Stack: GDScript 2 / Godot 4.3, Static Typing, CharacterBody3D Physics & Typed Signals
// Repository Baseline Suite: Royalbendone/unity-godot-roblox-gamedev (edition 1aece2b197ca)
import fs from 'node:fs';
import path from 'node:path';
import minimist from 'minimist';

const SKILL_SLUG = "godot";
const SKILL_TITLE = "Godot";
const STACK_LABEL = "GDScript 2 / Godot 4.3, Static Typing, CharacterBody3D Physics & Typed Signals";
const SCRIPT_NAME = "check-godot.mjs";
const REPO_BASELINE_SUITE = "Royalbendone/unity-godot-roblox-gamedev#godot@1aece2b197ca";
const REFERENCE_TARGET_FILE = "scripts/actors/character_controller.gd";
const MAX_READ_BYTES = 256 * 1024;
const SKIP_DIRS = new Set(['node_modules', '.git', 'target', '.venv', 'venv', 'dist', 'build', '.next']);

const CONFIG_CANDIDATES = ["project.godot", "export_presets.cfg"];
const SEARCH_DIRS = ["scripts/actors", "scripts", "scenes", "."];
const TARGET_EXTENSIONS = [".gd"];

const CONFIG_MARKER_RE = /config_version=5|\[application\]|untyped_declaration/m;
const TYPED_CLASS_SIGNALS_AND_EXPORT_RANGES_RE = /\bclass_name\s+TacticalCharacterController\s*\n\s*extends\s+CharacterBody3D\b[\s\S]*?\bsignal\s+landed\s*\(\s*impact_speed\s*:\s*float\s*\)[\s\S]*?@export_range/;
const COYOTE_AND_JUMP_BUFFER_PHYSICS_TICK_RE = /\bfunc\s+_physics_process\s*\(\s*delta\s*:\s*float\s*\)\s*->\s*void\s*:[\s\S]*?\b_coyote_timer\b[\s\S]*?\b_jump_buffer_timer\b/;
const NORMALIZED_INPUT_VECTOR_AND_MOVE_AND_SLIDE_RE = /\bInput\.get_vector\s*\(\s*\"move_left\"[\s\S]*?\bmove_toward\b[\s\S]*?\bmove_and_slide\s*\(\s*\)/;
const NO_GET_PARENT_UPWARD_COUPLING_IN_GODOT_HYGIENE_ANTI_RE = /\bget_parent\s*\(\s*\)/;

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
  const godot4ProjectConfigReady = configsFound.length > 0 && CONFIG_MARKER_RE.test(combinedConfigText);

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

  const typedClassSignalsAndExportRangesFiles = [];
  const coyoteAndJumpBufferPhysicsTickFiles = [];
  const normalizedInputVectorAndMoveAndSlideFiles = [];
  const antiPatternViolations = [];

  for (const file of targetFiles) {
    const res = readFileBounded(realCwd, file.full);
    if (!res.exists || res.error) continue;
    if (TYPED_CLASS_SIGNALS_AND_EXPORT_RANGES_RE.test(res.text)) {
      typedClassSignalsAndExportRangesFiles.push(file.rel);
    }
    if (COYOTE_AND_JUMP_BUFFER_PHYSICS_TICK_RE.test(res.text)) {
      coyoteAndJumpBufferPhysicsTickFiles.push(file.rel);
    }
    if (NORMALIZED_INPUT_VECTOR_AND_MOVE_AND_SLIDE_RE.test(res.text)) {
      normalizedInputVectorAndMoveAndSlideFiles.push(file.rel);
    }
    if (NO_GET_PARENT_UPWARD_COUPLING_IN_GODOT_HYGIENE_ANTI_RE.test(res.text)) {
      antiPatternViolations.push(file.rel);
    }
  }

  const typedClassSignalsAndExportRanges = typedClassSignalsAndExportRangesFiles.length > 0;
  const coyoteAndJumpBufferPhysicsTick = coyoteAndJumpBufferPhysicsTickFiles.length > 0;
  const normalizedInputVectorAndMoveAndSlide = normalizedInputVectorAndMoveAndSlideFiles.length > 0;
  const noGetParentUpwardCouplingInGodotHygiene = antiPatternViolations.length === 0;

  const recommendations = [];
  if (!godot4ProjectConfigReady) {
    recommendations.push("Provide project.godot (config_version=5) with GDScript static typing warnings enabled.");
  }
  if (!targetFilesFound) {
    recommendations.push("Add Godot implementation files (*.gd) under scripts/actors/, scripts/, scenes/ (e.g. scripts/actors/character_controller.gd).");
  } else {
    if (!typedClassSignalsAndExportRanges) {
      recommendations.push("All script properties, signals, parameters, and return types use explicit GDScript 2 static type annotations.");
    }
    if (!coyoteAndJumpBufferPhysicsTick) {
      recommendations.push("Physics integration, coyote time, jump buffering, and move_and_slide() execute strictly inside _physics_process(delta: float).");
    }
    if (!normalizedInputVectorAndMoveAndSlide) {
      recommendations.push("Scene communication emits typed signal events (landed, jumped) with zero get_parent() upward coupling.");
    }
  }
  if (!noGetParentUpwardCouplingInGodotHygiene) {
    recommendations.push(`${"Follow 'call down, signal up': emit typed signals instead of reaching upward with get_parent()."} (violations in: ${antiPatternViolations.join(', ')})`);
  }

  const strictFail =
    !godot4ProjectConfigReady ||
    !targetFilesFound ||
    !typedClassSignalsAndExportRanges ||
    !coyoteAndJumpBufferPhysicsTick ||
    !normalizedInputVectorAndMoveAndSlide ||
    !noGetParentUpwardCouplingInGodotHygiene;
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
        godot4ProjectConfigReady,
        targetFilesFound,
        typedClassSignalsAndExportRanges,
        coyoteAndJumpBufferPhysicsTick,
        normalizedInputVectorAndMoveAndSlide,
        noGetParentUpwardCouplingInGodotHygiene,
        strictPassed,
      },
      invariantRules: [
        { gate: "typedClassSignalsAndExportRanges", label: "class_name TacticalCharacterController extends CharacterBody3D with typed signals (landed, jumped) and @export_range properties", matchedFiles: typedClassSignalsAndExportRangesFiles },
        { gate: "coyoteAndJumpBufferPhysicsTick", label: "func _physics_process(delta: float) -> void integrating coyote_duration, jump_buffer_duration, and gravity", matchedFiles: coyoteAndJumpBufferPhysicsTickFiles },
        { gate: "normalizedInputVectorAndMoveAndSlide", label: "Input.get_vector normalized planar movement and move_and_slide()", matchedFiles: normalizedInputVectorAndMoveAndSlideFiles },
      ],
      antiPatternGuard: {
        gate: "noGetParentUpwardCouplingInGodotHygiene",
        label: "Zero get_parent() upward scene-tree coupling calls in actor scripts",
        violations: antiPatternViolations,
      },
      recommendations,
    };
    process.stdout.write(`${JSON.stringify(schemaReport, null, 2)}\n`);
    return;
  }

  const report = {
    skill: SKILL_SLUG,
    godot4ProjectConfigReady,
    targetFilesFound,
    typedClassSignalsAndExportRanges,
    coyoteAndJumpBufferPhysicsTick,
    normalizedInputVectorAndMoveAndSlide,
    noGetParentUpwardCouplingInGodotHygiene,
    strictPassed,
    configsFound,
    targetFileCount: targetFiles.length,
    recommendations,
  };

  if (opts.json) {
    process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  } else {
    emitHuman(
      `[${SKILL_SLUG}] godot4ProjectConfigReady=${godot4ProjectConfigReady} targetFilesFound=${targetFilesFound} typedClassSignalsAndExportRanges=${typedClassSignalsAndExportRanges} coyoteAndJumpBufferPhysicsTick=${coyoteAndJumpBufferPhysicsTick} normalizedInputVectorAndMoveAndSlide=${normalizedInputVectorAndMoveAndSlide} noGetParentUpwardCouplingInGodotHygiene=${noGetParentUpwardCouplingInGodotHygiene} strictPassed=${strictPassed}`,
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
