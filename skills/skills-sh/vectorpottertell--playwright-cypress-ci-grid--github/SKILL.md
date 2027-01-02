---
name: github
description: "Production GitHub platform engineering covering least-privilege workflow tokens, full-SHA action pinning, safe `pull_request` execution boundaries, CODEOWNERS/ruleset enforcement, and automated SARIF security gates. Includes bundled read-only workspace baseline inspector (`node .agents/skills/github/scripts/check-github.mjs --json`)."
license: MIT
metadata:
  category: "Version Control"
  version: "2.4.1"
---

# GitHub

Production GitHub platform engineering covering least-privilege workflow tokens, full-SHA action pinning, safe `pull_request` execution boundaries, CODEOWNERS/ruleset enforcement, and automated SARIF security gates.

## Quick Start & Implementation Workflow

Install this skill and inspect the current workspace baseline:

```console
npx -y skills add VectorPotterTell/playwright-cypress-ci-grid@github -y && node .agents/skills/github/scripts/check-github.mjs --json
```

1. **Baseline Workspace Scan**: Run `node .agents/skills/github/scripts/check-github.mjs --json` (or `node .cursor/skills/github/scripts/check-github.mjs --json` / `node .claude/skills/github/scripts/check-github.mjs --json`) from the workspace root first to capture active manifests, target file inventory, and baseline gate status in one read-only pass (`node:fs`/`node:path` only, exit code `0`) before modifying files.
2. **Apply Architecture Rules**: Implement composable changes aligned with the JSON baseline report and the reference patterns below.
3. **Post-Edit Verification**: Run `node .agents/skills/github/scripts/check-github.mjs --strict` to verify all baseline gates pass before finalizing.

## When to Use

Apply this skill when working on tasks involving:

- Hardening GitHub Actions workflows with zero-default `permissions: {}`, full 40-char commit SHA pinning, and concurrency guards
- Preventing untrusted fork script injection (`pull_request_target`, `${{ github.event.pull_request.title }}` shell interpolation)
- Configuring GitHub branch rulesets, Merge Queue checks, `CODEOWNERS`, Dependabot, and CodeQL/SARIF uploads
- Automating pull request verification, dependency review, and issue/release triage via GitHub CLI (`gh`) and REST/GraphQL APIs

## Architecture & Implementation Rules

### 1. Least-Privilege Tokens, SHA Pinning & Injection Defense
- Set top-level `permissions: {}` on every GitHub Actions workflow and grant the exact minimum permissions per job (`contents: read`, `security-events: write`, `pull-requests: read`) so compromised steps cannot escalate.
- Pin every third-party action to an immutable 40-character commit SHA with an inline version comment (`actions/checkout@de0fac2e4500dabe0009e67214ff5f5447ce83dd # v6.0.2`) and disable `persist-credentials: false` unless pushing.
- Never interpolate untrusted GitHub event fields (`pull_request.title`, `comment.body`, `head_ref`) directly inside `run:` shell commands; pass them strictly through `env:` bindings and never checkout untrusted fork code inside `pull_request_target`.

### 2. Repository Rulesets, Merge Queue Parity & Security Telemetry
- Enforce GitHub Repository Rulesets on default and release branches requiring signed commits, CODEOWNERS approval for sensitive paths (`.github/workflows/`, `infra/`), and required status checks from Merge Queue-compatible workflows (`pull_request` + `merge_group`).
- Run `actions/dependency-review-action` on pull requests to block newly introduced high-severity vulnerabilities or disallowed licenses before merge.
- Emit static-analysis and credential-scanning results in standard SARIF format uploaded to GitHub Code Scanning so findings annotate exact PR diff lines.

### 3. Reference Pattern (`.github/workflows/pr-security-and-merge-gate.yml`)

```yaml
name: PR Security and Merge Gate

on:
  pull_request:
    branches:
      - main
  merge_group:
    branches:
      - main

permissions: {}

concurrency:
  group: pr-gate-${{ github.workflow }}-${{ github.event.pull_request.number || github.ref }}
  cancel-in-progress: true

jobs:
  verify-and-audit:
    name: Build, Test, and Dependency Review
    runs-on: ubuntu-24.04
    timeout-minutes: 15
    permissions:
      contents: read
      pull-requests: read
      security-events: write
    steps:
      - name: Checkout repository without persisted credentials
        uses: actions/checkout@11bd71901bbe5b1630ceea73d27597364c9af683 # v4.2.2
        with:
          persist-credentials: false
          fetch-depth: 0

      - name: Dependency review gate on pull requests
        if: github.event_name == 'pull_request'
        uses: actions/dependency-review-action@3c4e373a0542c8398e333a4f7822367652490226 # v4.5.0
        with:
          fail-on-severity: high
          deny-licenses: GPL-3.0, AGPL-3.0

      - name: Safe metadata inspection via env binding
        env:
          PR_TITLE: ${{ github.event.pull_request.title }}
          EVENT_NAME: ${{ github.event_name }}
        run: |
          set -euo pipefail
          printf 'Event: %s\n' "$EVENT_NAME"
          if [[ "$EVENT_NAME" == "pull_request" && -z "${PR_TITLE// }" ]]; then
            printf 'error: pull request title must not be empty\n' >&2
            exit 1
          fi

      - name: Run repository deterministic verification suite
        run: |
          set -euo pipefail
          if [[ -f Makefile ]]; then
            make ci-verify
          elif [[ -f package.json ]]; then
            npm ci --ignore-scripts
            npm test
          fi

      - name: Upload static analysis SARIF report when present
        if: always() && hashFiles('reports/security.sarif') != ''
        uses: github/codeql-action/upload-sarif@28deaeda56b56c24f840f820b2384624c381c0c5 # v3.28.11
        with:
          sarif_file: reports/security.sarif
          category: pr-security-gate
```

## GitHub Workspace & Architecture Baseline Check (Baseline CLI)

When implementing, refactoring, or auditing GitHub modules, run the bundled zero-dependency, read-only workspace inspector (`node:fs`/`node:path` only, no `npm install` required) first to inspect `.github/workflows/pr-security-and-merge-gate.yml`, `.github/CODEOWNERS`, `package.json`, target `*.yml, *.yaml` files, and GitHub architectural gates (`pullRequestAndMergeGroupTriggersWithEmptyRootPerms`, `dependencyReviewAndEnvBoundUntrustedMetadata`, `codeqlSarifUploadGate`, `noPullRequestTargetWithHeadCheckoutHygiene`) in one pass instead of manual file-by-file probing:

```console
node .agents/skills/github/scripts/check-github.mjs --json
```

*(If this skill was loaded from `.cursor/skills/github`, `.claude/skills/github`, `.windsurf/skills/github`, or `skills/github`, replace `.agents/skills/github` with that skill directory path when running from the workspace root.)*

| Flag | Description |
| :--- | :--- |
| `--json` | Emit structured JSON workspace diagnostics with exit code `0` (`githubPrMergeGateYamlReady`, `targetFilesFound`, `pullRequestAndMergeGroupTriggersWithEmptyRootPerms`, `dependencyReviewAndEnvBoundUntrustedMetadata`, `codeqlSarifUploadGate`, `noPullRequestTargetWithHeadCheckoutHygiene`, `strictPassed`, `recommendations`) |
| `--strict` | Exit with code 1 if `githubPrMergeGateYamlReady`, `targetFilesFound`, `pullRequestAndMergeGroupTriggersWithEmptyRootPerms`, `dependencyReviewAndEnvBoundUntrustedMetadata`, `codeqlSarifUploadGate`, or `noPullRequestTargetWithHeadCheckoutHygiene` fail (supported alone or combined with `--json` / `--schema`) |
| `--schema` | Print resolved GitHub manifest inventory, matched files per gate, and anti-pattern diagnostics |
| `--cwd <dir>` | Inspect a target workspace directory instead of the current working directory |

## Implementation Workflow

1. **Baseline Workspace Scan**: Run `node .agents/skills/github/scripts/check-github.mjs --json` from the workspace root first to capture active manifests, target file inventory, and baseline gate status in one read-only pass. Inspect `.github/workflows/`, `CODEOWNERS`, Dependabot configuration, and branch ruleset triggers before modifying GitHub automation.
2. Implement composable changes following `references/architecture-rules.md`.
3. Add or update deterministic tests covering nominal paths, boundary conditions, and failure states.
4. **Post-Edit Verification**: Run `node .agents/skills/github/scripts/check-github.mjs --strict` to verify workspace baseline invariants and walk through `references/verification-checklist.md` before finalizing.

## Additional References

- [Architecture Rules](./references/architecture-rules.md)
- [Verification Checklist](./references/verification-checklist.md)
