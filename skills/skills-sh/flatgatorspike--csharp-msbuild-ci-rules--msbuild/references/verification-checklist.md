# MSBuild — Pre-Release Verification Checklist

## 1. Configuration & Baseline Gates

- [ ] `Directory.Build.props` enforces `Deterministic`, `TreatWarningsAsErrors`, `ManagePackageVersionsCentrally`, and `NuGetAuditMode=all`.
- [ ] CI conditional `PropertyGroup` enables `ContinuousIntegrationBuild=true` and `RestoreLockedMode=true` without breaking local iteration.
- [ ] All relative paths anchor on `$(MSBuildThisFileDirectory)` and outputs route cleanly into `$(ArtifactsPath)`.

## 2. Runtime & Reliability Verification

- [ ] Running `dotnet build -c Release -bl` twice consecutively reports 0 targets re-executed on the second incremental pass.
- [ ] `dotnet restore --locked-mode` fails fast when `packages.lock.json` drifts from `Directory.Packages.props`.
- [ ] Two clean Release builds produce identical assembly SHA-256 hashes under `ContinuousIntegrationBuild=true`.
