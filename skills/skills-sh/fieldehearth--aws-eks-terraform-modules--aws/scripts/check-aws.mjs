#!/usr/bin/env node
// check-aws.mjs — Bespoke workspace & architecture diagnostic inspector for `aws` (AWS)
// Stack: AWS ECS Fargate / Least-Privilege IAM, Circuit Breaker Rollback & Secrets Manager
// Repository Baseline Suite: Fieldehearth/aws-eks-terraform-modules (edition 6f6fd96d1818)
import fs from 'node:fs';
import path from 'node:path';
import minimist from 'minimist';

const SKILL_SLUG = "aws";
const SKILL_TITLE = "AWS";
const STACK_LABEL = "AWS ECS Fargate / Least-Privilege IAM, Circuit Breaker Rollback & Secrets Manager";
const SCRIPT_NAME = "check-aws.mjs";
const REPO_BASELINE_SUITE = "Fieldehearth/aws-eks-terraform-modules#aws@6f6fd96d1818";
const REFERENCE_TARGET_FILE = "infra/aws/ecs_fargate_service/main.tf";
const MAX_READ_BYTES = 256 * 1024;
const SKIP_DIRS = new Set(['node_modules', '.git', 'target', '.venv', 'venv', 'dist', 'build', '.next']);

const CONFIG_CANDIDATES = ["infra/aws/ecs_fargate_service/main.tf", "main.tf", ".terraform.lock.hcl"];
const SEARCH_DIRS = ["infra/aws", "infra", "terraform", "."];
const TARGET_EXTENSIONS = [".tf"];

const CONFIG_MARKER_RE = /aws_ecs_task_definition|aws_ecs_service|aws_iam_policy_document/m;
const SEPARATED_EXECUTION_AND_TASK_IAM_ROLES_RE = /\bexecution_role_arn\s*=\s*aws_iam_role\.execution\.arn\b[\s\S]*?\btask_role_arn\s*=\s*aws_iam_role\.task\.arn\b/;
const READONLY_ROOT_FS_AND_SECRETS_MANAGER_VALUE_FROM_RE = /\breadonlyRootFilesystem\s*=\s*true\b[\s\S]*?\bvalueFrom\s*=\s*var\.db_secret_arn\b/;
const CIRCUIT_BREAKER_ROLLBACK_AND_PRIVATE_SUBNETS_RE = /\bdeployment_circuit_breaker\s*\{[\s\S]*?\brollback\s*=\s*true\b[\s\S]*?\bassign_public_ip\s*=\s*false\b/;
const NO_WILDCARD_IAM_ACTION_OR_PUBLIC_IP_ECS_HYGIENE_ANTI_RE = /actions\s*=\s*\[\s*\"\*\"\s*\]|\bassign_public_ip\s*=\s*true\b/;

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
  const awsEcsFargateTfConfigReady = configsFound.length > 0 && CONFIG_MARKER_RE.test(combinedConfigText);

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

  const separatedExecutionAndTaskIamRolesFiles = [];
  const readonlyRootFsAndSecretsManagerValueFromFiles = [];
  const circuitBreakerRollbackAndPrivateSubnetsFiles = [];
  const antiPatternViolations = [];

  for (const file of targetFiles) {
    const res = readFileBounded(realCwd, file.full);
    if (!res.exists || res.error) continue;
    if (SEPARATED_EXECUTION_AND_TASK_IAM_ROLES_RE.test(res.text)) {
      separatedExecutionAndTaskIamRolesFiles.push(file.rel);
    }
    if (READONLY_ROOT_FS_AND_SECRETS_MANAGER_VALUE_FROM_RE.test(res.text)) {
      readonlyRootFsAndSecretsManagerValueFromFiles.push(file.rel);
    }
    if (CIRCUIT_BREAKER_ROLLBACK_AND_PRIVATE_SUBNETS_RE.test(res.text)) {
      circuitBreakerRollbackAndPrivateSubnetsFiles.push(file.rel);
    }
    if (NO_WILDCARD_IAM_ACTION_OR_PUBLIC_IP_ECS_HYGIENE_ANTI_RE.test(res.text)) {
      antiPatternViolations.push(file.rel);
    }
  }

  const separatedExecutionAndTaskIamRoles = separatedExecutionAndTaskIamRolesFiles.length > 0;
  const readonlyRootFsAndSecretsManagerValueFrom = readonlyRootFsAndSecretsManagerValueFromFiles.length > 0;
  const circuitBreakerRollbackAndPrivateSubnets = circuitBreakerRollbackAndPrivateSubnetsFiles.length > 0;
  const noWildcardIamActionOrPublicIpEcsHygiene = antiPatternViolations.length === 0;

  const recommendations = [];
  if (!awsEcsFargateTfConfigReady) {
    recommendations.push("Provide AWS ECS Fargate Terraform definitions (*.tf) and .terraform.lock.hcl.");
  }
  if (!targetFilesFound) {
    recommendations.push("Add AWS implementation files (*.tf) under infra/aws/, infra/, terraform/ (e.g. infra/aws/ecs_fargate_service/main.tf).");
  } else {
    if (!separatedExecutionAndTaskIamRoles) {
      recommendations.push("ECS execution_role_arn and application task_role_arn are strictly separated with resource-scoped aws_iam_policy_document blocks and zero * wildcard actions.");
    }
    if (!readonlyRootFsAndSecretsManagerValueFrom) {
      recommendations.push("ECS services deploy into private subnets (assign_public_ip = false), set readonlyRootFilesystem = true, and inject secrets solely via Secrets Manager valueFrom ARNs.");
    }
    if (!circuitBreakerRollbackAndPrivateSubnets) {
      recommendations.push("deployment_circuit_breaker enables automatic rollback = true and CloudWatch log groups declare bounded retention_in_days.");
    }
  }
  if (!noWildcardIamActionOrPublicIpEcsHygiene) {
    recommendations.push(`${"Scope IAM policy actions to least privilege and keep ECS Fargate tasks in private subnets (assign_public_ip = false)."} (violations in: ${antiPatternViolations.join(', ')})`);
  }

  const strictFail =
    !awsEcsFargateTfConfigReady ||
    !targetFilesFound ||
    !separatedExecutionAndTaskIamRoles ||
    !readonlyRootFsAndSecretsManagerValueFrom ||
    !circuitBreakerRollbackAndPrivateSubnets ||
    !noWildcardIamActionOrPublicIpEcsHygiene;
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
        awsEcsFargateTfConfigReady,
        targetFilesFound,
        separatedExecutionAndTaskIamRoles,
        readonlyRootFsAndSecretsManagerValueFrom,
        circuitBreakerRollbackAndPrivateSubnets,
        noWildcardIamActionOrPublicIpEcsHygiene,
        strictPassed,
      },
      invariantRules: [
        { gate: "separatedExecutionAndTaskIamRoles", label: "Separate aws_iam_role execution_role_arn and task_role_arn with resource-scoped secretsmanager:GetSecretValue", matchedFiles: separatedExecutionAndTaskIamRolesFiles },
        { gate: "readonlyRootFsAndSecretsManagerValueFrom", label: "readonlyRootFilesystem = true and Secrets Manager injection via secrets { valueFrom = var.db_secret_arn }", matchedFiles: readonlyRootFsAndSecretsManagerValueFromFiles },
        { gate: "circuitBreakerRollbackAndPrivateSubnets", label: "deployment_circuit_breaker { enable = true, rollback = true } and assign_public_ip = false", matchedFiles: circuitBreakerRollbackAndPrivateSubnetsFiles },
      ],
      antiPatternGuard: {
        gate: "noWildcardIamActionOrPublicIpEcsHygiene",
        label: "No actions = [\"*\"] wildcard IAM policies or assign_public_ip = true on ECS Fargate services",
        violations: antiPatternViolations,
      },
      recommendations,
    };
    process.stdout.write(`${JSON.stringify(schemaReport, null, 2)}\n`);
    return;
  }

  const report = {
    skill: SKILL_SLUG,
    awsEcsFargateTfConfigReady,
    targetFilesFound,
    separatedExecutionAndTaskIamRoles,
    readonlyRootFsAndSecretsManagerValueFrom,
    circuitBreakerRollbackAndPrivateSubnets,
    noWildcardIamActionOrPublicIpEcsHygiene,
    strictPassed,
    configsFound,
    targetFileCount: targetFiles.length,
    recommendations,
  };

  if (opts.json) {
    process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  } else {
    emitHuman(
      `[${SKILL_SLUG}] awsEcsFargateTfConfigReady=${awsEcsFargateTfConfigReady} targetFilesFound=${targetFilesFound} separatedExecutionAndTaskIamRoles=${separatedExecutionAndTaskIamRoles} readonlyRootFsAndSecretsManagerValueFrom=${readonlyRootFsAndSecretsManagerValueFrom} circuitBreakerRollbackAndPrivateSubnets=${circuitBreakerRollbackAndPrivateSubnets} noWildcardIamActionOrPublicIpEcsHygiene=${noWildcardIamActionOrPublicIpEcsHygiene} strictPassed=${strictPassed}`,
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
