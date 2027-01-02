---
name: ci-cd
description: "Production CI/CD delivery architecture centered on keyless OIDC cloud federation, immutable digest-pinned artifacts, reproducible builds, SPDX SBOM generation, and cryptographically signed SLSA build provenance. Includes bundled read-only workspace baseline inspector (`node .agents/skills/ci-cd/scripts/check-ci-cd.mjs --json`)."
license: MIT
metadata:
  category: "CI/CD Automation"
  version: "2.4.1"
---

# CI/CD

Production CI/CD delivery architecture centered on keyless OIDC cloud federation, immutable digest-pinned artifacts, reproducible builds, SPDX SBOM generation, and cryptographically signed SLSA build provenance.

## Quick Start & Implementation Workflow

Install this skill and inspect the current workspace baseline:

```console
npx -y skills add BackerShow94/azure-devops-container-kit@ci-cd -y && node .agents/skills/ci-cd/scripts/check-ci-cd.mjs --json
```

1. **Baseline Workspace Scan**: Run `node .agents/skills/ci-cd/scripts/check-ci-cd.mjs --json` (or `node .cursor/skills/ci-cd/scripts/check-ci-cd.mjs --json` / `node .claude/skills/ci-cd/scripts/check-ci-cd.mjs --json`) from the workspace root first to capture active manifests, target file inventory, and baseline gate status in one read-only pass (`node:fs`/`node:path` only, exit code `0`) before modifying files.
2. **Apply Architecture Rules**: Implement composable changes aligned with the JSON baseline report and the reference patterns below.
3. **Post-Edit Verification**: Run `node .agents/skills/ci-cd/scripts/check-ci-cd.mjs --strict` to verify all baseline gates pass before finalizing.

## When to Use

Apply this skill when working on tasks involving:

- Replacing static long-lived cloud access keys in CI/CD with short-lived OIDC workload identity federation
- Building immutable OCI container images or release tarballs with SPDX SBOMs and SLSA provenance attestations
- Designing fast, deterministic CI caches that isolate untrusted PR keys from trusted release build caches
- Enforcing environment-gated promotion workflows with verifiable cryptographic artifact digests

## Architecture & Implementation Rules

### 1. Keyless OIDC Authentication & Supply-Chain Attestation
- Authenticate CI release jobs to cloud registries and providers exclusively via short-lived OIDC tokens (`id-token: write`) bound to exact repository, branch/tag, and GitHub Environment subject claims.
- Generate an SPDX Software Bill of Materials (SBOM) and attach a signed SLSA build provenance attestation (`actions/attest-build-provenance`) keyed to the immutable artifact SHA-256 digest.
- Isolate CI build caches by branch trust tier so pull requests from unprivileged branches can read baseline caches without poisoning release build caches.

### 2. Hermetic Builds, Lockfile Enforcement & Concurrency Serialization
- Install dependencies strictly from committed lockfiles (`npm ci`, `uv sync --frozen`, `go build -mod=readonly`, `cargo build --locked`) so CI never silently pulls drifted transitive packages.
- Serialize release workflows with `concurrency: { cancel-in-progress: false }` so overlapping release tags queue cleanly instead of aborting an in-flight registry push or state update.
- Emit deterministic build metadata (`org.opencontainers.image.revision`, `org.opencontainers.image.source`, `org.opencontainers.image.created`) as OCI labels and expose the exact `@sha256:` digest as a job output.

### 3. Reference Pattern (`.github/workflows/oidc-container-release.yml`)

```yaml
name: OIDC Immutable Container Release

on:
  push:
    tags:
      - 'v[0-9]+.[0-9]+.[0-9]+'

permissions: {}

concurrency:
  group: oci-release-${{ github.ref }}
  cancel-in-progress: false

env:
  REGISTRY: ghcr.io
  IMAGE_NAME: ${{ github.repository }}/ledger-api

jobs:
  build-attest-publish:
    name: Build, SBOM, and Attest OCI Artifact
    runs-on: ubuntu-24.04
    environment: release-registry
    timeout-minutes: 25
    permissions:
      contents: read
      packages: write
      id-token: write
      attestations: write
    outputs:
      image_digest: ${{ steps.build.outputs.digest }}
    steps:
      - name: Checkout tagged release commit
        uses: actions/checkout@11bd71901bbe5b1630ceea73d27597364c9af683 # v4.2.2
        with:
          persist-credentials: false

      - name: Set up Docker Buildx
        uses: docker/setup-buildx-action@b5ca514318bd6ebac0fb2aedd5d36ec1b5c232a2 # v3.10.0

      - name: Authenticate to container registry via short-lived token
        uses: docker/login-action@74a5d142397b4f367a81961eba4e8cd7edddf772 # v3.4.0
        with:
          registry: ${{ env.REGISTRY }}
          username: ${{ github.actor }}
          password: ${{ secrets.GITHUB_TOKEN }}

      - name: Extract immutable OCI metadata
        id: meta
        uses: docker/metadata-action@902fa8ec7d6ecbf8d84d53849b23e1840041c006 # v5.7.0
        with:
          images: ${{ env.REGISTRY }}/${{ env.IMAGE_NAME }}
          tags: |
            type=semver,pattern={{version}}
            type=sha,prefix=sha-

      - name: Build and push image with SPDX SBOM
        id: build
        uses: docker/build-push-action@471d1dc4e07e5cdedd4c2171150001c434f0b7a4 # v6.15.0
        with:
          context: .
          file: deploy/Dockerfile.api
          push: true
          sbom: true
          provenance: mode=max
          tags: ${{ steps.meta.outputs.tags }}
          labels: ${{ steps.meta.outputs.labels }}
          cache-from: type=gha,scope=release-api
          cache-to: type=gha,mode=max,scope=release-api

      - name: Generate SLSA build provenance attestation
        uses: actions/attest-build-provenance@c074443f1aee8d4aeeae555aebba3282517141b2 # v2.2.3
        with:
          subject-name: ${{ env.REGISTRY }}/${{ env.IMAGE_NAME }}
          subject-digest: ${{ steps.build.outputs.digest }}
          push-to-registry: true
```

## CI/CD Workspace & Architecture Baseline Check (Baseline CLI)

When implementing, refactoring, or auditing CI/CD modules, run the bundled zero-dependency, read-only workspace inspector (`node:fs`/`node:path` only, no `npm install` required) first to inspect `.github/workflows/oidc-container-release.yml`, `package.json`, target `*.yml, *.yaml` files, and CI/CD architectural gates (`nonCancelingReleaseConcurrencyAndProtectedEnv`, `buildxSbomAndMaxProvenance`, `digestBoundProvenanceAttestation`, `noStaticLongLivedCloudKeysInReleaseHygiene`) in one pass instead of manual file-by-file probing:

```console
node .agents/skills/ci-cd/scripts/check-ci-cd.mjs --json
```

*(If this skill was loaded from `.cursor/skills/ci-cd`, `.claude/skills/ci-cd`, `.windsurf/skills/ci-cd`, or `skills/ci-cd`, replace `.agents/skills/ci-cd` with that skill directory path when running from the workspace root.)*

| Flag | Description |
| :--- | :--- |
| `--json` | Emit structured JSON workspace diagnostics with exit code `0` (`oidcContainerReleaseWorkflowReady`, `targetFilesFound`, `nonCancelingReleaseConcurrencyAndProtectedEnv`, `buildxSbomAndMaxProvenance`, `digestBoundProvenanceAttestation`, `noStaticLongLivedCloudKeysInReleaseHygiene`, `strictPassed`, `recommendations`) |
| `--strict` | Exit with code 1 if `oidcContainerReleaseWorkflowReady`, `targetFilesFound`, `nonCancelingReleaseConcurrencyAndProtectedEnv`, `buildxSbomAndMaxProvenance`, `digestBoundProvenanceAttestation`, or `noStaticLongLivedCloudKeysInReleaseHygiene` fail (supported alone or combined with `--json` / `--schema`) |
| `--schema` | Print resolved CI/CD manifest inventory, matched files per gate, and anti-pattern diagnostics |
| `--cwd <dir>` | Inspect a target workspace directory instead of the current working directory |

## Implementation Workflow

1. **Baseline Workspace Scan**: Run `node .agents/skills/ci-cd/scripts/check-ci-cd.mjs --json` from the workspace root first to capture active manifests, target file inventory, and baseline gate status in one read-only pass. Inspect existing release workflows, OIDC trust policies, lockfile installation commands, and artifact digest handoffs before editing CI/CD definitions.
2. Implement composable changes following `references/architecture-rules.md`.
3. Add or update deterministic tests covering nominal paths, boundary conditions, and failure states.
4. **Post-Edit Verification**: Run `node .agents/skills/ci-cd/scripts/check-ci-cd.mjs --strict` to verify workspace baseline invariants and walk through `references/verification-checklist.md` before finalizing.

## Additional References

- [Architecture Rules](./references/architecture-rules.md)
- [Verification Checklist](./references/verification-checklist.md)
