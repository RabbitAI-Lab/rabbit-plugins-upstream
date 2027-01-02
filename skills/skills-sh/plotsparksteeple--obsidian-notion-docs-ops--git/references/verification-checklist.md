# Git — Pre-Release Verification Checklist

## 1. Configuration & Baseline Gates

- [ ] `.gitattributes` enforces LF normalization on source and shell scripts, and `.gitignore` excludes local secrets, caches, and build directories.
- [ ] Protected branches require pull request review, linear/clean history rules, and forbid raw force pushes.
- [ ] Commit and release tag signing (`git verify-commit`, `git verify-tag`) is configured and tested locally.

## 2. Runtime & Reliability Verification

- [ ] `scripts/git-release-preflight.sh` exits `0` on a clean signed HEAD and fails closed on dirty worktrees, shallow clones, or oversized blobs.
- [ ] `git merge-base --is-ancestor` confirms the release commit descends cleanly from `origin/main`.
- [ ] `git diff --check` reports zero conflict markers or stray trailing whitespace across modified files.
