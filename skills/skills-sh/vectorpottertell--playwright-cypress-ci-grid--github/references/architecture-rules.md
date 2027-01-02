# GitHub — Detailed Architecture Guide (GitHub Actions YAML / Repository Governance, SHA-Pinned Workflows & SARIF Gates)

## 1. Least-Privilege Tokens, SHA Pinning & Injection Defense

- Set top-level `permissions: {}` on every GitHub Actions workflow and grant the exact minimum permissions per job (`contents: read`, `security-events: write`, `pull-requests: read`) so compromised steps cannot escalate.
- Pin every third-party action to an immutable 40-character commit SHA with an inline version comment (`actions/checkout@de0fac2e4500dabe0009e67214ff5f5447ce83dd # v6.0.2`) and disable `persist-credentials: false` unless pushing.
- Never interpolate untrusted GitHub event fields (`pull_request.title`, `comment.body`, `head_ref`) directly inside `run:` shell commands; pass them strictly through `env:` bindings and never checkout untrusted fork code inside `pull_request_target`.
- Configure Dependabot (`package-ecosystem: github-actions`) to raise weekly SHA-pinned bump pull requests so pinned actions stay patched without manual tracking.
- Attach `timeout-minutes` to every job and `concurrency` groups with `cancel-in-progress: true` on PR workflows to prevent stalled runners and wasted minutes.

## 2. Repository Rulesets, Merge Queue Parity & Security Telemetry

- Enforce GitHub Repository Rulesets on default and release branches requiring signed commits, CODEOWNERS approval for sensitive paths (`.github/workflows/`, `infra/`), and required status checks from Merge Queue-compatible workflows (`pull_request` + `merge_group`).
- Run `actions/dependency-review-action` on pull requests to block newly introduced high-severity vulnerabilities or disallowed licenses before merge.
- Emit static-analysis and credential-scanning results in standard SARIF format uploaded to GitHub Code Scanning so findings annotate exact PR diff lines.
- Restrict GitHub Environments (`staging`, `production`) with required reviewers and branch/tag deployment policies so secrets are never exposed to arbitrary pull request runs.
- Use `gh api` with explicit `--paginate` and retry backoff for repository automation instead of fragile screen-scraping or unauthenticated endpoints.
