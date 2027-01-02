# CI CD Pipeline — Detailed Architecture Guide (GitHub Actions YAML / OIDC, SHA-Pinned Supply Chain & Digest Promotion)

## 1. Supply-Chain Pinning, Least-Privilege Tokens & Injection Defense

- Declare restrictive top-level `permissions: { contents: read }` and elevate individual jobs only to the exact scopes required (`id-token: write`, `attestations: write`).
- Pin every third-party and first-party GitHub Action to an immutable 40-character commit SHA with a trailing version comment, and set `persist-credentials: false` on `actions/checkout`.
- Never interpolate untrusted event context (`github.event.pull_request.title`, branch names, commit messages) directly inside `run:` shell commands; pass inputs through environment variables instead.
- Separate untrusted PR verification (`pull_request`) from privileged release credentials (`push` on protected branches/tags) so fork PRs cannot access deployment secrets.
- Enforce `timeout-minutes` on every job and use `concurrency` with `cancel-in-progress: true` on PR builds but `cancel-in-progress: false` on production deployment jobs.

## 2. Build-Once Artifacts, SLSA Provenance & Protected Environment Gates

- Install dependencies exclusively from frozen lockfiles (`npm ci`, `uv sync --frozen`, `cargo build --locked`) and cache keyed by lockfile hashes so builds remain bit-reproducible.
- Build and test the release tarball or container exactly once, record its SHA-256 digest, attach SLSA provenance (`actions/attest-build-provenance`), and promote that exact digest downstream.
- Route production rollouts through GitHub Protected Environments with required reviewers, branch deployment policies, and short-lived OIDC federation instead of static cloud keys.
- Verify the downloaded artifact SHA-256 against the upstream build job output before executing deployment commands to prevent artifact tampering between stages.
- Lint workflow files continuously with `actionlint` and `zizmor` in CI so syntax regressions and permission escalations fail before merge.
