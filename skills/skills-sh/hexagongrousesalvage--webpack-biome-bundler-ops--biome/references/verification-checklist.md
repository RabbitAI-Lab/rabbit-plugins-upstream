# Biome — Pre-Release Verification Checklist

## 1. Configuration & Baseline Gates

- [ ] `@biomejs/biome` is pinned to an exact version matching `biome.json` `$schema`, with `vcs.useIgnoreFile: true` enabled.
- [ ] Correctness, security, and accessibility rules (`noExplicitAny`, `useExhaustiveDependencies`, `useButtonType`) are enforced at `error` level.
- [ ] Legacy conflicting Prettier/ESLint formatter configs are removed or strictly partitioned from Biome-managed paths.

## 2. Runtime & Reliability Verification

- [ ] `npx @biomejs/biome ci .` exits with status `0` across the entire repository with zero formatting or import-order diffs.
- [ ] Introducing an unused import, implicit `any`, or missing button `type` reliably fails `biome ci`.
- [ ] Test-file overrides apply narrowly without weakening production `src/` security or correctness rules.
