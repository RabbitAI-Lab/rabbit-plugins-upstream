# Windsurf — Pre-Release Verification Checklist

## 1. Configuration & Baseline Gates

- [ ] Every `.windsurf/rules/*.md` file declares valid `trigger` frontmatter (`glob`, `model_decision`, `always_on`, or `manual`) and stays strictly under 6,000 characters.
- [ ] Combined active `.windsurf/rules/*.md` files remain safely under the 12,000-character Cascade budget with minimal `always_on` footprint.
- [ ] `.codeiumignore` excludes `.env*`, key files, generated build outputs, and binary dumps from indexing.

## 2. Runtime & Reliability Verification

- [ ] Opening files matching each `globs` pattern loads only the intended scoped rules without conflicting `always_on` bloat.
- [ ] Every CLI verification command referenced across `.windsurf/rules/` and `.windsurf/workflows/` runs green from a clean checkout.
- [ ] Multi-file Cascade edits pass typecheck, targeted tests, and clean `git diff --stat` review before completion.
