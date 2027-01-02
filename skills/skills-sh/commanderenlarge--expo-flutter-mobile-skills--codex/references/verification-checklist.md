# Codex — Pre-Release Verification Checklist

## 1. Configuration & Baseline Gates

- [ ] Every file tool canonicalizes paths with `resolve()` and blocks `..` traversal, symlink escapes, and `.git` writes.
- [ ] Subprocess verification enforces `shell=False`, explicit binary allowlists, and strict timeout caps.
- [ ] Agent execution loops declare bounded `max_steps`, bounded read sizes, and middle-truncation on stdout/stderr.

## 2. Runtime & Reliability Verification

- [ ] Negative security tests prove symlinked escape files and non-allowlisted shell binaries raise `SandboxViolation`.
- [ ] Runaway planner mock terminates cleanly at `max_steps` returning `(False, history)` with complete audit observations.
- [ ] Oversized command output preserves both leading diagnostics and trailing failure summary within `MAX_OUTPUT_CHARS`.
