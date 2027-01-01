# MSBuild — Detailed Architecture Guide (MSBuild XML / Directory.Build.props, Central Package Management & Deterministic CI)

## 1. Centralized Solution Governance & Reproducible CI Builds

- Centralize `Nullable`, `ImplicitUsings`, `AnalysisLevel`, `TreatWarningsAsErrors`, and `UseArtifactsOutput` inside root `Directory.Build.props` so individual `.csproj` files stay lean and declarative.
- Enable Central Package Management (`ManagePackageVersionsCentrally=true`) paired with `RestorePackagesWithLockFile=true` and `RestoreLockedMode` in CI to pin transitive NuGet graphs deterministically.
- Set `Deterministic=true` and conditionally enable `ContinuousIntegrationBuild=true` when `CI` / `GITHUB_ACTIONS` is true so PDB paths and assembly timestamps remain bit-for-bit reproducible.
- Use `$(MSBuildThisFileDirectory)` for all solution-relative paths instead of fragile `..\..\` traversals that break when nested projects move.
- Isolate test-project overrides (`IsPackable=false`, relaxed doc warnings) in a `tests/Directory.Build.props` that explicitly imports the parent props via `$([MSBuild]::GetPathOfFileAbove(...))`.

## 2. Incremental Target Hygiene & Binary Log Diagnostics

- Declare explicit `Inputs` and `Outputs` attributes on every custom MSBuild `<Target>` so incremental builds skip up-to-date codegen steps instead of forcing full recompilation.
- Enable `EnforceCodeStyleInBuild=true` and `NuGetAuditMode=all` with `NuGetAuditLevel=moderate` so static analysis and vulnerable-package gates run identically locally and in CI.
- Capture `-bl:artifacts/msbuild.binlog` on CI failures and inspect target timings, item transforms, and skipped-target reasons rather than guessing from console logs.
- Pass `--no-restore` to `dotnet build` and `--no-build` to `dotnet test` in CI pipelines after a single locked `dotnet restore --locked-mode` stage.
- Avoid mutating files inside the source tree during custom targets; emit generated code exclusively under `$(IntermediateOutputPath)`.
