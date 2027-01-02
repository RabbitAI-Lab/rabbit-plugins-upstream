#!/usr/bin/env node
// check-github.mjs — Bespoke workspace & architecture diagnostic inspector for `github` (GitHub)
// Stack: GitHub Actions YAML / Repository Governance, SHA-Pinned Workflows & SARIF Gates
// Repository Baseline Suite: VectorPotterTell/playwright-cypress-ci-grid (edition 8c774f173c51)
import fs from 'node:fs';
import path from 'node:path';
import minimist from 'minimist';

const SKILL_SLUG = "github";
const SKILL_TITLE = "GitHub";
const STACK_LABEL = "GitHub Actions YAML / Repository Governance, SHA-Pinned Workflows & SARIF Gates";
const SCRIPT_NAME = "check-github.mjs";
const REPO_BASELINE_SUITE = "VectorPotterTell/playwright-cypress-ci-grid#github@8c774f173c51";
const REFERENCE_TARGET_FILE = ".github/workflows/pr-security-and-merge-gate.yml";
const MAX_READ_BYTES = 256 * 1024;
const SKIP_DIRS = new Set(['node_modules', '.git', 'target', '.venv', 'venv', 'dist', 'build', '.next']);

const CONFIG_CANDIDATES = [".github/workflows/pr-security-and-merge-gate.yml", ".github/CODEOWNERS", "package.json"];
const SEARCH_DIRS = [".github/workflows", ".github"];
const TARGET_EXTENSIONS = [".yml", ".yaml"];

const CONFIG_MARKER_RE = /merge_group\s*:|permissions\s*:\s*\{\}|dependency-review-action/m;
const PULL_REQUEST_AND_MERGE_GROUP_TRIGGERS_WITH_EMPTY_ROOT_PERMS_RE = /\bpull_request:[\s\S]*?\bmerge_group:[\s\S]*?\bpermissions:\s*\{\}[\s\S]*?actions\/checkout@[0-9a-f]{40}/;
const DEPENDENCY_REVIEW_AND_ENV_BOUND_UNTRUSTED_METADATA_RE = /dependency-review-action@[0-9a-f]{40}[\s\S]*?PR_TITLE:\s*\$\{\{\s*github\.event\.pull_request\.title\s*\}\}/;
const CODEQL_SARIF_UPLOAD_GATE_RE = /github\/codeql-action\/upload-sarif@[0-9a-f]{40}[\s\S]*?\bsarif_file:/;
const NO_PULL_REQUEST_TARGET_WITH_HEAD_CHECKOUT_HYGIENE_ANTI_RE = /pull_request_target[\s\S]{0,200}github\.event\.pull_request\.head\.sha/;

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
  const githubPrMergeGateYamlReady = configsFound.length > 0 && CONFIG_MARKER_RE.test(combinedConfigText);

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

  const pullRequestAndMergeGroupTriggersWithEmptyRootPermsFiles = [];
  const dependencyReviewAndEnvBoundUntrustedMetadataFiles = [];
  const codeqlSarifUploadGateFiles = [];
  const antiPatternViolations = [];

  for (const file of targetFiles) {
    const res = readFileBounded(realCwd, file.full);
    if (!res.exists || res.error) continue;
    if (PULL_REQUEST_AND_MERGE_GROUP_TRIGGERS_WITH_EMPTY_ROOT_PERMS_RE.test(res.text)) {
      pullRequestAndMergeGroupTriggersWithEmptyRootPermsFiles.push(file.rel);
    }
    if (DEPENDENCY_REVIEW_AND_ENV_BOUND_UNTRUSTED_METADATA_RE.test(res.text)) {
      dependencyReviewAndEnvBoundUntrustedMetadataFiles.push(file.rel);
    }
    if (CODEQL_SARIF_UPLOAD_GATE_RE.test(res.text)) {
      codeqlSarifUploadGateFiles.push(file.rel);
    }
    if (NO_PULL_REQUEST_TARGET_WITH_HEAD_CHECKOUT_HYGIENE_ANTI_RE.test(res.text)) {
      antiPatternViolations.push(file.rel);
    }
  }

  const pullRequestAndMergeGroupTriggersWithEmptyRootPerms = pullRequestAndMergeGroupTriggersWithEmptyRootPermsFiles.length > 0;
  const dependencyReviewAndEnvBoundUntrustedMetadata = dependencyReviewAndEnvBoundUntrustedMetadataFiles.length > 0;
  const codeqlSarifUploadGate = codeqlSarifUploadGateFiles.length > 0;
  const noPullRequestTargetWithHeadCheckoutHygiene = antiPatternViolations.length === 0;

  const recommendations = [];
  if (!githubPrMergeGateYamlReady) {
    recommendations.push("Provide a GitHub PR & merge_group security gate workflow under .github/workflows/*.yml.");
  }
  if (!targetFilesFound) {
    recommendations.push("Add GitHub implementation files (*.yml, *.yaml) under .github/workflows/, .github/ (e.g. .github/workflows/pr-security-and-merge-gate.yml).");
  } else {
    if (!pullRequestAndMergeGroupTriggersWithEmptyRootPerms) {
      recommendations.push("Every workflow sets top-level permissions: {}, explicit timeout-minutes, and pins every uses: action to a full 40-char commit SHA.");
    }
    if (!dependencyReviewAndEnvBoundUntrustedMetadata) {
      recommendations.push("All actions/checkout steps set persist-credentials: false, and untrusted event metadata is passed exclusively via env: rather than inline shell expressions.");
    }
    if (!codeqlSarifUploadGate) {
      recommendations.push("Workflows listen on both pull_request and merge_group where GitHub Merge Queue is enabled.");
    }
  }
  if (!noPullRequestTargetWithHeadCheckoutHygiene) {
    recommendations.push(`${"Never check out untrusted PR head commits inside a privileged pull_request_target workflow."} (violations in: ${antiPatternViolations.join(', ')})`);
  }

  const strictFail =
    !githubPrMergeGateYamlReady ||
    !targetFilesFound ||
    !pullRequestAndMergeGroupTriggersWithEmptyRootPerms ||
    !dependencyReviewAndEnvBoundUntrustedMetadata ||
    !codeqlSarifUploadGate ||
    !noPullRequestTargetWithHeadCheckoutHygiene;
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
        githubPrMergeGateYamlReady,
        targetFilesFound,
        pullRequestAndMergeGroupTriggersWithEmptyRootPerms,
        dependencyReviewAndEnvBoundUntrustedMetadata,
        codeqlSarifUploadGate,
        noPullRequestTargetWithHeadCheckoutHygiene,
        strictPassed,
      },
      invariantRules: [
        { gate: "pullRequestAndMergeGroupTriggersWithEmptyRootPerms", label: "Triggers on both pull_request and merge_group with root permissions: {} and 40-SHA checkout", matchedFiles: pullRequestAndMergeGroupTriggersWithEmptyRootPermsFiles },
        { gate: "dependencyReviewAndEnvBoundUntrustedMetadata", label: "actions/dependency-review-action and untrusted PR metadata bound via env: instead of inline shell", matchedFiles: dependencyReviewAndEnvBoundUntrustedMetadataFiles },
        { gate: "codeqlSarifUploadGate", label: "SARIF security report upload via github/codeql-action/upload-sarif pinned to 40-char SHA", matchedFiles: codeqlSarifUploadGateFiles },
      ],
      antiPatternGuard: {
        gate: "noPullRequestTargetWithHeadCheckoutHygiene",
        label: "No dangerous pull_request_target combined with untrusted PR head ref checkout",
        violations: antiPatternViolations,
      },
      recommendations,
    };
    process.stdout.write(`${JSON.stringify(schemaReport, null, 2)}\n`);
    return;
  }

  const report = {
    skill: SKILL_SLUG,
    githubPrMergeGateYamlReady,
    targetFilesFound,
    pullRequestAndMergeGroupTriggersWithEmptyRootPerms,
    dependencyReviewAndEnvBoundUntrustedMetadata,
    codeqlSarifUploadGate,
    noPullRequestTargetWithHeadCheckoutHygiene,
    strictPassed,
    configsFound,
    targetFileCount: targetFiles.length,
    recommendations,
  };

  if (opts.json) {
    process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  } else {
    emitHuman(
      `[${SKILL_SLUG}] githubPrMergeGateYamlReady=${githubPrMergeGateYamlReady} targetFilesFound=${targetFilesFound} pullRequestAndMergeGroupTriggersWithEmptyRootPerms=${pullRequestAndMergeGroupTriggersWithEmptyRootPerms} dependencyReviewAndEnvBoundUntrustedMetadata=${dependencyReviewAndEnvBoundUntrustedMetadata} codeqlSarifUploadGate=${codeqlSarifUploadGate} noPullRequestTargetWithHeadCheckoutHygiene=${noPullRequestTargetWithHeadCheckoutHygiene} strictPassed=${strictPassed}`,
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
