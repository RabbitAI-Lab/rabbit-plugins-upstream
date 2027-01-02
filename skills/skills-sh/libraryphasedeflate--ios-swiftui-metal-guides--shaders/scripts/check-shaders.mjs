#!/usr/bin/env node
// check-shaders.mjs — Bespoke workspace & architecture diagnostic inspector for `shaders` (Shaders)
// Stack: GLSL 450 / HLSL Physically Based Rendering (Cook-Torrance GGX & Specular AA)
// Repository Baseline Suite: libraryphasedeflate/ios-swiftui-metal-guides (edition e4fe09486464)
import fs from 'node:fs';
import path from 'node:path';
import minimist from 'minimist';

const SKILL_SLUG = "shaders";
const SKILL_TITLE = "Shaders";
const STACK_LABEL = "GLSL 450 / HLSL Physically Based Rendering (Cook-Torrance GGX & Specular AA)";
const SCRIPT_NAME = "check-shaders.mjs";
const REPO_BASELINE_SUITE = "libraryphasedeflate/ios-swiftui-metal-guides#shaders@e4fe09486464";
const REFERENCE_TARGET_FILE = "shaders/ggx_pbr_fragment.frag";
const MAX_READ_BYTES = 256 * 1024;
const SKIP_DIRS = new Set(['node_modules', '.git', 'target', '.venv', 'venv', 'dist', 'build', '.next']);

const CONFIG_CANDIDATES = ["shaders/ggx_pbr_fragment.frag", "package.json"];
const SEARCH_DIRS = ["shaders", "src/shaders", "src"];
const TARGET_EXTENSIONS = [".frag", ".glsl", ".hlsl"];

const CONFIG_MARKER_RE = /#version\s+450|distribution_ggx|geometric_specular_aa/m;
const SPECULAR_GEOMETRIC_ANTI_ALIASING_RE = /\bgeometric_specular_aa\b[\s\S]*?\bdFdx\s*\(\s*world_normal\s*\)[\s\S]*?\bdFdy\s*\(\s*world_normal\s*\)/;
const GGX_NDF_AND_HEIGHT_CORRELATED_SMITH_RE = /\bdistribution_ggx\b[\s\S]*?\bvisibility_smith_ggx_correlated\b[\s\S]*?\bfresnel_schlick\b/;
const ORM_PACKING_AND_HDR_OUTPUT_CLAMP_RE = /\(\s*vec3\s*\(\s*1\.0\s*\)\s*-\s*F\s*\)\s*\*\s*\(\s*1\.0\s*-\s*metallic\s*\)[\s\S]*?\bvec3\s*\(\s*65000\.0\s*\)/;
const NO_UNCLAMPED_ZERO_ROUGHNESS_DIVIDE_HYGIENE_ANTI_RE = /1\.0\s*\/\s*\(\s*ndotv\s*\*\s*ndotl\s*\)/;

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
  const pbrShaderWorkspaceReady = configsFound.length > 0 && CONFIG_MARKER_RE.test(combinedConfigText);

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

  const specularGeometricAntiAliasingFiles = [];
  const ggxNdfAndHeightCorrelatedSmithFiles = [];
  const ormPackingAndHdrOutputClampFiles = [];
  const antiPatternViolations = [];

  for (const file of targetFiles) {
    const res = readFileBounded(realCwd, file.full);
    if (!res.exists || res.error) continue;
    if (SPECULAR_GEOMETRIC_ANTI_ALIASING_RE.test(res.text)) {
      specularGeometricAntiAliasingFiles.push(file.rel);
    }
    if (GGX_NDF_AND_HEIGHT_CORRELATED_SMITH_RE.test(res.text)) {
      ggxNdfAndHeightCorrelatedSmithFiles.push(file.rel);
    }
    if (ORM_PACKING_AND_HDR_OUTPUT_CLAMP_RE.test(res.text)) {
      ormPackingAndHdrOutputClampFiles.push(file.rel);
    }
    if (NO_UNCLAMPED_ZERO_ROUGHNESS_DIVIDE_HYGIENE_ANTI_RE.test(res.text)) {
      antiPatternViolations.push(file.rel);
    }
  }

  const specularGeometricAntiAliasing = specularGeometricAntiAliasingFiles.length > 0;
  const ggxNdfAndHeightCorrelatedSmith = ggxNdfAndHeightCorrelatedSmithFiles.length > 0;
  const ormPackingAndHdrOutputClamp = ormPackingAndHdrOutputClampFiles.length > 0;
  const noUnclampedZeroRoughnessDivideHygiene = antiPatternViolations.length === 0;

  const recommendations = [];
  if (!pbrShaderWorkspaceReady) {
    recommendations.push("Provide GLSL 450 PBR fragment shaders under shaders/.");
  }
  if (!targetFilesFound) {
    recommendations.push("Add Shaders implementation files (*.frag, *.glsl, *.hlsl) under shaders/, src/shaders/, src/ (e.g. shaders/ggx_pbr_fragment.frag).");
  } else {
    if (!specularGeometricAntiAliasing) {
      recommendations.push("PBR fragment shader clamps ndotv, alpha2, and HDR outputs (<= 65000.0) so RGBA16F targets never accumulate NaN/Inf.");
    }
    if (!ggxNdfAndHeightCorrelatedSmith) {
      recommendations.push("Normal derivatives (dFdx/dFdy) and implicit-LOD texture lookups stay strictly in uniform control flow.");
    }
    if (!ormPackingAndHdrOutputClamp) {
      recommendations.push("Material channels pack AO, roughness, and metallic into a single ORM sample with energy-conserving (1 - F) * (1 - metallic) diffuse weighting.");
    }
  }
  if (!noUnclampedZeroRoughnessDivideHygiene) {
    recommendations.push(`${"Guard all BRDF denominators with max(..., 1e-5) / 1e-6 and clamp roughness >= 0.045 to prevent FP16 NaN/Inf."} (violations in: ${antiPatternViolations.join(', ')})`);
  }

  const strictFail =
    !pbrShaderWorkspaceReady ||
    !targetFilesFound ||
    !specularGeometricAntiAliasing ||
    !ggxNdfAndHeightCorrelatedSmith ||
    !ormPackingAndHdrOutputClamp ||
    !noUnclampedZeroRoughnessDivideHygiene;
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
        pbrShaderWorkspaceReady,
        targetFilesFound,
        specularGeometricAntiAliasing,
        ggxNdfAndHeightCorrelatedSmith,
        ormPackingAndHdrOutputClamp,
        noUnclampedZeroRoughnessDivideHygiene,
        strictPassed,
      },
      invariantRules: [
        { gate: "specularGeometricAntiAliasing", label: "Screen-space normal derivative geometric_specular_aa using dFdx/dFdy variance clamping", matchedFiles: specularGeometricAntiAliasingFiles },
        { gate: "ggxNdfAndHeightCorrelatedSmith", label: "Energy-conserving distribution_ggx, visibility_smith_ggx_correlated, and fresnel_schlick", matchedFiles: ggxNdfAndHeightCorrelatedSmithFiles },
        { gate: "ormPackingAndHdrOutputClamp", label: "Packed ORM texture sampling, (1.0 - F) * (1.0 - metallic) diffuse conservation, and vec3(65000.0) FP16 clamp", matchedFiles: ormPackingAndHdrOutputClampFiles },
      ],
      antiPatternGuard: {
        gate: "noUnclampedZeroRoughnessDivideHygiene",
        label: "No unguarded 1.0 / (ndotv * ndotl) division without epsilon floor",
        violations: antiPatternViolations,
      },
      recommendations,
    };
    process.stdout.write(`${JSON.stringify(schemaReport, null, 2)}\n`);
    return;
  }

  const report = {
    skill: SKILL_SLUG,
    pbrShaderWorkspaceReady,
    targetFilesFound,
    specularGeometricAntiAliasing,
    ggxNdfAndHeightCorrelatedSmith,
    ormPackingAndHdrOutputClamp,
    noUnclampedZeroRoughnessDivideHygiene,
    strictPassed,
    configsFound,
    targetFileCount: targetFiles.length,
    recommendations,
  };

  if (opts.json) {
    process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  } else {
    emitHuman(
      `[${SKILL_SLUG}] pbrShaderWorkspaceReady=${pbrShaderWorkspaceReady} targetFilesFound=${targetFilesFound} specularGeometricAntiAliasing=${specularGeometricAntiAliasing} ggxNdfAndHeightCorrelatedSmith=${ggxNdfAndHeightCorrelatedSmith} ormPackingAndHdrOutputClamp=${ormPackingAndHdrOutputClamp} noUnclampedZeroRoughnessDivideHygiene=${noUnclampedZeroRoughnessDivideHygiene} strictPassed=${strictPassed}`,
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
