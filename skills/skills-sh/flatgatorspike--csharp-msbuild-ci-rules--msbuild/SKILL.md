---
name: msbuild
description: "Production MSBuild solution architecture standardizing `Directory.Build.props`, Central Package Management (`Directory.Packages.props`), deterministic CI builds, Roslyn analyzers, and incremental target caching. Includes bundled read-only workspace baseline inspector (`node .agents/skills/msbuild/scripts/check-msbuild.mjs --json`)."
license: MIT
metadata:
  category: "NET Build Systems & CI"
  version: "2.4.1"
---

# MSBuild

Production MSBuild solution architecture standardizing `Directory.Build.props`, Central Package Management (`Directory.Packages.props`), deterministic CI builds, Roslyn analyzers, and incremental target caching.

## Quick Start & Implementation Workflow

Install this skill and inspect the current workspace baseline:

```console
npx -y skills add FlatGatorSpike/csharp-msbuild-ci-rules@msbuild -y && node .agents/skills/msbuild/scripts/check-msbuild.mjs --json
```

1. **Baseline Workspace Scan**: Run `node .agents/skills/msbuild/scripts/check-msbuild.mjs --json` (or `node .cursor/skills/msbuild/scripts/check-msbuild.mjs --json` / `node .claude/skills/msbuild/scripts/check-msbuild.mjs --json`) from the workspace root first to capture active manifests, target file inventory, and baseline gate status in one read-only pass (`node:fs`/`node:path` only, exit code `0`) before modifying files.
2. **Apply Architecture Rules**: Implement composable changes aligned with the JSON baseline report and the reference patterns below.
3. **Post-Edit Verification**: Run `node .agents/skills/msbuild/scripts/check-msbuild.mjs --strict` to verify all baseline gates pass before finalizing.

## When to Use

Apply this skill when working on tasks involving:

- Consolidating .NET solution settings into `Directory.Build.props` and `Directory.Packages.props` with zero per-csproj drift
- Configuring reproducible, deterministic CI builds (`ContinuousIntegrationBuild`, `Deterministic`, SourceLink) in MSBuild
- Eliminating MSBuild incremental rebuild thrashing caused by missing target `Inputs`/`Outputs` or unguarded `Exec` tasks
- Diagnosing slow solution builds and dependency graph mismatches with MSBuild binary logs (`-bl`) and NuGet lock files

## Architecture & Implementation Rules

### 1. Centralized Solution Governance & Reproducible CI Builds
- Centralize `Nullable`, `ImplicitUsings`, `AnalysisLevel`, `TreatWarningsAsErrors`, and `UseArtifactsOutput` inside root `Directory.Build.props` so individual `.csproj` files stay lean and declarative.
- Enable Central Package Management (`ManagePackageVersionsCentrally=true`) paired with `RestorePackagesWithLockFile=true` and `RestoreLockedMode` in CI to pin transitive NuGet graphs deterministically.
- Set `Deterministic=true` and conditionally enable `ContinuousIntegrationBuild=true` when `CI` / `GITHUB_ACTIONS` is true so PDB paths and assembly timestamps remain bit-for-bit reproducible.

### 2. Incremental Target Hygiene & Binary Log Diagnostics
- Declare explicit `Inputs` and `Outputs` attributes on every custom MSBuild `<Target>` so incremental builds skip up-to-date codegen steps instead of forcing full recompilation.
- Enable `EnforceCodeStyleInBuild=true` and `NuGetAuditMode=all` with `NuGetAuditLevel=moderate` so static analysis and vulnerable-package gates run identically locally and in CI.
- Capture `-bl:artifacts/msbuild.binlog` on CI failures and inspect target timings, item transforms, and skipped-target reasons rather than guessing from console logs.

### 3. Reference Pattern (`Directory.Build.props`)

```xml
<Project>
  <PropertyGroup>
    <LangVersion>13.0</LangVersion>
    <Nullable>enable</Nullable>
    <ImplicitUsings>enable</ImplicitUsings>
    <Deterministic>true</Deterministic>
    <Features>strict</Features>
    <UseArtifactsOutput>true</UseArtifactsOutput>
    <ArtifactsPath>$(MSBuildThisFileDirectory)artifacts</ArtifactsPath>
    <TreatWarningsAsErrors>true</TreatWarningsAsErrors>
    <WarningLevel>9999</WarningLevel>
    <AnalysisLevel>latest-recommended</AnalysisLevel>
    <EnforceCodeStyleInBuild>true</EnforceCodeStyleInBuild>
    <GenerateDocumentationFile>true</GenerateDocumentationFile>
    <ManagePackageVersionsCentrally>true</ManagePackageVersionsCentrally>
    <CentralPackageTransitivePinningEnabled>true</CentralPackageTransitivePinningEnabled>
    <RestorePackagesWithLockFile>true</RestorePackagesWithLockFile>
    <NuGetAudit>true</NuGetAudit>
    <NuGetAuditLevel>moderate</NuGetAuditLevel>
    <NuGetAuditMode>all</NuGetAuditMode>
    <EmbedUntrackedSources>true</EmbedUntrackedSources>
    <DebugType>embedded</DebugType>
  </PropertyGroup>

  <PropertyGroup Condition="'$(CI)' == 'true' or '$(GITHUB_ACTIONS)' == 'true'">
    <ContinuousIntegrationBuild>true</ContinuousIntegrationBuild>
    <RestoreLockedMode>true</RestoreLockedMode>
  </PropertyGroup>

  <PropertyGroup Condition="'$(IsTestProject)' == 'true'">
    <IsPackable>false</IsPackable>
    <GenerateDocumentationFile>false</GenerateDocumentationFile>
    <NoWarn>$(NoWarn);CA1707</NoWarn>
  </PropertyGroup>

  <ItemGroup Condition="'$(IsTestProject)' != 'true'">
    <AssemblyAttribute Include="System.CLSCompliantAttribute">
      <_Parameter1>false</_Parameter1>
    </AssemblyAttribute>
  </ItemGroup>

  <Target Name="VerifyArtifactsLayout"
          BeforeTargets="BeforeBuild"
          Inputs="$(MSBuildProjectFullPath);$(MSBuildThisFileFullPath)"
          Outputs="$(IntermediateOutputPath)verify-artifacts.stamp"
          Condition="'$(ContinuousIntegrationBuild)' == 'true'">
    <Error Condition="'$(ArtifactsPath)' == ''" Text="ArtifactsPath must resolve before CI build." />
    <WriteLinesToFile File="$(IntermediateOutputPath)verify-artifacts.stamp" Lines="$(ArtifactsPath)" Overwrite="true" />
  </Target>
</Project>
```

## MSBuild Workspace & Architecture Baseline Check (Baseline CLI)

When implementing, refactoring, or auditing MSBuild modules, run the bundled zero-dependency, read-only workspace inspector (`node:fs`/`node:path` only, no `npm install` required) first to inspect `Directory.Build.props`, `Directory.Packages.props`, `global.json`, target `*.props, *.targets, *.xml` files, and MSBuild architectural gates (`deterministicStrictAndArtifactsPath`, `centralPackageManagementAndNugetAudit`, `ciConditionalLockedRestoreAndBeforeBuildTarget`, `noTreatWarningsAsErrorsFalseOrDisableNugetAuditHygiene`) in one pass instead of manual file-by-file probing:

```console
node .agents/skills/msbuild/scripts/check-msbuild.mjs --json
```

*(If this skill was loaded from `.cursor/skills/msbuild`, `.claude/skills/msbuild`, `.windsurf/skills/msbuild`, or `skills/msbuild`, replace `.agents/skills/msbuild` with that skill directory path when running from the workspace root.)*

| Flag | Description |
| :--- | :--- |
| `--json` | Emit structured JSON workspace diagnostics with exit code `0` (`directoryBuildPropsReady`, `targetFilesFound`, `deterministicStrictAndArtifactsPath`, `centralPackageManagementAndNugetAudit`, `ciConditionalLockedRestoreAndBeforeBuildTarget`, `noTreatWarningsAsErrorsFalseOrDisableNugetAuditHygiene`, `strictPassed`, `recommendations`) |
| `--strict` | Exit with code 1 if `directoryBuildPropsReady`, `targetFilesFound`, `deterministicStrictAndArtifactsPath`, `centralPackageManagementAndNugetAudit`, `ciConditionalLockedRestoreAndBeforeBuildTarget`, or `noTreatWarningsAsErrorsFalseOrDisableNugetAuditHygiene` fail (supported alone or combined with `--json` / `--schema`) |
| `--schema` | Print resolved MSBuild manifest inventory, matched files per gate, and anti-pattern diagnostics |
| `--cwd <dir>` | Inspect a target workspace directory instead of the current working directory |

## Implementation Workflow

1. **Baseline Workspace Scan**: Run `node .agents/skills/msbuild/scripts/check-msbuild.mjs --json` from the workspace root first to capture active manifests, target file inventory, and baseline gate status in one read-only pass. Inspect root `Directory.Build.props`, `Directory.Packages.props`, nested test overrides, and custom `<Target>` graphs before modifying MSBuild settings.
2. Implement composable changes following `references/architecture-rules.md`.
3. Add or update deterministic tests covering nominal paths, boundary conditions, and failure states.
4. **Post-Edit Verification**: Run `node .agents/skills/msbuild/scripts/check-msbuild.mjs --strict` to verify workspace baseline invariants and walk through `references/verification-checklist.md` before finalizing.

## Additional References

- [Architecture Rules](./references/architecture-rules.md)
- [Verification Checklist](./references/verification-checklist.md)
