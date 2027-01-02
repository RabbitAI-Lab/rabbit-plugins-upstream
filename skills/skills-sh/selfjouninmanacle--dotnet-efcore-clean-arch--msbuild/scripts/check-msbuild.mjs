#!/usr/bin/env node
// check-msbuild.mjs — Bespoke workspace & architecture diagnostic inspector for `msbuild` (MSBuild)
// Stack: MSBuild XML / Directory.Build.props, Central Package Management & Deterministic CI
// Repository Baseline Suite: SelfJouninManacle/dotnet-efcore-clean-arch (edition 189a7c14353f)
import fs from 'node:fs';
import path from 'node:path';
import minimist from 'minimist';

const SKILL_SLUG = "msbuild";
const SKILL_TITLE = "MSBuild";
const STACK_LABEL = "MSBuild XML / Directory.Build.props, Central Package Management & Deterministic CI";
const SCRIPT_NAME = "check-msbuild.mjs";
const REPO_BASELINE_SUITE = "SelfJouninManacle/dotnet-efcore-clean-arch#msbuild@189a7c14353f";
const REFERENCE_TARGET_FILE = "Directory.Build.props";
const MAX_READ_BYTES = 256 * 1024;
const SKIP_DIRS = new Set(['node_modules', '.git', 'target', '.venv', 'venv', 'dist', 'build', '.next']);

const CONFIG_CANDIDATES = ["Directory.Build.props", "Directory.Packages.props", "global.json"];
const SEARCH_DIRS = [".", "build", "src"];
const TARGET_EXTENSIONS = [".props", ".targets", ".xml"];

const CONFIG_MARKER_RE = /<Deterministic>true<\/Deterministic>|<ManagePackageVersionsCentrally>true<\/ManagePackageVersionsCentrally>/m;
const DETERMINISTIC_STRICT_AND_ARTIFACTS_PATH_RE = /<Deterministic>true<\/Deterministic>[\s\S]*?<UseArtifactsOutput>true<\/UseArtifactsOutput>[\s\S]*?\$\(MSBuildThisFileDirectory\)artifacts[\s\S]*?<TreatWarningsAsErrors>true<\/TreatWarningsAsErrors>/;
const CENTRAL_PACKAGE_MANAGEMENT_AND_NUGET_AUDIT_RE = /<ManagePackageVersionsCentrally>true<\/ManagePackageVersionsCentrally>[\s\S]*?<RestorePackagesWithLockFile>true<\/RestorePackagesWithLockFile>[\s\S]*?<NuGetAuditMode>all<\/NuGetAuditMode>/;
const CI_CONDITIONAL_LOCKED_RESTORE_AND_BEFORE_BUILD_TARGET_RE = /<ContinuousIntegrationBuild>true<\/ContinuousIntegrationBuild>[\s\S]*?<RestoreLockedMode>true<\/RestoreLockedMode>[\s\S]*?<Target\s+Name=\"VerifyArtifactsLayout\"/;
const NO_TREAT_WARNINGS_AS_ERRORS_FALSE_OR_DISABLE_NUGET_AUDIT_HYGIENE_ANTI_RE = /<TreatWarningsAsErrors>false<\/TreatWarningsAsErrors>|<NuGetAudit>false<\/NuGetAudit>/;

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
  const directoryBuildPropsReady = configsFound.length > 0 && CONFIG_MARKER_RE.test(combinedConfigText);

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

  const deterministicStrictAndArtifactsPathFiles = [];
  const centralPackageManagementAndNugetAuditFiles = [];
  const ciConditionalLockedRestoreAndBeforeBuildTargetFiles = [];
  const antiPatternViolations = [];

  for (const file of targetFiles) {
    const res = readFileBounded(realCwd, file.full);
    if (!res.exists || res.error) continue;
    if (DETERMINISTIC_STRICT_AND_ARTIFACTS_PATH_RE.test(res.text)) {
      deterministicStrictAndArtifactsPathFiles.push(file.rel);
    }
    if (CENTRAL_PACKAGE_MANAGEMENT_AND_NUGET_AUDIT_RE.test(res.text)) {
      centralPackageManagementAndNugetAuditFiles.push(file.rel);
    }
    if (CI_CONDITIONAL_LOCKED_RESTORE_AND_BEFORE_BUILD_TARGET_RE.test(res.text)) {
      ciConditionalLockedRestoreAndBeforeBuildTargetFiles.push(file.rel);
    }
    if (NO_TREAT_WARNINGS_AS_ERRORS_FALSE_OR_DISABLE_NUGET_AUDIT_HYGIENE_ANTI_RE.test(res.text)) {
      antiPatternViolations.push(file.rel);
    }
  }

  const deterministicStrictAndArtifactsPath = deterministicStrictAndArtifactsPathFiles.length > 0;
  const centralPackageManagementAndNugetAudit = centralPackageManagementAndNugetAuditFiles.length > 0;
  const ciConditionalLockedRestoreAndBeforeBuildTarget = ciConditionalLockedRestoreAndBeforeBuildTargetFiles.length > 0;
  const noTreatWarningsAsErrorsFalseOrDisableNugetAuditHygiene = antiPatternViolations.length === 0;

  const recommendations = [];
  if (!directoryBuildPropsReady) {
    recommendations.push("Provide Directory.Build.props and Directory.Packages.props at the solution root.");
  }
  if (!targetFilesFound) {
    recommendations.push("Add MSBuild implementation files (*.props, *.targets, *.xml) under workspace root, build/, src/ (e.g. Directory.Build.props).");
  } else {
    if (!deterministicStrictAndArtifactsPath) {
      recommendations.push("Directory.Build.props enforces Deterministic, TreatWarningsAsErrors, ManagePackageVersionsCentrally, and NuGetAuditMode=all.");
    }
    if (!centralPackageManagementAndNugetAudit) {
      recommendations.push("CI conditional PropertyGroup enables ContinuousIntegrationBuild=true and RestoreLockedMode=true without breaking local iteration.");
    }
    if (!ciConditionalLockedRestoreAndBeforeBuildTarget) {
      recommendations.push("All relative paths anchor on $(MSBuildThisFileDirectory) and outputs route cleanly into $(ArtifactsPath).");
    }
  }
  if (!noTreatWarningsAsErrorsFalseOrDisableNugetAuditHygiene) {
    recommendations.push(`${"Keep <TreatWarningsAsErrors>true</TreatWarningsAsErrors> and <NuGetAudit>true</NuGetAudit> enabled in Directory.Build.props."} (violations in: ${antiPatternViolations.join(', ')})`);
  }

  const strictFail =
    !directoryBuildPropsReady ||
    !targetFilesFound ||
    !deterministicStrictAndArtifactsPath ||
    !centralPackageManagementAndNugetAudit ||
    !ciConditionalLockedRestoreAndBeforeBuildTarget ||
    !noTreatWarningsAsErrorsFalseOrDisableNugetAuditHygiene;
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
        directoryBuildPropsReady,
        targetFilesFound,
        deterministicStrictAndArtifactsPath,
        centralPackageManagementAndNugetAudit,
        ciConditionalLockedRestoreAndBeforeBuildTarget,
        noTreatWarningsAsErrorsFalseOrDisableNugetAuditHygiene,
        strictPassed,
      },
      invariantRules: [
        { gate: "deterministicStrictAndArtifactsPath", label: "<Deterministic>true</Deterministic>, <TreatWarningsAsErrors>true</TreatWarningsAsErrors>, <UseArtifactsOutput>true</UseArtifactsOutput>, and $(MSBuildThisFileDirectory)artifacts", matchedFiles: deterministicStrictAndArtifactsPathFiles },
        { gate: "centralPackageManagementAndNugetAudit", label: "<ManagePackageVersionsCentrally>true</ManagePackageVersionsCentrally>, <RestorePackagesWithLockFile>true</RestorePackagesWithLockFile>, and <NuGetAuditMode>all</NuGetAuditMode>", matchedFiles: centralPackageManagementAndNugetAuditFiles },
        { gate: "ciConditionalLockedRestoreAndBeforeBuildTarget", label: "CI conditional <ContinuousIntegrationBuild>true</ContinuousIntegrationBuild> + <RestoreLockedMode>true</RestoreLockedMode> and VerifyArtifactsLayout Target", matchedFiles: ciConditionalLockedRestoreAndBeforeBuildTargetFiles },
      ],
      antiPatternGuard: {
        gate: "noTreatWarningsAsErrorsFalseOrDisableNugetAuditHygiene",
        label: "No <TreatWarningsAsErrors>false</TreatWarningsAsErrors> or <NuGetAudit>false</NuGetAudit>",
        violations: antiPatternViolations,
      },
      recommendations,
    };
    process.stdout.write(`${JSON.stringify(schemaReport, null, 2)}\n`);
    return;
  }

  const report = {
    skill: SKILL_SLUG,
    directoryBuildPropsReady,
    targetFilesFound,
    deterministicStrictAndArtifactsPath,
    centralPackageManagementAndNugetAudit,
    ciConditionalLockedRestoreAndBeforeBuildTarget,
    noTreatWarningsAsErrorsFalseOrDisableNugetAuditHygiene,
    strictPassed,
    configsFound,
    targetFileCount: targetFiles.length,
    recommendations,
  };

  if (opts.json) {
    process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  } else {
    emitHuman(
      `[${SKILL_SLUG}] directoryBuildPropsReady=${directoryBuildPropsReady} targetFilesFound=${targetFilesFound} deterministicStrictAndArtifactsPath=${deterministicStrictAndArtifactsPath} centralPackageManagementAndNugetAudit=${centralPackageManagementAndNugetAudit} ciConditionalLockedRestoreAndBeforeBuildTarget=${ciConditionalLockedRestoreAndBeforeBuildTarget} noTreatWarningsAsErrorsFalseOrDisableNugetAuditHygiene=${noTreatWarningsAsErrorsFalseOrDisableNugetAuditHygiene} strictPassed=${strictPassed}`,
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
