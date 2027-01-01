# Cursor Rules — Pre-Release Verification Checklist

## 1. Configuration & Baseline Gates

- [ ] Every `.cursor/rules/*.mdc` file has valid YAML frontmatter, stays under 150 lines, and declares a unique `description`.
- [ ] Global `alwaysApply: true` rules stay capped at <= 2 files and <= 250 combined lines while stack rules use explicit `globs`.
- [ ] No legacy root `.cursorrules` monolith contradicts modular `.cursor/rules/*.mdc` rules.

## 2. Runtime & Reliability Verification

- [ ] Running `lintCursorRulesDir` returns `passed: true` with zero orphan rules, zero duplicate descriptions, and zero budget violations.
- [ ] Synthetic oversized or orphan `.mdc` fixtures trigger deterministic linter errors in unit tests.
- [ ] Every glob prefix in `.cursor/rules/*.mdc` maps to an active tracked source directory in the repository.
