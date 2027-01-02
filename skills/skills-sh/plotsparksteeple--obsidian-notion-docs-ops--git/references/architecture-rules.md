# Git — Detailed Architecture Guide (Git CLI / Atomic History Hygiene, Signed Tags & Pre-Flight Verification)

## 1. History Integrity, Safe Rewrites & Atomic Commit Discipline

- Keep every commit atomic, buildable, and self-contained with a clear imperative subject line describing why the change exists; never mix formatting sweeps with behavioral logic.
- Use `git push --force-if-includes --force-if-includes` exclusively on private feature branches and prohibit history rewrites on shared protected branches (`main`, `release/*`).
- Commit explicit `.gitattributes` rules (`* text=auto eol=lf`, `*.sh text eol=lf`) so cross-platform Windows/macOS/Linux contributors never introduce noisy CRLF diffs or broken shell shebangs.
- Enable `rerere.enabled=true` and `fetch.prune=true` in developer tooling guidelines so recurring conflict resolutions replay reliably and stale remote tracking refs disappear automatically.
- Recover lost commits or botched rebases non-destructively via `git reflog` and temporary recovery branches before running any destructive reset.

## 2. Cryptographic Signing, Ancestry Checks & Blob Hygiene

- Sign release commits and annotated release tags (`git tag -s`) using SSH or GPG signing keys and verify ancestry (`git merge-base --is-ancestor`) before cutting a tag.
- Block accidentally staged secrets, build artifacts, and oversized binary blobs (`> 5 MiB`) using pre-commit/CI object-size scans over `git rev-list --objects`.
- Ensure CI jobs inspecting diffs or computing semantic versions fetch sufficient history (`fetch-depth: 0` or explicit shallow unshallow) rather than failing on missing merge-base commits.
- Use `git worktree add` for parallel branch reviews, hotfixes, or automated bisects instead of juggling dirty `git stash` stacks across checkouts.
- Never rely on `git add -A` blindly in automated scripts; stage explicit pathspecs and inspect `git diff --cached --stat` before committing.
