---
name: git
description: "Production Git version-control discipline covering atomic commit hygiene, safe rebase/merge recovery via reflog, GPG/SSH commit signing, merge-base verification, and pre-release repository integrity gates. Includes bundled read-only workspace baseline inspector (`node .agents/skills/git/scripts/check-git.mjs --json`)."
license: MIT
metadata:
  category: "Version Control"
  version: "2.4.1"
---

# Git

Production Git version-control discipline covering atomic commit hygiene, safe rebase/merge recovery via reflog, GPG/SSH commit signing, merge-base verification, and pre-release repository integrity gates.

## Quick Start & Implementation Workflow

Install this skill and inspect the current workspace baseline:

```console
npx -y skills add plotsparksteeple/obsidian-notion-docs-ops@git -y && node .agents/skills/git/scripts/check-git.mjs --json
```

1. **Baseline Workspace Scan**: Run `node .agents/skills/git/scripts/check-git.mjs --json` (or `node .cursor/skills/git/scripts/check-git.mjs --json` / `node .claude/skills/git/scripts/check-git.mjs --json`) from the workspace root first to capture active manifests, target file inventory, and baseline gate status in one read-only pass (`node:fs`/`node:path` only, exit code `0`) before modifying files.
2. **Apply Architecture Rules**: Implement composable changes aligned with the JSON baseline report and the reference patterns below.
3. **Post-Edit Verification**: Run `node .agents/skills/git/scripts/check-git.mjs --strict` to verify all baseline gates pass before finalizing.

## When to Use

Apply this skill when working on tasks involving:

- Enforcing clean branch topology, atomic commit scopes, and Conventional Commit subject validation
- Resolving complex rebases, cherry-picks, and accidental resets safely using `git reflog` and `--force-with-lease`
- Automating pre-release Git gates checking ancestry, signed commits/tags, untracked files, and oversized blobs
- Configuring `.gitattributes` (LF normalization, binary diffs) and `.gitignore` to keep history clean and portable

## Architecture & Implementation Rules

### 1. History Integrity, Safe Rewrites & Atomic Commit Discipline
- Keep every commit atomic, buildable, and self-contained with a clear imperative subject line describing why the change exists; never mix formatting sweeps with behavioral logic.
- Use `git push --force-if-includes --force-if-includes` exclusively on private feature branches and prohibit history rewrites on shared protected branches (`main`, `release/*`).
- Commit explicit `.gitattributes` rules (`* text=auto eol=lf`, `*.sh text eol=lf`) so cross-platform Windows/macOS/Linux contributors never introduce noisy CRLF diffs or broken shell shebangs.

### 2. Cryptographic Signing, Ancestry Checks & Blob Hygiene
- Sign release commits and annotated release tags (`git tag -s`) using SSH or GPG signing keys and verify ancestry (`git merge-base --is-ancestor`) before cutting a tag.
- Block accidentally staged secrets, build artifacts, and oversized binary blobs (`> 5 MiB`) using pre-commit/CI object-size scans over `git rev-list --objects`.
- Ensure CI jobs inspecting diffs or computing semantic versions fetch sufficient history (`fetch-depth: 0` or explicit shallow unshallow) rather than failing on missing merge-base commits.

### 3. Reference Pattern (`scripts/git-release-preflight.sh`)

```console
#!/usr/bin/env bash
set -Eeuo pipefail
IFS=$'\n\t'

TARGET_BRANCH="${1:-main}"
MAX_BLOB_BYTES="${MAX_BLOB_BYTES:-5242880}"

die() {
  printf 'error: %s\n' "$*" >&2
  exit 1
}

git rev-parse --is-inside-work-tree >/dev/null 2>&1 || die "must run inside a git working tree"

if [[ "$(git rev-parse --is-shallow-repository)" == "true" ]]; then
  die "shallow clone detected; run 'git fetch --unshallow --tags' before release preflight"
fi

if [[ -n "$(git status --porcelain=v1 --untracked-files=all)" ]]; then
  die "working tree is not clean; commit, stash, or remove untracked files before releasing"
fi

current_branch="$(git symbolic-ref --quiet --short HEAD || true)"
if [[ "$current_branch" != "$TARGET_BRANCH" ]]; then
  die "expected branch '${TARGET_BRANCH}', found '${current_branch:-detached-HEAD}'"
fi

if git rev-parse --verify --quiet "origin/${TARGET_BRANCH}" >/dev/null; then
  if ! git merge-base --is-ancestor "origin/${TARGET_BRANCH}" HEAD; then
    die "local HEAD is behind or diverged from origin/${TARGET_BRANCH}; pull/rebase first"
  fi
fi

if ! git verify-commit HEAD >/dev/null 2>&1; then
  die "HEAD commit signature verification failed; sign release commits with SSH or GPG"
fi

subject="$(git log -1 --pretty=%s HEAD)"
if ! [[ "$subject" =~ ^(feat|fix|chore|refactor|perf|docs|build|ci|test)(\([a-z0-9._/-]+\))?(!)?:\ .+ ]]; then
  die "HEAD subject does not follow Conventional Commits: ${subject}"
fi

oversized_count=0
while IFS=$' \t' read -r obj_hash obj_size obj_path; do
  if [[ "$obj_size" -gt "$MAX_BLOB_BYTES" ]]; then
    printf 'oversized blob (%s bytes > %s): %s (%s)\n' \
      "$obj_size" "$MAX_BLOB_BYTES" "${obj_path:-<unnamed>}" "$obj_hash" >&2
    oversized_count=$((oversized_count + 1))
  fi
done < <(
  git rev-list --objects HEAD~20..HEAD 2>/dev/null \
    | git cat-file --batch-check='%(objecttype) %(objectname) %(objectsize) %(rest)' \
    | awk '$1 == "blob" { print $2 "\t" $3 "\t" $4 }'
)

if [[ "$oversized_count" -gt 0 ]]; then
  die "found ${oversized_count} blob(s) exceeding ${MAX_BLOB_BYTES} bytes in recent history"
fi

printf 'git release preflight passed for %s (%s)\n' "$current_branch" "$(git rev-parse --short HEAD)"

```

## Git Workspace & Architecture Baseline Check (Baseline CLI)

When implementing, refactoring, or auditing Git modules, run the bundled zero-dependency, read-only workspace inspector (`node:fs`/`node:path` only, no `npm install` required) first to inspect `.gitattributes`, `.gitignore`, `scripts/git-release-preflight.sh`, target `*.sh` files, and Git architectural gates (`shallowCloneAndCleanTreeChecks`, `commitSignatureAndConventionalSubject`, `recentHistoryOversizedBlobScan`, `noUnconditionalGitPushForceHygiene`) in one pass instead of manual file-by-file probing:

```console
node .agents/skills/git/scripts/check-git.mjs --json
```

*(If this skill was loaded from `.cursor/skills/git`, `.claude/skills/git`, `.windsurf/skills/git`, or `skills/git`, replace `.agents/skills/git` with that skill directory path when running from the workspace root.)*

| Flag | Description |
| :--- | :--- |
| `--json` | Emit structured JSON workspace diagnostics with exit code `0` (`gitAttributesAndIgnoreReady`, `targetFilesFound`, `shallowCloneAndCleanTreeChecks`, `commitSignatureAndConventionalSubject`, `recentHistoryOversizedBlobScan`, `noUnconditionalGitPushForceHygiene`, `strictPassed`, `recommendations`) |
| `--strict` | Exit with code 1 if `gitAttributesAndIgnoreReady`, `targetFilesFound`, `shallowCloneAndCleanTreeChecks`, `commitSignatureAndConventionalSubject`, `recentHistoryOversizedBlobScan`, or `noUnconditionalGitPushForceHygiene` fail (supported alone or combined with `--json` / `--schema`) |
| `--schema` | Print resolved Git manifest inventory, matched files per gate, and anti-pattern diagnostics |
| `--cwd <dir>` | Inspect a target workspace directory instead of the current working directory |

## Implementation Workflow

1. **Baseline Workspace Scan**: Run `node .agents/skills/git/scripts/check-git.mjs --json` from the workspace root first to capture active manifests, target file inventory, and baseline gate status in one read-only pass. Inspect current Git branch status, `.gitattributes`, remote tracking ancestry, and signing configuration before performing branch or release operations.
2. Implement composable changes following `references/architecture-rules.md`.
3. Add or update deterministic tests covering nominal paths, boundary conditions, and failure states.
4. **Post-Edit Verification**: Run `node .agents/skills/git/scripts/check-git.mjs --strict` to verify workspace baseline invariants and walk through `references/verification-checklist.md` before finalizing.

## Additional References

- [Architecture Rules](./references/architecture-rules.md)
- [Verification Checklist](./references/verification-checklist.md)
