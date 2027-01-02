#!/usr/bin/env node
// check-ci-cd.mjs — Bespoke workspace & architecture diagnostic inspector for `ci-cd` (CI/CD)
// Stack: GitHub Actions OIDC / Immutable OCI Digests, SPDX SBOM & SLSA Attestations
// Repository Baseline Suite: BackerShow94/azure-devops-container-kit (edition 0aeaa0ce9a53)
import fs from 'node:fs';
import path from 'node:path';
import minimist from 'minimist';

const SKILL_SLUG = "ci-cd";
const SKILL_TITLE = "CI/CD";
const STACK_LABEL = "GitHub Actions OIDC / Immutable OCI Digests, SPDX SBOM & SLSA Attestations";
const SCRIPT_NAME = "check-ci-cd.mjs";
const REPO_BASELINE_SUITE = "BackerShow94/azure-devops-container-kit#ci-cd@0aeaa0ce9a53";
const REFERENCE_TARGET_FILE = ".github/workflows/oidc-container-release.yml";
const MAX_READ_BYTES = 256 * 1024;
const SKIP_DIRS = new Set(['node_modules', '.git', 'target', '.venv', 'venv', 'dist', 'build', '.next']);

const CONFIG_CANDIDATES = [".github/workflows/oidc-container-release.yml", "package.json"];
const SEARCH_DIRS = [".github/workflows", ".github"];
const TARGET_EXTENSIONS = [".yml", ".yaml"];

const CONFIG_MARKER_RE = /id-token:\s*write|build-push-action|attest-build-provenance/m;
const NON_CANCELING_RELEASE_CONCURRENCY_AND_PROTECTED_ENV_RE = /\bcancel-in-progress:\s*false\b[\s\S]*?\benvironment:\s*release-registry\b[\s\S]*?\bid-token:\s*write\b/;
const BUILDX_SBOM_AND_MAX_PROVENANCE_RE = /docker\/build-push-action@[0-9a-f]{40}[\s\S]*?\bsbom:\s*true\b[\s\S]*?\bprovenance:\s*mode=max\b/;
const DIGEST_BOUND_PROVENANCE_ATTESTATION_RE = /actions\/attest-build-provenance@[0-9a-f]{40}[\s\S]*?\bsubject-digest:\s*\$\{\{\s*steps\.build\.outputs\.digest\s*\}\}/;
const NO_STATIC_LONG_LIVED_CLOUD_KEYS_IN_RELEASE_HYGIENE_ANTI_RE = /secrets\.AWS_SECRET_ACCESS_KEY|secrets\.DOCKER_PASSWORD/;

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
  const oidcContainerReleaseWorkflowReady = configsFound.length > 0 && CONFIG_MARKER_RE.test(combinedConfigText);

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

  const nonCancelingReleaseConcurrencyAndProtectedEnvFiles = [];
  const buildxSbomAndMaxProvenanceFiles = [];
  const digestBoundProvenanceAttestationFiles = [];
  const antiPatternViolations = [];

  for (const file of targetFiles) {
    const res = readFileBounded(realCwd, file.full);
    if (!res.exists || res.error) continue;
    if (NON_CANCELING_RELEASE_CONCURRENCY_AND_PROTECTED_ENV_RE.test(res.text)) {
      nonCancelingReleaseConcurrencyAndProtectedEnvFiles.push(file.rel);
    }
    if (BUILDX_SBOM_AND_MAX_PROVENANCE_RE.test(res.text)) {
      buildxSbomAndMaxProvenanceFiles.push(file.rel);
    }
    if (DIGEST_BOUND_PROVENANCE_ATTESTATION_RE.test(res.text)) {
      digestBoundProvenanceAttestationFiles.push(file.rel);
    }
    if (NO_STATIC_LONG_LIVED_CLOUD_KEYS_IN_RELEASE_HYGIENE_ANTI_RE.test(res.text)) {
      antiPatternViolations.push(file.rel);
    }
  }

  const nonCancelingReleaseConcurrencyAndProtectedEnv = nonCancelingReleaseConcurrencyAndProtectedEnvFiles.length > 0;
  const buildxSbomAndMaxProvenance = buildxSbomAndMaxProvenanceFiles.length > 0;
  const digestBoundProvenanceAttestation = digestBoundProvenanceAttestationFiles.length > 0;
  const noStaticLongLivedCloudKeysInReleaseHygiene = antiPatternViolations.length === 0;

  const recommendations = [];
  if (!oidcContainerReleaseWorkflowReady) {
    recommendations.push("Configure .github/workflows/oidc-container-release.yml with OIDC permissions and SHA-pinned actions.");
  }
  if (!targetFilesFound) {
    recommendations.push("Add CI/CD implementation files (*.yml, *.yaml) under .github/workflows/, .github/ (e.g. .github/workflows/oidc-container-release.yml).");
  } else {
    if (!nonCancelingReleaseConcurrencyAndProtectedEnv) {
      recommendations.push("Release workflows authenticate via short-lived OIDC tokens (id-token: write) with zero static cloud access keys stored in secrets.");
    }
    if (!buildxSbomAndMaxProvenance) {
      recommendations.push("Builds enforce frozen lockfile installation, generate SPDX SBOMs, and attach SLSA provenance attestations bound to immutable SHA-256 digests.");
    }
    if (!digestBoundProvenanceAttestation) {
      recommendations.push("Release concurrency groups set cancel-in-progress: false and target protected GitHub Environments.");
    }
  }
  if (!noStaticLongLivedCloudKeysInReleaseHygiene) {
    recommendations.push(`${"Authenticate release workflows with short-lived OIDC tokens instead of static long-lived cloud secrets."} (violations in: ${antiPatternViolations.join(', ')})`);
  }

  const strictFail =
    !oidcContainerReleaseWorkflowReady ||
    !targetFilesFound ||
    !nonCancelingReleaseConcurrencyAndProtectedEnv ||
    !buildxSbomAndMaxProvenance ||
    !digestBoundProvenanceAttestation ||
    !noStaticLongLivedCloudKeysInReleaseHygiene;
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
        oidcContainerReleaseWorkflowReady,
        targetFilesFound,
        nonCancelingReleaseConcurrencyAndProtectedEnv,
        buildxSbomAndMaxProvenance,
        digestBoundProvenanceAttestation,
        noStaticLongLivedCloudKeysInReleaseHygiene,
        strictPassed,
      },
      invariantRules: [
        { gate: "nonCancelingReleaseConcurrencyAndProtectedEnv", label: "concurrency cancel-in-progress: false with protected environment: release-registry and id-token: write", matchedFiles: nonCancelingReleaseConcurrencyAndProtectedEnvFiles },
        { gate: "buildxSbomAndMaxProvenance", label: "docker/build-push-action@<40-hex-sha> with sbom: true and provenance: mode=max", matchedFiles: buildxSbomAndMaxProvenanceFiles },
        { gate: "digestBoundProvenanceAttestation", label: "actions/attest-build-provenance@<40-hex-sha> bound to steps.build.outputs.digest", matchedFiles: digestBoundProvenanceAttestationFiles },
      ],
      antiPatternGuard: {
        gate: "noStaticLongLivedCloudKeysInReleaseHygiene",
        label: "No static AWS_SECRET_ACCESS_KEY orDOCKERHUB_PASSWORD secrets where OIDC/GITHUB_TOKEN applies",
        violations: antiPatternViolations,
      },
      recommendations,
    };
    process.stdout.write(`${JSON.stringify(schemaReport, null, 2)}\n`);
    return;
  }

  const report = {
    skill: SKILL_SLUG,
    oidcContainerReleaseWorkflowReady,
    targetFilesFound,
    nonCancelingReleaseConcurrencyAndProtectedEnv,
    buildxSbomAndMaxProvenance,
    digestBoundProvenanceAttestation,
    noStaticLongLivedCloudKeysInReleaseHygiene,
    strictPassed,
    configsFound,
    targetFileCount: targetFiles.length,
    recommendations,
  };

  if (opts.json) {
    process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  } else {
    emitHuman(
      `[${SKILL_SLUG}] oidcContainerReleaseWorkflowReady=${oidcContainerReleaseWorkflowReady} targetFilesFound=${targetFilesFound} nonCancelingReleaseConcurrencyAndProtectedEnv=${nonCancelingReleaseConcurrencyAndProtectedEnv} buildxSbomAndMaxProvenance=${buildxSbomAndMaxProvenance} digestBoundProvenanceAttestation=${digestBoundProvenanceAttestation} noStaticLongLivedCloudKeysInReleaseHygiene=${noStaticLongLivedCloudKeysInReleaseHygiene} strictPassed=${strictPassed}`,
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
