#!/usr/bin/env node
// check-webgl.mjs — Bespoke workspace & architecture diagnostic inspector for `webgl` (WebGL)
// Stack: GLSL ES 3.00 / WebGL2 Instanced Draw Calls, UBOs & Context-Loss Recovery
// Repository Baseline Suite: NodeBiomancerThaw/threejs-webgpu-shaders (edition 31a6e6bf4a4c)
import fs from 'node:fs';
import path from 'node:path';
import minimist from 'minimist';

const SKILL_SLUG = "webgl";
const SKILL_TITLE = "WebGL";
const STACK_LABEL = "GLSL ES 3.00 / WebGL2 Instanced Draw Calls, UBOs & Context-Loss Recovery";
const SCRIPT_NAME = "check-webgl.mjs";
const REPO_BASELINE_SUITE = "NodeBiomancerThaw/threejs-webgpu-shaders#webgl@31a6e6bf4a4c";
const REFERENCE_TARGET_FILE = "shaders/instanced_lit_webgl2.glsl";
const MAX_READ_BYTES = 256 * 1024;
const SKIP_DIRS = new Set(['node_modules', '.git', 'target', '.venv', 'venv', 'dist', 'build', '.next']);

const CONFIG_CANDIDATES = ["shaders/instanced_lit_webgl2.glsl", "package.json", "tsconfig.json"];
const SEARCH_DIRS = ["shaders", "src/shaders", "src"];
const TARGET_EXTENSIONS = [".glsl", ".vert", ".frag"];

const CONFIG_MARKER_RE = /#version\s+300\s+es|webgl|std140/m;
const GLSL_ES300_AND_STD140_CAMERA_BLOCK_RE = /#version\s+300\s+es\s*\n\s*precision\s+highp\s+float\s*;[\s\S]*?layout\s*\(\s*std140\s*\)\s*uniform\s+CameraBlock/;
const INSTANCED_MAT4_VERTEX_ATTRIBUTES_RE = /layout\s*\(\s*location\s*=\s*3\s*\)\s*in\s+mat4\s+a_instance_model\b[\s\S]*?\btranspose\s*\(\s*inverse\b/;
const ACES_TONEMAP_AND_GAMMA_ENCODING_RE = /\baces_tonemap\b[\s\S]*?\bpow\s*\(\s*mapped\s*,\s*vec3\s*\(\s*1\.0\s*\/\s*2\.2\s*\)\s*\)/;
const NO_LEGACY_GLSL100_VARYING_OR_ATTRIBUTE_HYGIENE_ANTI_RE = /\b(?:attribute|varying)\s+(?:vec[234]|mat[34]|float)\b|\bgl_FragColor\b/;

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
  const webglShaderWorkspaceReady = configsFound.length > 0 && CONFIG_MARKER_RE.test(combinedConfigText);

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

  const glslEs300AndStd140CameraBlockFiles = [];
  const instancedMat4VertexAttributesFiles = [];
  const acesTonemapAndGammaEncodingFiles = [];
  const antiPatternViolations = [];

  for (const file of targetFiles) {
    const res = readFileBounded(realCwd, file.full);
    if (!res.exists || res.error) continue;
    if (GLSL_ES300_AND_STD140_CAMERA_BLOCK_RE.test(res.text)) {
      glslEs300AndStd140CameraBlockFiles.push(file.rel);
    }
    if (INSTANCED_MAT4_VERTEX_ATTRIBUTES_RE.test(res.text)) {
      instancedMat4VertexAttributesFiles.push(file.rel);
    }
    if (ACES_TONEMAP_AND_GAMMA_ENCODING_RE.test(res.text)) {
      acesTonemapAndGammaEncodingFiles.push(file.rel);
    }
    if (NO_LEGACY_GLSL100_VARYING_OR_ATTRIBUTE_HYGIENE_ANTI_RE.test(res.text)) {
      antiPatternViolations.push(file.rel);
    }
  }

  const glslEs300AndStd140CameraBlock = glslEs300AndStd140CameraBlockFiles.length > 0;
  const instancedMat4VertexAttributes = instancedMat4VertexAttributesFiles.length > 0;
  const acesTonemapAndGammaEncoding = acesTonemapAndGammaEncodingFiles.length > 0;
  const noLegacyGlsl100VaryingOrAttributeHygiene = antiPatternViolations.length === 0;

  const recommendations = [];
  if (!webglShaderWorkspaceReady) {
    recommendations.push("Provide WebGL2 GLSL ES 3.00 shaders under shaders/ and a workspace manifest.");
  }
  if (!targetFilesFound) {
    recommendations.push("Add WebGL implementation files (*.glsl, *.vert, *.frag) under shaders/, src/shaders/, src/ (e.g. shaders/instanced_lit_webgl2.glsl).");
  } else {
    if (!glslEs300AndStd140CameraBlock) {
      recommendations.push("All shaders declare #version 300 es, explicit float precision, and std140-aligned UBO blocks matching host Float32Array layouts.");
    }
    if (!instancedMat4VertexAttributes) {
      recommendations.push("Instanced mat4 vertex attributes bind four sequential attribute locations with vertexAttribDivisor(..., 1) inside a dedicated VAO.");
    }
    if (!acesTonemapAndGammaEncoding) {
      recommendations.push("Canvas lifecycle registers webglcontextlost / webglcontextrestored handlers and explicit .dispose() cleanup.");
    }
  }
  if (!noLegacyGlsl100VaryingOrAttributeHygiene) {
    recommendations.push(`${"Use GLSL ES 3.00 in/out qualifiers and explicit out vec4 fragment outputs instead of legacy varying/gl_FragColor."} (violations in: ${antiPatternViolations.join(', ')})`);
  }

  const strictFail =
    !webglShaderWorkspaceReady ||
    !targetFilesFound ||
    !glslEs300AndStd140CameraBlock ||
    !instancedMat4VertexAttributes ||
    !acesTonemapAndGammaEncoding ||
    !noLegacyGlsl100VaryingOrAttributeHygiene;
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
        webglShaderWorkspaceReady,
        targetFilesFound,
        glslEs300AndStd140CameraBlock,
        instancedMat4VertexAttributes,
        acesTonemapAndGammaEncoding,
        noLegacyGlsl100VaryingOrAttributeHygiene,
        strictPassed,
      },
      invariantRules: [
        { gate: "glslEs300AndStd140CameraBlock", label: "#version 300 es, precision highp float, and layout(std140) uniform CameraBlock", matchedFiles: glslEs300AndStd140CameraBlockFiles },
        { gate: "instancedMat4VertexAttributes", label: "Instanced mat4 a_instance_model at layout(location = 3) with inverse-transpose normal matrix", matchedFiles: instancedMat4VertexAttributesFiles },
        { gate: "acesTonemapAndGammaEncoding", label: "ACES filmic tone mapping (aces_tonemap) and gamma 1.0 / 2.2 output encoding", matchedFiles: acesTonemapAndGammaEncodingFiles },
      ],
      antiPatternGuard: {
        gate: "noLegacyGlsl100VaryingOrAttributeHygiene",
        label: "No deprecated GLSL ES 1.00 attribute/varying/gl_FragColor syntax in WebGL2 shaders",
        violations: antiPatternViolations,
      },
      recommendations,
    };
    process.stdout.write(`${JSON.stringify(schemaReport, null, 2)}\n`);
    return;
  }

  const report = {
    skill: SKILL_SLUG,
    webglShaderWorkspaceReady,
    targetFilesFound,
    glslEs300AndStd140CameraBlock,
    instancedMat4VertexAttributes,
    acesTonemapAndGammaEncoding,
    noLegacyGlsl100VaryingOrAttributeHygiene,
    strictPassed,
    configsFound,
    targetFileCount: targetFiles.length,
    recommendations,
  };

  if (opts.json) {
    process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  } else {
    emitHuman(
      `[${SKILL_SLUG}] webglShaderWorkspaceReady=${webglShaderWorkspaceReady} targetFilesFound=${targetFilesFound} glslEs300AndStd140CameraBlock=${glslEs300AndStd140CameraBlock} instancedMat4VertexAttributes=${instancedMat4VertexAttributes} acesTonemapAndGammaEncoding=${acesTonemapAndGammaEncoding} noLegacyGlsl100VaryingOrAttributeHygiene=${noLegacyGlsl100VaryingOrAttributeHygiene} strictPassed=${strictPassed}`,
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
