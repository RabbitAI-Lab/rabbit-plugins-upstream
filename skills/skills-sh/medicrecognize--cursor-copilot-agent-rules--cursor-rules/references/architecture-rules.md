# Cursor Rules — Detailed Architecture Guide (Node.js ESM / `.cursor/rules/*.mdc` Rule Authoring & CI Governance Linter)

## 1. Rule Activation Modes, Glob Specificity & Context Budget Enforcement

- Classify every `.cursor/rules/*.mdc` file intentionally into one activation mode: Always (`alwaysApply: true`, capped to <= 2 terse repo-wide files), Auto-Attached (`alwaysApply: false` with concrete `globs`), Agent-Requested (`description` present, no globs), or Manual — never leaving orphan rules with both empty `description` and empty `globs`.
- Cap every individual `.mdc` rule file at <= 150 lines and total `alwaysApply: true` corpus at <= 250 lines combined so Cursor's prompt budget stays focused on active source files.
- Replace legacy monolithic `.cursorrules` files with modular domain files (`api-contracts.mdc`, `sql-migrations.mdc`, `testing-gates.mdc`) that only activate when matching files are touched.
- Write every rule bullet in imperative, verifiable form naming exact file paths, forbidden APIs, and runnable verification commands rather than generic style essays.
- Keep cross-rule precedence explicit: avoid repeating conflicting linter, formatter, or error-handling conventions across overlapping glob patterns.

## 2. Automated `.mdc` CI Linting & Repository Drift Prevention

- Run a zero-dependency CI linter over `.cursor/rules/**/*.mdc` on every pull request to enforce valid YAML frontmatter, unique `description` scalars, bounded line counts, and non-empty globs on scoped rules.
- Verify that every glob directory prefix declared in `.mdc` frontmatter actually exists in the repository so folder renames never silently disable critical architecture rules.
- Flag accidental secret patterns, hardcoded workstation paths, or broken local command references inside `.mdc` files before they get committed and broadcast to the team.
- Store concise minimal code snippets inside `.mdc` files (<= 30 lines) or point to canonical in-repo reference modules so rules never drift out of sync with real types.
- Review `.cursor/rules/*.mdc` edits with code-owner approval because subtle rule regressions degrade every subsequent AI-assisted pull request across the repository.
