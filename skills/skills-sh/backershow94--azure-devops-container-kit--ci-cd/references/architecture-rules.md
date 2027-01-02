# CI/CD — Detailed Architecture Guide (GitHub Actions OIDC / Immutable OCI Digests, SPDX SBOM & SLSA Attestations)

## 1. Keyless OIDC Authentication & Supply-Chain Attestation

- Authenticate CI release jobs to cloud registries and providers exclusively via short-lived OIDC tokens (`id-token: write`) bound to exact repository, branch/tag, and GitHub Environment subject claims.
- Generate an SPDX Software Bill of Materials (SBOM) and attach a signed SLSA build provenance attestation (`actions/attest-build-provenance`) keyed to the immutable artifact SHA-256 digest.
- Isolate CI build caches by branch trust tier so pull requests from unprivileged branches can read baseline caches without poisoning release build caches.
- Verify published provenance attestations (`gh attestation verify` or `cosign verify-attestation`) inside deployment admission controllers before allowing images into production clusters.
- Keep CI build logic in versioned repository scripts or Makefiles invoked by thin workflow YAML so engineers can reproduce CI builds locally without vendor lock-in.

## 2. Hermetic Builds, Lockfile Enforcement & Concurrency Serialization

- Install dependencies strictly from committed lockfiles (`npm ci`, `uv sync --frozen`, `go build -mod=readonly`, `cargo build --locked`) so CI never silently pulls drifted transitive packages.
- Serialize release workflows with `concurrency: { cancel-in-progress: false }` so overlapping release tags queue cleanly instead of aborting an in-flight registry push or state update.
- Emit deterministic build metadata (`org.opencontainers.image.revision`, `org.opencontainers.image.source`, `org.opencontainers.image.created`) as OCI labels and expose the exact `@sha256:` digest as a job output.
- Measure CI p50/p95 build duration and fail-fast cheap static gates (lint, typecheck, schema validation) before spinning up heavyweight container or matrix builds.
- Never leak secret values in build logs or OCI image layers — pass build secrets via BuildKit `--secret` mounts rather than `ARG` or `ENV` instructions.
