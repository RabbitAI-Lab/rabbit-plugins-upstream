#!/usr/bin/env node
// check-threejs.mjs — Bespoke workspace & architecture diagnostic inspector for `threejs` (Three.js)
// Stack: TypeScript / Three.js r170, InstancedMesh Batching, ACESFilmic Color & GPU Disposal
// Repository Baseline Suite: NodeBiomancerThaw/threejs-webgpu-shaders (edition 81131dfa542c)
import fs from 'node:fs';
import path from 'node:path';
import minimist from 'minimist';

const SKILL_SLUG = "threejs";
const SKILL_TITLE = "Three.js";
const STACK_LABEL = "TypeScript / Three.js r170, InstancedMesh Batching, ACESFilmic Color & GPU Disposal";
const SCRIPT_NAME = "check-threejs.mjs";
const REPO_BASELINE_SUITE = "NodeBiomancerThaw/threejs-webgpu-shaders#threejs@81131dfa542c";
const REFERENCE_TARGET_FILE = "src/scene/InstancedCityViewport.ts";
const MAX_READ_BYTES = 256 * 1024;
const SKIP_DIRS = new Set(['node_modules', '.git', 'target', '.venv', 'venv', 'dist', 'build', '.next']);

const CONFIG_CANDIDATES = ["package.json", "tsconfig.json", "vite.config.ts"];
const EXPECTED_PACKAGES = ["three", "@types/three"];
const SEARCH_DIRS = ["src/scene", "src", "app"];
const TARGET_EXTENSIONS = [".ts", ".tsx", ".js", ".mjs"];

const CONFIG_MARKER_RE = /"three"\s*:|"strict"\s*:\s*true/m;
const INSTANCED_MESH_BATCHING_RE = /\bnew\s+THREE\.InstancedMesh\b[\s\S]*?\bthis\.mesh\.setMatrixAt\b[\s\S]*?\bthis\.mesh\.instanceMatrix\.needsUpdate\s*=\s*true\b[\s\S]*?\bthis\.mesh\.computeBoundingSphere\s*\(\s*\)/;
const SRGB_AND_TONE_MAPPING_PINNED_RE = /\bsetPixelRatio\s*\(\s*Math\.min\s*\(\s*window\.devicePixelRatio\s*\|\|\s*1\s*,\s*2\s*\)\s*\)[\s\S]*?\bTHREE\.SRGBColorSpace\b[\s\S]*?\bTHREE\.ACESFilmicToneMapping\b[\s\S]*?webglcontextlost/;
const GPU_RESOURCE_DISPOSAL_WIRED_RE = /\bcancelAnimationFrame\s*\(\s*this\.rafId\s*\)[\s\S]*?\bthis\.observer\.disconnect\s*\(\s*\)[\s\S]*?\bthis\.mesh\.dispose\s*\(\s*\)[\s\S]*?\bthis\.geometry\.dispose\s*\(\s*\)[\s\S]*?\bthis\.material\.dispose\s*\(\s*\)[\s\S]*?\bthis\.renderer\.dispose\s*\(\s*\)/;
const ZERO_FRAME_LOOP_OBJECT_ALLOC_HYGIENE_ANTI_RE = /requestAnimationFrame\s*\(\s*this\.tick\s*\)\s*;[\s\S]{0,160}\bnew\s+THREE\.(?:Object3D|Vector3|Matrix4|BoxGeometry|MeshStandardMaterial)\b/;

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

function stripJsonComments(raw) {
  let noComments = '';
  let inString = false;
  for (let i = 0; i < raw.length; i += 1) {
    const ch = raw[i];
    const next = raw[i + 1];
    if (inString) {
      noComments += ch;
      if (ch === '\\' && i + 1 < raw.length) {
        noComments += raw[i + 1];
        i += 1;
      } else if (ch === '"') {
        inString = false;
      }
      continue;
    }
    if (ch === '"') {
      inString = true;
      noComments += ch;
      continue;
    }
    if (ch === '/' && next === '/') {
      while (i < raw.length && raw[i] !== '\n') i += 1;
      noComments += '\n';
      continue;
    }
    if (ch === '/' && next === '*') {
      i += 2;
      while (i < raw.length && !(raw[i] === '*' && raw[i + 1] === '/')) i += 1;
      i += 1;
      noComments += ' ';
      continue;
    }
    noComments += ch;
  }

  let out = '';
  inString = false;
  for (let i = 0; i < noComments.length; i += 1) {
    const ch = noComments[i];
    if (inString) {
      out += ch;
      if (ch === '\\' && i + 1 < noComments.length) {
        out += noComments[i + 1];
        i += 1;
      } else if (ch === '"') {
        inString = false;
      }
      continue;
    }
    if (ch === '"') {
      inString = true;
      out += ch;
      continue;
    }
    if (ch === ',') {
      let j = i + 1;
      while (j < noComments.length && /\s/.test(noComments[j])) j += 1;
      if (noComments[j] === '}' || noComments[j] === ']') {
        continue;
      }
    }
    out += ch;
  }
  return out;
}

function readJsoncSafe(realCwd, relPath) {
  const res = readRelText(realCwd, relPath);
  if (!res.exists || res.error) {
    return { exists: res.exists, data: null, error: res.error };
  }
  try {
    return { exists: true, data: JSON.parse(stripJsonComments(res.text)), error: null };
  } catch (err) {
    return { exists: true, data: null, error: err instanceof Error ? err.message : String(err) };
  }
}

function runCheck() {
  const opts = parseArgs(process.argv.slice(2));
  const realCwd = resolveWorkspaceRoot(opts.cwd);

  const configsFound = CONFIG_CANDIDATES.filter((rel) => hasNonEmptyFile(realCwd, rel));
  const combinedConfigText = configsFound.map((rel) => readRelText(realCwd, rel).text).join('\n');
  const detectedPackages = {};
  for (const rel of configsFound) {
    if (!rel.endsWith('.json') && !rel.endsWith('.jsonc')) continue;
    const parsed = readJsoncSafe(realCwd, rel);
    if (parsed.exists && !parsed.error && parsed.data && typeof parsed.data === 'object') {
      const deps = {
        ...(parsed.data.dependencies || {}),
        ...(parsed.data.devDependencies || {}),
        ...(parsed.data.peerDependencies || {}),
      };
      for (const pkgName of EXPECTED_PACKAGES) {
        if (typeof deps[pkgName] === 'string') {
          detectedPackages[pkgName] = deps[pkgName];
        }
      }
    }
  }
  const threeWorkspaceConfigReady =
    configsFound.length > 0 &&
    (Object.keys(detectedPackages).length > 0 || CONFIG_MARKER_RE.test(combinedConfigText));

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

  const instancedMeshBatchingFiles = [];
  const srgbAndToneMappingPinnedFiles = [];
  const gpuResourceDisposalWiredFiles = [];
  const antiPatternViolations = [];

  for (const file of targetFiles) {
    const res = readFileBounded(realCwd, file.full);
    if (!res.exists || res.error) continue;
    if (INSTANCED_MESH_BATCHING_RE.test(res.text)) {
      instancedMeshBatchingFiles.push(file.rel);
    }
    if (SRGB_AND_TONE_MAPPING_PINNED_RE.test(res.text)) {
      srgbAndToneMappingPinnedFiles.push(file.rel);
    }
    if (GPU_RESOURCE_DISPOSAL_WIRED_RE.test(res.text)) {
      gpuResourceDisposalWiredFiles.push(file.rel);
    }
    if (ZERO_FRAME_LOOP_OBJECT_ALLOC_HYGIENE_ANTI_RE.test(res.text)) {
      antiPatternViolations.push(file.rel);
    }
  }

  const instancedMeshBatching = instancedMeshBatchingFiles.length > 0;
  const srgbAndToneMappingPinned = srgbAndToneMappingPinnedFiles.length > 0;
  const gpuResourceDisposalWired = gpuResourceDisposalWiredFiles.length > 0;
  const zeroFrameLoopObjectAllocHygiene = antiPatternViolations.length === 0;

  const recommendations = [];
  if (!threeWorkspaceConfigReady) {
    recommendations.push("Declare three and @types/three in package.json with strict TypeScript configuration.");
  }
  if (!targetFilesFound) {
    recommendations.push("Add Three.js implementation files (*.ts, *.tsx, *.js, *.mjs) under src/scene/, src/, app/ (e.g. src/scene/InstancedCityViewport.ts).");
  } else {
    if (!instancedMeshBatching) {
      recommendations.push("Repeated geometry renders through THREE.InstancedMesh with scratch Object3D transforms allocated outside the frame loop.");
    }
    if (!srgbAndToneMappingPinned) {
      recommendations.push("Renderer pins outputColorSpace = THREE.SRGBColorSpace, ACESFilmicToneMapping, and DPR clamped to <= 2.");
    }
    if (!gpuResourceDisposalWired) {
      recommendations.push("dispose() cancels requestAnimationFrame, disconnects ResizeObserver, and disposes instanced mesh, geometry, material, renderer, and canvas.");
    }
  }
  if (!zeroFrameLoopObjectAllocHygiene) {
    recommendations.push(`${"Allocate scratch THREE.Object3D / Vector3 / Matrix4 objects once outside the requestAnimationFrame render loop."} (violations in: ${antiPatternViolations.join(', ')})`);
  }

  const strictFail =
    !threeWorkspaceConfigReady ||
    !targetFilesFound ||
    !instancedMeshBatching ||
    !srgbAndToneMappingPinned ||
    !gpuResourceDisposalWired ||
    !zeroFrameLoopObjectAllocHygiene;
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
      detectedPackages,
      searchDirsFound,
      targetFileCount: targetFiles.length,
      sampleTargetFiles: targetFiles.slice(0, 20).map((f) => f.rel),
      gates: {
        threeWorkspaceConfigReady,
        targetFilesFound,
        instancedMeshBatching,
        srgbAndToneMappingPinned,
        gpuResourceDisposalWired,
        zeroFrameLoopObjectAllocHygiene,
        strictPassed,
      },
      invariantRules: [
        { gate: "instancedMeshBatching", label: "THREE.InstancedMesh batching with scratch Object3D, setMatrixAt, instanceMatrix.needsUpdate = true, and computeBoundingSphere()", matchedFiles: instancedMeshBatchingFiles },
        { gate: "srgbAndToneMappingPinned", label: "Clamped setPixelRatio(Math.min(window.devicePixelRatio || 1, 2)), SRGBColorSpace, ACESFilmicToneMapping, and webglcontextlost listeners", matchedFiles: srgbAndToneMappingPinnedFiles },
        { gate: "gpuResourceDisposalWired", label: "dispose() canceling RAF, disconnecting ResizeObserver, removing context listeners, and calling .dispose() on mesh, geometry, material, and renderer", matchedFiles: gpuResourceDisposalWiredFiles },
      ],
      antiPatternGuard: {
        gate: "zeroFrameLoopObjectAllocHygiene",
        label: "Zero per-frame new THREE.Object3D / Vector3 / Matrix4 / BoxGeometry allocations inside requestAnimationFrame tick()",
        violations: antiPatternViolations,
      },
      recommendations,
    };
    process.stdout.write(`${JSON.stringify(schemaReport, null, 2)}\n`);
    return;
  }

  const report = {
    skill: SKILL_SLUG,
    threeWorkspaceConfigReady,
    targetFilesFound,
    instancedMeshBatching,
    srgbAndToneMappingPinned,
    gpuResourceDisposalWired,
    zeroFrameLoopObjectAllocHygiene,
    strictPassed,
    configsFound,
    targetFileCount: targetFiles.length,
    recommendations,
  };

  if (opts.json) {
    process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  } else {
    emitHuman(
      `[${SKILL_SLUG}] threeWorkspaceConfigReady=${threeWorkspaceConfigReady} targetFilesFound=${targetFilesFound} instancedMeshBatching=${instancedMeshBatching} srgbAndToneMappingPinned=${srgbAndToneMappingPinned} gpuResourceDisposalWired=${gpuResourceDisposalWired} zeroFrameLoopObjectAllocHygiene=${zeroFrameLoopObjectAllocHygiene} strictPassed=${strictPassed}`,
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
