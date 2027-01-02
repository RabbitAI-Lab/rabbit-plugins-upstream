# Biome — Detailed Architecture Guide (Biome / Unified `biome.json`, Strict Lint Rules, Deterministic Formatting & `biome ci` Gates)

## 1. Single-Config Toolchain Governance & VCS Ignore Parity

- Pin the exact `@biomejs/biome` version in `package.json` (`--save-exact`) alongside a matching `$schema` URL in `biome.json` so local editor formatting and CI checks never diverge.
- Enable `vcs: { enabled: true, clientKind: "git", useIgnoreFile: true }` and `files.ignoreUnknown: true` so generated outputs and binaries are skipped automatically.
- Turn on `organizeImports` and consistent formatting rules (`indentStyle`, `lineWidth`, `quoteStyle`) in one config instead of layering conflicting formatter plugins.
- Use narrow `overrides` blocks for test specs or build scripts rather than disabling strict rules globally across production `src/` files.
- Remove overlapping Prettier/ESLint config files after migration so editors do not fight over competing formatting hooks.

## 2. High-Signal Correctness, Security & A11y Rules in CI

- Elevate high-signal bug catchers (`noExplicitAny`, `noUnusedVariables`, `noUnusedImports`, `useExhaustiveDependencies`, `noDangerouslySetInnerHtml`) to hard `error` severity.
- Run `npx @biomejs/biome ci .` in continuous integration (read-only verification that checks format, lint, and import sorting in a single pass) rather than mutating files in CI.
- Require inline `// biome-ignore <rule>: <reason>` comments with concrete justifications whenever an exceptional suppression is genuinely unavoidable.
- Wire `biome check --staged --no-errors-on-unmatched` into pre-commit hooks so contributors receive sub-second feedback before pushing.
- Audit rule upgrades carefully during minor Biome bumps using `biome migrate` so schema deprecations stay clean.
