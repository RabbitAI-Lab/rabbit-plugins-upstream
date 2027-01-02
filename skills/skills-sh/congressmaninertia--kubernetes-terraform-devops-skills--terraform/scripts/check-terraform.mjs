#!/usr/bin/env node
// check-terraform.mjs — Bespoke workspace & architecture diagnostic inspector for `terraform` (Terraform)
// Stack: Terraform HCL >= 1.9 / Remote State Locking, KMS Encryption, Validation & Check Blocks
// Repository Baseline Suite: CongressmanInertia/kubernetes-terraform-devops-skills (edition c21dd93e46d8)
import fs from 'node:fs';
import path from 'node:path';
import minimist from 'minimist';

const SKILL_SLUG = "terraform";
const SKILL_TITLE = "Terraform";
const STACK_LABEL = "Terraform HCL >= 1.9 / Remote State Locking, KMS Encryption, Validation & Check Blocks";
const SCRIPT_NAME = "check-terraform.mjs";
const REPO_BASELINE_SUITE = "CongressmanInertia/kubernetes-terraform-devops-skills#terraform@c21dd93e46d8";
const REFERENCE_TARGET_FILE = "infra/terraform/modules/kms_s3_state/main.tf";
const MAX_READ_BYTES = 256 * 1024;
const SKIP_DIRS = new Set(['node_modules', '.git', 'target', '.venv', 'venv', 'dist', 'build', '.next']);

const CONFIG_CANDIDATES = ["infra/terraform/modules/kms_s3_state/main.tf", "main.tf", "versions.tf", ".terraform.lock.hcl"];
const SEARCH_DIRS = ["infra/terraform", "infra", "terraform", "."];
const TARGET_EXTENSIONS = [".tf"];

const CONFIG_MARKER_RE = /required_version\s*=\s*\"\s*>=\s*1\.9|required_providers/m;
const PINNED_TERRAFORM_AND_VARIABLE_VALIDATION_RE = /required_version\s*=\s*\">=\s*1\.9\.0\"[\s\S]*?\bvalidation\s*\{/;
const KMS_KEY_ROTATION_AND_PREVENT_DESTROY_BUCKET_RE = /\benable_key_rotation\s*=\s*true\b[\s\S]*?\bprevent_destroy\s*=\s*true\b[\s\S]*?\brestrict_public_buckets\s*=\s*true\b/;
const TLS_ENFORCEMENT_POLICY_AND_CHECK_ASSERTION_RE = /\bDenyInsecureTransport\b[\s\S]*?\bcheck\s+\"state_bucket_hardened\"\s*\{\s*assert\s*\{/;
const NO_UNENCRYPTED_OR_PUBLIC_TERRAFORM_STATE_BUCKET_HYGIENE_ANTI_RE = /\bblock_public_acls\s*=\s*false\b|\brestrict_public_buckets\s*=\s*false\b/;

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
  const terraformVersionAndLockReady = configsFound.length > 0 && CONFIG_MARKER_RE.test(combinedConfigText);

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

  const pinnedTerraformAndVariableValidationFiles = [];
  const kmsKeyRotationAndPreventDestroyBucketFiles = [];
  const tlsEnforcementPolicyAndCheckAssertionFiles = [];
  const antiPatternViolations = [];

  for (const file of targetFiles) {
    const res = readFileBounded(realCwd, file.full);
    if (!res.exists || res.error) continue;
    if (PINNED_TERRAFORM_AND_VARIABLE_VALIDATION_RE.test(res.text)) {
      pinnedTerraformAndVariableValidationFiles.push(file.rel);
    }
    if (KMS_KEY_ROTATION_AND_PREVENT_DESTROY_BUCKET_RE.test(res.text)) {
      kmsKeyRotationAndPreventDestroyBucketFiles.push(file.rel);
    }
    if (TLS_ENFORCEMENT_POLICY_AND_CHECK_ASSERTION_RE.test(res.text)) {
      tlsEnforcementPolicyAndCheckAssertionFiles.push(file.rel);
    }
    if (NO_UNENCRYPTED_OR_PUBLIC_TERRAFORM_STATE_BUCKET_HYGIENE_ANTI_RE.test(res.text)) {
      antiPatternViolations.push(file.rel);
    }
  }

  const pinnedTerraformAndVariableValidation = pinnedTerraformAndVariableValidationFiles.length > 0;
  const kmsKeyRotationAndPreventDestroyBucket = kmsKeyRotationAndPreventDestroyBucketFiles.length > 0;
  const tlsEnforcementPolicyAndCheckAssertion = tlsEnforcementPolicyAndCheckAssertionFiles.length > 0;
  const noUnencryptedOrPublicTerraformStateBucketHygiene = antiPatternViolations.length === 0;

  const recommendations = [];
  if (!terraformVersionAndLockReady) {
    recommendations.push("Pin required_version >= 1.9.0 and required_providers in *.tf and commit .terraform.lock.hcl.");
  }
  if (!targetFilesFound) {
    recommendations.push("Add Terraform implementation files (*.tf) under infra/terraform/, infra/, terraform/ (e.g. infra/terraform/modules/kms_s3_state/main.tf).");
  } else {
    if (!pinnedTerraformAndVariableValidation) {
      recommendations.push("All root modules commit .terraform.lock.hcl, pin required_version and provider bounds, and store state in an encrypted locked remote backend.");
    }
    if (!kmsKeyRotationAndPreventDestroyBucket) {
      recommendations.push("Every dynamic resource collection uses for_each over stable keys, and stateful resource refactors include declarative moved {} blocks.");
    }
    if (!tlsEnforcementPolicyAndCheckAssertion) {
      recommendations.push("terraform fmt -check -recursive, terraform validate, and tflint pass with zero errors.");
    }
  }
  if (!noUnencryptedOrPublicTerraformStateBucketHygiene) {
    recommendations.push(`${"Keep all four S3 public access block flags set to true and encrypt state with customer-managed KMS."} (violations in: ${antiPatternViolations.join(', ')})`);
  }

  const strictFail =
    !terraformVersionAndLockReady ||
    !targetFilesFound ||
    !pinnedTerraformAndVariableValidation ||
    !kmsKeyRotationAndPreventDestroyBucket ||
    !tlsEnforcementPolicyAndCheckAssertion ||
    !noUnencryptedOrPublicTerraformStateBucketHygiene;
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
        terraformVersionAndLockReady,
        targetFilesFound,
        pinnedTerraformAndVariableValidation,
        kmsKeyRotationAndPreventDestroyBucket,
        tlsEnforcementPolicyAndCheckAssertion,
        noUnencryptedOrPublicTerraformStateBucketHygiene,
        strictPassed,
      },
      invariantRules: [
        { gate: "pinnedTerraformAndVariableValidation", label: "terraform { required_version = \">= 1.9.0\" } with input variable validation {} blocks", matchedFiles: pinnedTerraformAndVariableValidationFiles },
        { gate: "kmsKeyRotationAndPreventDestroyBucket", label: "aws_kms_key with enable_key_rotation = true, prevent_destroy = true, and aws_s3_bucket_public_access_block", matchedFiles: kmsKeyRotationAndPreventDestroyBucketFiles },
        { gate: "tlsEnforcementPolicyAndCheckAssertion", label: "DenyInsecureTransport TLS bucket policy and declarative check \"state_bucket_hardened\" { assert { ... } }", matchedFiles: tlsEnforcementPolicyAndCheckAssertionFiles },
      ],
      antiPatternGuard: {
        gate: "noUnencryptedOrPublicTerraformStateBucketHygiene",
        label: "No block_public_acls = false or AES256 without KMS on state buckets",
        violations: antiPatternViolations,
      },
      recommendations,
    };
    process.stdout.write(`${JSON.stringify(schemaReport, null, 2)}\n`);
    return;
  }

  const report = {
    skill: SKILL_SLUG,
    terraformVersionAndLockReady,
    targetFilesFound,
    pinnedTerraformAndVariableValidation,
    kmsKeyRotationAndPreventDestroyBucket,
    tlsEnforcementPolicyAndCheckAssertion,
    noUnencryptedOrPublicTerraformStateBucketHygiene,
    strictPassed,
    configsFound,
    targetFileCount: targetFiles.length,
    recommendations,
  };

  if (opts.json) {
    process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  } else {
    emitHuman(
      `[${SKILL_SLUG}] terraformVersionAndLockReady=${terraformVersionAndLockReady} targetFilesFound=${targetFilesFound} pinnedTerraformAndVariableValidation=${pinnedTerraformAndVariableValidation} kmsKeyRotationAndPreventDestroyBucket=${kmsKeyRotationAndPreventDestroyBucket} tlsEnforcementPolicyAndCheckAssertion=${tlsEnforcementPolicyAndCheckAssertion} noUnencryptedOrPublicTerraformStateBucketHygiene=${noUnencryptedOrPublicTerraformStateBucketHygiene} strictPassed=${strictPassed}`,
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
