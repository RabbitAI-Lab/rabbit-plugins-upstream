# CI/CD — Pre-Release Verification Checklist

## 1. Configuration & Baseline Gates

- [ ] Release workflows authenticate via short-lived OIDC tokens (`id-token: write`) with zero static cloud access keys stored in secrets.
- [ ] Builds enforce frozen lockfile installation, generate SPDX SBOMs, and attach SLSA provenance attestations bound to immutable SHA-256 digests.
- [ ] Release concurrency groups set `cancel-in-progress: false` and target protected GitHub Environments.

## 2. Runtime & Reliability Verification

- [ ] Test release artifacts carry verifiable OCI revision labels and pass `gh attestation verify` against the pushed registry digest.
- [ ] Workflow static checks confirm no build secrets are embedded in `ARG`/`ENV` image layers.
- [ ] Downstream deployment jobs consume the exact emitted `@sha256:` digest rather than mutable `:latest` tags.
