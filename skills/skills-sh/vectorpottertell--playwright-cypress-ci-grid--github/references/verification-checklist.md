# GitHub — Pre-Release Verification Checklist

## 1. Configuration & Baseline Gates

- [ ] Every workflow sets top-level `permissions: {}`, explicit `timeout-minutes`, and pins every `uses:` action to a full 40-char commit SHA.
- [ ] All `actions/checkout` steps set `persist-credentials: false`, and untrusted event metadata is passed exclusively via `env:` rather than inline shell expressions.
- [ ] Workflows listen on both `pull_request` and `merge_group` where GitHub Merge Queue is enabled.

## 2. Runtime & Reliability Verification

- [ ] Workflow lint (`actionlint`) reports zero syntax, expression-injection, or invalid-runner diagnostics.
- [ ] Pull request dry runs prove dependency-review fails closed on high-severity CVEs or denied licenses.
- [ ] Concurrent pushes to the same PR cancel superseded runs automatically while preserving required status reporting.
