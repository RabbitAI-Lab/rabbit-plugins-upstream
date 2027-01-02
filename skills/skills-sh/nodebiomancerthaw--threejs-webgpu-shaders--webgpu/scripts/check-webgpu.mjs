#!/usr/bin/env node
// check-webgpu.mjs — Bespoke workspace & architecture diagnostic inspector for `webgpu` (WebGPU)
// Stack: WGSL / WebGPU Compute Pipelines, Workgroup Shared Memory & Uniform Alignment
// Repository Baseline Suite: NodeBiomancerThaw/threejs-webgpu-shaders (edition 202e40bc53c2)
import fs from 'node:fs';
import path from 'node:path';
import minimist from 'minimist';

const SKILL_SLUG = "webgpu";
const SKILL_TITLE = "WebGPU";
const STACK_LABEL = "WGSL / WebGPU Compute Pipelines, Workgroup Shared Memory & Uniform Alignment";
const SCRIPT_NAME = "check-webgpu.mjs";
const REPO_BASELINE_SUITE = "NodeBiomancerThaw/threejs-webgpu-shaders#webgpu@202e40bc53c2";
const REFERENCE_TARGET_FILE = "shaders/prefix_histogram.wgsl";
const MAX_READ_BYTES = 256 * 1024;
const SKIP_DIRS = new Set(['node_modules', '.git', 'target', '.venv', 'venv', 'dist', 'build', '.next']);

const CONFIG_CANDIDATES = ["shaders/prefix_histogram.wgsl", "package.json", "tsconfig.json"];
const EXPECTED_PACKAGES = ["@webgpu/types"];
const SEARCH_DIRS = ["shaders", "src/shaders", "src"];
const TARGET_EXTENSIONS = [".wgsl"];

const CONFIG_MARKER_RE = /@compute|@webgpu\/types|workgroup_size/m;
const ALIGNED_UNIFORM_STRUCT_AND_STORAGE_BINDINGS_RE = /\bstruct\s+DispatchParams\b[\s\S]*?\b_pad0\s*:\s*u32\b[\s\S]*?@group\(0\)\s*@binding\(0\)\s*var<uniform>/;
const WORKGROUP_ATOMIC_SHARED_MEMORY_RE = /var<workgroup>\s+local_hist\s*:\s*array<atomic<u32>,\s*256>[\s\S]*?@compute\s+@workgroup_size\(256,\s*1,\s*1\)/;
const UNIFORM_WORKGROUP_BARRIERS_AND_BOUNDS_GUARD_RE = /\bworkgroupBarrier\s*\(\s*\)[\s\S]*?\bcursor\s*<\s*params\.element_count\b[\s\S]*?\batomicAdd\b/;
const NO_DIVERGENT_WORKGROUP_BARRIER_HYGIENE_ANTI_RE = /if\s*\(\s*gid\.x[^)]*\)\s*\{[^}]*\bworkgroupBarrier\s*\(\s*\)/;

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
  const webgpuShaderWorkspaceReady =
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

  const alignedUniformStructAndStorageBindingsFiles = [];
  const workgroupAtomicSharedMemoryFiles = [];
  const uniformWorkgroupBarriersAndBoundsGuardFiles = [];
  const antiPatternViolations = [];

  for (const file of targetFiles) {
    const res = readFileBounded(realCwd, file.full);
    if (!res.exists || res.error) continue;
    if (ALIGNED_UNIFORM_STRUCT_AND_STORAGE_BINDINGS_RE.test(res.text)) {
      alignedUniformStructAndStorageBindingsFiles.push(file.rel);
    }
    if (WORKGROUP_ATOMIC_SHARED_MEMORY_RE.test(res.text)) {
      workgroupAtomicSharedMemoryFiles.push(file.rel);
    }
    if (UNIFORM_WORKGROUP_BARRIERS_AND_BOUNDS_GUARD_RE.test(res.text)) {
      uniformWorkgroupBarriersAndBoundsGuardFiles.push(file.rel);
    }
    if (NO_DIVERGENT_WORKGROUP_BARRIER_HYGIENE_ANTI_RE.test(res.text)) {
      antiPatternViolations.push(file.rel);
    }
  }

  const alignedUniformStructAndStorageBindings = alignedUniformStructAndStorageBindingsFiles.length > 0;
  const workgroupAtomicSharedMemory = workgroupAtomicSharedMemoryFiles.length > 0;
  const uniformWorkgroupBarriersAndBoundsGuard = uniformWorkgroupBarriersAndBoundsGuardFiles.length > 0;
  const noDivergentWorkgroupBarrierHygiene = antiPatternViolations.length === 0;

  const recommendations = [];
  if (!webgpuShaderWorkspaceReady) {
    recommendations.push("Configure @webgpu/types in package.json or provide WGSL compute shaders under shaders/.");
  }
  if (!targetFilesFound) {
    recommendations.push("Add WebGPU implementation files (*.wgsl) under shaders/, src/shaders/, src/ (e.g. shaders/prefix_histogram.wgsl).");
  } else {
    if (!alignedUniformStructAndStorageBindings) {
      recommendations.push("Every var<uniform> struct satisfies 16-byte alignment and matches host typed-array byte offsets explicitly.");
    }
    if (!workgroupAtomicSharedMemory) {
      recommendations.push("All workgroupBarrier() calls sit in uniform control flow and every storage-buffer access guards against element_count bounds.");
    }
    if (!uniformWorkgroupBarriersAndBoundsGuard) {
      recommendations.push("Host code queries adapter.limits, wires device.lost recovery, and creates explicit GPUBindGroupLayout descriptors.");
    }
  }
  if (!noDivergentWorkgroupBarrierHygiene) {
    recommendations.push(`${"Keep all workgroupBarrier() calls in uniform control flow across the entire workgroup."} (violations in: ${antiPatternViolations.join(', ')})`);
  }

  const strictFail =
    !webgpuShaderWorkspaceReady ||
    !targetFilesFound ||
    !alignedUniformStructAndStorageBindings ||
    !workgroupAtomicSharedMemory ||
    !uniformWorkgroupBarriersAndBoundsGuard ||
    !noDivergentWorkgroupBarrierHygiene;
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
        webgpuShaderWorkspaceReady,
        targetFilesFound,
        alignedUniformStructAndStorageBindings,
        workgroupAtomicSharedMemory,
        uniformWorkgroupBarriersAndBoundsGuard,
        noDivergentWorkgroupBarrierHygiene,
        strictPassed,
      },
      invariantRules: [
        { gate: "alignedUniformStructAndStorageBindings", label: "16-byte padded uniform struct (_pad0: u32) and @group/@binding storage declarations", matchedFiles: alignedUniformStructAndStorageBindingsFiles },
        { gate: "workgroupAtomicSharedMemory", label: "var<workgroup> atomic shared array with @compute @workgroup_size(256, 1, 1)", matchedFiles: workgroupAtomicSharedMemoryFiles },
        { gate: "uniformWorkgroupBarriersAndBoundsGuard", label: "Uniform workgroupBarrier() synchronization and cursor < params.element_count bounds check", matchedFiles: uniformWorkgroupBarriersAndBoundsGuardFiles },
      ],
      antiPatternGuard: {
        gate: "noDivergentWorkgroupBarrierHygiene",
        label: "No workgroupBarrier() inside thread-divergent gid.x conditional branches",
        violations: antiPatternViolations,
      },
      recommendations,
    };
    process.stdout.write(`${JSON.stringify(schemaReport, null, 2)}\n`);
    return;
  }

  const report = {
    skill: SKILL_SLUG,
    webgpuShaderWorkspaceReady,
    targetFilesFound,
    alignedUniformStructAndStorageBindings,
    workgroupAtomicSharedMemory,
    uniformWorkgroupBarriersAndBoundsGuard,
    noDivergentWorkgroupBarrierHygiene,
    strictPassed,
    configsFound,
    targetFileCount: targetFiles.length,
    recommendations,
  };

  if (opts.json) {
    process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  } else {
    emitHuman(
      `[${SKILL_SLUG}] webgpuShaderWorkspaceReady=${webgpuShaderWorkspaceReady} targetFilesFound=${targetFilesFound} alignedUniformStructAndStorageBindings=${alignedUniformStructAndStorageBindings} workgroupAtomicSharedMemory=${workgroupAtomicSharedMemory} uniformWorkgroupBarriersAndBoundsGuard=${uniformWorkgroupBarriersAndBoundsGuard} noDivergentWorkgroupBarrierHygiene=${noDivergentWorkgroupBarrierHygiene} strictPassed=${strictPassed}`,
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
