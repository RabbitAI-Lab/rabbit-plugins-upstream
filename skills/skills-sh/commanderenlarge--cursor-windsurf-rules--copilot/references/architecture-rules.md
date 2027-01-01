# Copilot — Detailed Architecture Guide (GitHub Copilot Customization (`.github/copilot-instructions.md` & `.instructions.md`))

## 1. Repository-Wide vs `applyTo` Path-Scoped Copilot Instructions

- Reserve `.github/copilot-instructions.md` strictly for cross-cutting repository architecture, dependency rules, and canonical test commands; move stack-specific rules into `.github/instructions/<topic>.instructions.md` with exact `applyTo` globs.
- Keep every `.instructions.md` file focused on concrete invariants (schema validation library, error shapes, forbidden imports, exact test invocation) so Copilot applies rules consistently without exceeding prompt budgets.
- Use `.github/prompts/*.prompt.md` for repeatable multi-step tasks (migration scaffolds, endpoint generation, regression test authoring) with explicit input variables and expected output paths.
- Eliminate contradictory rules between global `copilot-instructions.md` and scoped `.instructions.md` files by assigning each convention a single authoritative file.
- Verify `applyTo` glob patterns match actual tracked file paths in the repository so rules never silently go unmatched after directory refactors.

## 2. Copilot Coding-Agent Environment (`copilot-setup-steps.yml`) & Review Hygiene

- Define `.github/workflows/copilot-setup-steps.yml` with pinned runtime versions, cached lockfile installs, and offline test fixtures so GitHub Copilot's cloud coding agent can compile and verify PRs reliably.
- Keep `.github/workflows/copilot-setup-steps.yml` strictly free of production deploy credentials or write-scoped cloud tokens, granting read-only contents permissions by default.
- Require every Copilot-authored pull request to satisfy branch-protection checks (unit tests, static typecheck, lint, secret scanning) and cite exact commands executed in the PR summary.
- Maintain dedicated concise code-review guidelines inside scoped instructions highlighting security-critical boundaries (SQL parameterization, auth checks, input caps) so Copilot Code Review focuses on real defects instead of stylistic nitpicks.
- Audit newly added `.github/instructions/` and `.github/prompts/` files in PR review just like production code to prevent prompt-injection or relaxed security guidance from merging.
