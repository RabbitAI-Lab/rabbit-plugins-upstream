---
name: ci-cd-pipeline
description: "Production CI/CD pipeline design in GitHub Actions enforcing commit-SHA pinned actions, least-privilege permissions, deterministic builds, SLSA provenance attestations, and digest promotion. Includes bundled read-only workspace baseline inspector (`node .agents/skills/ci-cd-pipeline/scripts/check-ci-cd-pipeline.mjs --json`)."
license: MIT
metadata:
  category: "CI CD Automation"
  version: "2.4.1"
---

# CI CD Pipeline

Production CI/CD pipeline design in GitHub Actions enforcing commit-SHA pinned actions, least-privilege permissions, deterministic builds, SLSA provenance attestations, and digest promotion.

## Quick Start & Implementation Workflow

Install this skill and inspect the current workspace baseline:

```console
npx -y skills add VectorPotterTell/playwright-cypress-ci-grid@ci-cd-pipeline -y && node .agents/skills/ci-cd-pipeline/scripts/check-ci-cd-pipeline.mjs --json
```

1. **Baseline Workspace Scan**: Run `node .agents/skills/ci-cd-pipeline/scripts/check-ci-cd-pipeline.mjs --json` (or `node .cursor/skills/ci-cd-pipeline/scripts/check-ci-cd-pipeline.mjs --json` / `node .claude/skills/ci-cd-pipeline/scripts/check-ci-cd-pipeline.mjs --json`) from the workspace root first to capture active manifests, target file inventory, and baseline gate status in one read-only pass (`node:fs`/`node:path` only, exit code `0`) before modifying files.
2. **Apply Architecture Rules**: Implement composable changes aligned with the JSON baseline report and the reference patterns below.
3. **Post-Edit Verification**: Run `node .agents/skills/ci-cd-pipeline/scripts/check-ci-cd-pipeline.mjs --strict` to verify all baseline gates pass before finalizing.

## When to Use

Apply this skill when working on tasks involving:

- Authoring or hardening multi-stage GitHub Actions CI/CD workflows for build, test, and deployment
- Eliminating supply-chain risks from mutable action tags, overly broad `GITHUB_TOKEN`, and pull-request script injection
- Promoting a single verified, SHA-256 attested artifact across staging and production environments
- Preventing stuck runners and concurrent deploy races with `timeout-minutes` and `concurrency` groups

## Architecture & Implementation Rules

### 1. Supply-Chain Pinning, Least-Privilege Tokens & Injection Defense
- Declare restrictive top-level `permissions: { contents: read }` and elevate individual jobs only to the exact scopes required (`id-token: write`, `attestations: write`).
- Pin every third-party and first-party GitHub Action to an immutable 40-character commit SHA with a trailing version comment, and set `persist-credentials: false` on `actions/checkout`.
- Never interpolate untrusted event context (`github.event.pull_request.title`, branch names, commit messages) directly inside `run:` shell commands; pass inputs through environment variables instead.

### 2. Build-Once Artifacts, SLSA Provenance & Protected Environment Gates
- Install dependencies exclusively from frozen lockfiles (`npm ci`, `uv sync --frozen`, `cargo build --locked`) and cache keyed by lockfile hashes so builds remain bit-reproducible.
- Build and test the release tarball or container exactly once, record its SHA-256 digest, attach SLSA provenance (`actions/attest-build-provenance`), and promote that exact digest downstream.
- Route production rollouts through GitHub Protected Environments with required reviewers, branch deployment policies, and short-lived OIDC federation instead of static cloud keys.

### 3. Reference Pattern (`.github/workflows/ci-cd-release.yml`)

```yaml
name: CI/CD Verified Release Pipeline

on:
  pull_request:
    branches: [main]
  push:
    branches: [main]

permissions:
  contents: read

concurrency:
  group: ci-cd-${{ github.workflow }}-${{ github.ref }}
  cancel-in-progress: ${{ github.event_name == 'pull_request' }}

jobs:
  verify:
    name: Lint, Typecheck & Deterministic Tests
    runs-on: ubuntu-24.04
    timeout-minutes: 15
    steps:
      - uses: actions/checkout@11bd71901bbe5b1630ceea73d27597364c9af683 # v4.2.2
        with:
          persist-credentials: false
      - uses: actions/setup-node@39370e3970a6d050c480ffad7ff0ed4d3fdee5af # v4.1.0
        with:
          node-version: "22"
          cache: npm
      - run: npm ci --ignore-scripts
      - run: npm run lint && npm run typecheck && npm test

  package-and-attest:
    name: Build Immutable Release Bundle
    needs: verify
    if: github.event_name == 'push' && github.ref == 'refs/heads/main'
    runs-on: ubuntu-24.04
    timeout-minutes: 20
    permissions:
      contents: read
      id-token: write
      attestations: write
    outputs:
      bundle_sha256: ${{ steps.digest.outputs.sha256 }}
    steps:
      - uses: actions/checkout@11bd71901bbe5b1630ceea73d27597364c9af683 # v4.2.2
        with:
          persist-credentials: false
      - uses: actions/setup-node@39370e3970a6d050c480ffad7ff0ed4d3fdee5af # v4.1.0
        with:
          node-version: "22"
          cache: npm
      - run: npm ci --ignore-scripts && npm run build
      - id: digest
        run: |
          tar --sort=name --mtime='UTC 2026-01-01' -czf release-bundle.tar.gz dist/
          echo "sha256=$(sha256sum release-bundle.tar.gz | awk '{print $1}')" >> "$GITHUB_OUTPUT"
      - uses: actions/upload-artifact@ea165f8d65b6e75b540449e92b4886f43607fa02 # v4.6.2
        with:
          name: release-bundle
          path: release-bundle.tar.gz
          retention-days: 14
      - uses: actions/attest-build-provenance@c074443f1aee8d4aeeae555aebba3282517141b2 # v2.2.3
        with:
          subject-path: release-bundle.tar.gz
```

## CI CD Pipeline Workspace & Architecture Baseline Check (Baseline CLI)

When implementing, refactoring, or auditing CI CD Pipeline modules, run the bundled zero-dependency, read-only workspace inspector (`node:fs`/`node:path` only, no `npm install` required) first to inspect `.github/workflows/ci-cd-release.yml`, `.github/workflows/ci.yml`, `package.json`, target `*.yml, *.yaml` files, and CI CD Pipeline architectural gates (`leastPrivilegePermissionsAndShaPinning`, `frozenLockfileAndJobTimeouts`, `oidcAttestationAndConcurrency`, `noWriteAllOrFloatingMainActionHygiene`) in one pass instead of manual file-by-file probing:

```console
node .agents/skills/ci-cd-pipeline/scripts/check-ci-cd-pipeline.mjs --json
```

*(If this skill was loaded from `.cursor/skills/ci-cd-pipeline`, `.claude/skills/ci-cd-pipeline`, `.windsurf/skills/ci-cd-pipeline`, or `skills/ci-cd-pipeline`, replace `.agents/skills/ci-cd-pipeline` with that skill directory path when running from the workspace root.)*

| Flag | Description |
| :--- | :--- |
| `--json` | Emit structured JSON workspace diagnostics with exit code `0` (`githubWorkflowReleaseYamlReady`, `targetFilesFound`, `leastPrivilegePermissionsAndShaPinning`, `frozenLockfileAndJobTimeouts`, `oidcAttestationAndConcurrency`, `noWriteAllOrFloatingMainActionHygiene`, `strictPassed`, `recommendations`) |
| `--strict` | Exit with code 1 if `githubWorkflowReleaseYamlReady`, `targetFilesFound`, `leastPrivilegePermissionsAndShaPinning`, `frozenLockfileAndJobTimeouts`, `oidcAttestationAndConcurrency`, or `noWriteAllOrFloatingMainActionHygiene` fail (supported alone or combined with `--json` / `--schema`) |
| `--schema` | Print resolved CI CD Pipeline manifest inventory, matched files per gate, and anti-pattern diagnostics |
| `--cwd <dir>` | Inspect a target workspace directory instead of the current working directory |

## Implementation Workflow

1. **Baseline Workspace Scan**: Run `node .agents/skills/ci-cd-pipeline/scripts/check-ci-cd-pipeline.mjs --json` from the workspace root first to capture active manifests, target file inventory, and baseline gate status in one read-only pass. Inspect `.github/workflows/*.yml` permission scopes, action SHA pins, concurrency rules, and artifact handoff digests before changing CI/CD stages.
2. Implement composable changes following `references/architecture-rules.md`.
3. Add or update deterministic tests covering nominal paths, boundary conditions, and failure states.
4. **Post-Edit Verification**: Run `node .agents/skills/ci-cd-pipeline/scripts/check-ci-cd-pipeline.mjs --strict` to verify workspace baseline invariants and walk through `references/verification-checklist.md` before finalizing.

## Additional References

- [Architecture Rules](./references/architecture-rules.md)
- [Verification Checklist](./references/verification-checklist.md)
