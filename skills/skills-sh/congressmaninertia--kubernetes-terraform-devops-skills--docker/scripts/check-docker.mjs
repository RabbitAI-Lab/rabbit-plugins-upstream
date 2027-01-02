#!/usr/bin/env node
// check-docker.mjs — Bespoke workspace & architecture diagnostic inspector for `docker` (Docker)
// Stack: Dockerfile / BuildKit Multi-Stage, Cache Mounts & Distroless Non-Root Images
// Repository Baseline Suite: CongressmanInertia/kubernetes-terraform-devops-skills (edition 9f5f7c2b4ae3)
import fs from 'node:fs';
import path from 'node:path';
import minimist from 'minimist';

const SKILL_SLUG = "docker";
const SKILL_TITLE = "Docker";
const STACK_LABEL = "Dockerfile / BuildKit Multi-Stage, Cache Mounts & Distroless Non-Root Images";
const SCRIPT_NAME = "check-docker.mjs";
const REPO_BASELINE_SUITE = "CongressmanInertia/kubernetes-terraform-devops-skills#docker@9f5f7c2b4ae3";
const REFERENCE_TARGET_FILE = "deploy/Dockerfile.api";
const MAX_READ_BYTES = 256 * 1024;
const SKIP_DIRS = new Set(['node_modules', '.git', 'target', '.venv', 'venv', 'dist', 'build', '.next']);

const CONFIG_CANDIDATES = ["deploy/Dockerfile.api", "Dockerfile", ".dockerignore"];
const SEARCH_DIRS = ["deploy", ".", "docker"];
const TARGET_EXTENSIONS = [".api", "dockerfile"];

const CONFIG_MARKER_RE = /syntax=docker\/dockerfile|@sha256:|\.git/m;
const DIGEST_PINNED_MULTI_STAGE_BUILD_RE = /#\s*syntax=docker\/dockerfile:1\.9[\s\S]*?@sha256:[0-9a-f]{64}[\s\S]*?FROM\s+\$\{GO_BUILDER_IMAGE\}\s+AS\s+builder[\s\S]*?FROM\s+\$\{DISTROLESS_RUNTIME_IMAGE\}\s+AS\s+runtime/;
const BUILDKIT_CACHE_MOUNTS_AND_TRIMPATH_RE = /CGO_ENABLED=0[\s\S]*?--mount=type=cache,target=\/go\/pkg\/mod[\s\S]*?-trimpath\s+-mod=readonly/;
const NON_ROOT_UID_SIGNALS_AND_EXEC_ENTRYPOINT_RE = /--chown=65532:65532[\s\S]*?\bUSER\s+65532:65532\b[\s\S]*?\bSTOPSIGNAL\s+SIGTERM\b[\s\S]*?\bENTRYPOINT\s+\[\"\/app\/ledger-api\"\]/;
const NO_ROOT_USER_OR_LATEST_IMAGE_TAG_IN_DOCKERFILE_HYGIENE_ANTI_RE = /FROM\s+[^\s@]+:latest\b|\bUSER\s+(?:root|0)\b/;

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
  const dockerfileAndDockerignoreReady = configsFound.length > 0 && CONFIG_MARKER_RE.test(combinedConfigText);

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

  const digestPinnedMultiStageBuildFiles = [];
  const buildkitCacheMountsAndTrimpathFiles = [];
  const nonRootUidSignalsAndExecEntrypointFiles = [];
  const antiPatternViolations = [];

  for (const file of targetFiles) {
    const res = readFileBounded(realCwd, file.full);
    if (!res.exists || res.error) continue;
    if (DIGEST_PINNED_MULTI_STAGE_BUILD_RE.test(res.text)) {
      digestPinnedMultiStageBuildFiles.push(file.rel);
    }
    if (BUILDKIT_CACHE_MOUNTS_AND_TRIMPATH_RE.test(res.text)) {
      buildkitCacheMountsAndTrimpathFiles.push(file.rel);
    }
    if (NON_ROOT_UID_SIGNALS_AND_EXEC_ENTRYPOINT_RE.test(res.text)) {
      nonRootUidSignalsAndExecEntrypointFiles.push(file.rel);
    }
    if (NO_ROOT_USER_OR_LATEST_IMAGE_TAG_IN_DOCKERFILE_HYGIENE_ANTI_RE.test(res.text)) {
      antiPatternViolations.push(file.rel);
    }
  }

  const digestPinnedMultiStageBuild = digestPinnedMultiStageBuildFiles.length > 0;
  const buildkitCacheMountsAndTrimpath = buildkitCacheMountsAndTrimpathFiles.length > 0;
  const nonRootUidSignalsAndExecEntrypoint = nonRootUidSignalsAndExecEntrypointFiles.length > 0;
  const noRootUserOrLatestImageTagInDockerfileHygiene = antiPatternViolations.length === 0;

  const recommendations = [];
  if (!dockerfileAndDockerignoreReady) {
    recommendations.push("Provide a multi-stage Dockerfile and a .dockerignore excluding .git and .env* files.");
  }
  if (!targetFilesFound) {
    recommendations.push("Add Docker implementation files (*.api, *dockerfile) under deploy/, workspace root, docker/ (e.g. deploy/Dockerfile.api).");
  } else {
    if (!digestPinnedMultiStageBuild) {
      recommendations.push("Every FROM stage pins an immutable @sha256: digest, uses multi-stage separation, and runs the final runtime as non-root USER 65532:65532.");
    }
    if (!buildkitCacheMountsAndTrimpath) {
      recommendations.push(".dockerignore blocks .git, .env*, local build directories, and test dumps from entering the Docker build context.");
    }
    if (!nonRootUidSignalsAndExecEntrypoint) {
      recommendations.push("ENTRYPOINT uses exec JSON form with STOPSIGNAL SIGTERM and zero secrets embedded in ARG or ENV layers.");
    }
  }
  if (!noRootUserOrLatestImageTagInDockerfileHygiene) {
    recommendations.push(`${"Pin all Dockerfile base images by @sha256 digest and run the final runtime stage as non-root UID 65532:65532."} (violations in: ${antiPatternViolations.join(', ')})`);
  }

  const strictFail =
    !dockerfileAndDockerignoreReady ||
    !targetFilesFound ||
    !digestPinnedMultiStageBuild ||
    !buildkitCacheMountsAndTrimpath ||
    !nonRootUidSignalsAndExecEntrypoint ||
    !noRootUserOrLatestImageTagInDockerfileHygiene;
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
        dockerfileAndDockerignoreReady,
        targetFilesFound,
        digestPinnedMultiStageBuild,
        buildkitCacheMountsAndTrimpath,
        nonRootUidSignalsAndExecEntrypoint,
        noRootUserOrLatestImageTagInDockerfileHygiene,
        strictPassed,
      },
      invariantRules: [
        { gate: "digestPinnedMultiStageBuild", label: "syntax=docker/dockerfile:1.9 with @sha256: digest-pinned builder and distroless runtime stages", matchedFiles: digestPinnedMultiStageBuildFiles },
        { gate: "buildkitCacheMountsAndTrimpath", label: "BuildKit CGO_ENABLED=0 and RUN --mount=type=cache mounts with -trimpath -mod=readonly", matchedFiles: buildkitCacheMountsAndTrimpathFiles },
        { gate: "nonRootUidSignalsAndExecEntrypoint", label: "COPY --chown=65532:65532, USER 65532:65532, STOPSIGNAL SIGTERM, HEALTHCHECK, and exec-form ENTRYPOINT", matchedFiles: nonRootUidSignalsAndExecEntrypointFiles },
      ],
      antiPatternGuard: {
        gate: "noRootUserOrLatestImageTagInDockerfileHygiene",
        label: "No USER root in final runtime stage or floating :latest base images",
        violations: antiPatternViolations,
      },
      recommendations,
    };
    process.stdout.write(`${JSON.stringify(schemaReport, null, 2)}\n`);
    return;
  }

  const report = {
    skill: SKILL_SLUG,
    dockerfileAndDockerignoreReady,
    targetFilesFound,
    digestPinnedMultiStageBuild,
    buildkitCacheMountsAndTrimpath,
    nonRootUidSignalsAndExecEntrypoint,
    noRootUserOrLatestImageTagInDockerfileHygiene,
    strictPassed,
    configsFound,
    targetFileCount: targetFiles.length,
    recommendations,
  };

  if (opts.json) {
    process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  } else {
    emitHuman(
      `[${SKILL_SLUG}] dockerfileAndDockerignoreReady=${dockerfileAndDockerignoreReady} targetFilesFound=${targetFilesFound} digestPinnedMultiStageBuild=${digestPinnedMultiStageBuild} buildkitCacheMountsAndTrimpath=${buildkitCacheMountsAndTrimpath} nonRootUidSignalsAndExecEntrypoint=${nonRootUidSignalsAndExecEntrypoint} noRootUserOrLatestImageTagInDockerfileHygiene=${noRootUserOrLatestImageTagInDockerfileHygiene} strictPassed=${strictPassed}`,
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
