# CI CD Pipeline — Pre-Release Verification Checklist

## 1. Configuration & Baseline Gates

- [ ] Top-level workflow declares `permissions: { contents: read }` and every external `uses:` step pins a 40-char commit SHA.
- [ ] Every job sets explicit `timeout-minutes`, uses frozen lockfile installs, and passes dynamic inputs via `env:` instead of inline shell interpolation.
- [ ] Production deployments require Protected Environments, OIDC federation, and `cancel-in-progress: false` concurrency.

## 2. Runtime & Reliability Verification

- [ ] `actionlint` and `zizmor` pass with zero errors or high-severity security findings across all workflow files.
- [ ] Release artifact tarball builds reproducibly and its SHA-256 digest matches the attached SLSA provenance attestation.
- [ ] Dry-run PR checks execute cleanly without accessing production secrets or leaving orphaned artifacts.
