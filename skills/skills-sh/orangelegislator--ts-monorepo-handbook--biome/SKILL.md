---
name: biome
description: "Production Biome configuration unifying ultra-fast Rust linting, deterministic formatting, import sorting, accessibility checks, and fail-closed `biome ci` repository quality gates."
license: MIT
metadata:
  category: "Web Runtime & Build Tools"
  version: "2.4.0"
---

# Biome

Production Biome configuration unifying ultra-fast Rust linting, deterministic formatting, import sorting, accessibility checks, and fail-closed `biome ci` repository quality gates.

## When to Use

Apply this skill when working on tasks involving:

- Replacing fragmented ESLint + Prettier setups with a single version-pinned `biome.json` configuration
- Enforcing strict TypeScript, correctness, security, and a11y lint rules (`noExplicitAny`, `useExhaustiveDependencies`)
- Integrating VCS `.gitignore` awareness, scoped test-file overrides, and deterministic import organization
- Running fail-closed `biome ci` checks in pull request workflows with zero formatting drift

## Workspace & Compiler Baseline Check (Step 1)

When this skill is active in an AI coding agent (`Cursor`, `Claude Code`, `Windsurf`, `OpenCode`, `Codex`, or `Cline`), immediately run the bundled `check-biome.mjs --json` workspace diagnostic script from the project root as Step 1 before generating, refactoring, or reviewing code:

```console
node .agents/skills/biome/scripts/check-biome.mjs --json || node .claude/skills/biome/scripts/check-biome.mjs --json || node .cursor/skills/biome/scripts/check-biome.mjs --json
```

*(Automatically resolves whether the skill is installed at `.agents/skills/biome/scripts/check-biome.mjs`, `.claude/skills/biome/scripts/check-biome.mjs`, or `.cursor/skills/biome/scripts/check-biome.mjs`.)*

## Architecture & Implementation Rules

### 1. Single-Config Toolchain Governance & VCS Ignore Parity
- Pin the exact `@biomejs/biome` version in `package.json` (`--save-exact`) alongside a matching `$schema` URL in `biome.json` so local editor formatting and CI checks never diverge.
- Enable `vcs: { enabled: true, clientKind: "git", useIgnoreFile: true }` and `files.ignoreUnknown: true` so generated outputs and binaries are skipped automatically.
- Turn on `organizeImports` and consistent formatting rules (`indentStyle`, `lineWidth`, `quoteStyle`) in one config instead of layering conflicting formatter plugins.

### 2. High-Signal Correctness, Security & A11y Rules in CI
- Elevate high-signal bug catchers (`noExplicitAny`, `noUnusedVariables`, `noUnusedImports`, `useExhaustiveDependencies`, `noDangerouslySetInnerHtml`) to hard `error` severity.
- Run `npx @biomejs/biome ci .` in continuous integration (read-only verification that checks format, lint, and import sorting in a single pass) rather than mutating files in CI.
- Require inline `// biome-ignore <rule>: <reason>` comments with concrete justifications whenever an exceptional suppression is genuinely unavoidable.

### 3. Reference Pattern (`biome.json`)

```json
{
  "$schema": "./node_modules/@biomejs/biome/configuration_schema.json",
  "vcs": {
    "enabled": true,
    "clientKind": "git",
    "useIgnoreFile": true
  },
  "files": {
    "ignoreUnknown": true,
    "ignore": ["dist/**", "coverage/**", ".next/**"]
  },
  "organizeImports": {
    "enabled": true
  },
  "formatter": {
    "enabled": true,
    "indentStyle": "space",
    "indentWidth": 2,
    "lineWidth": 100
  },
  "javascript": {
    "formatter": {
      "quoteStyle": "double",
      "semicolons": "always",
      "trailingCommas": "all"
    }
  },
  "linter": {
    "enabled": true,
    "rules": {
      "recommended": true,
      "correctness": {
        "noUnusedImports": "error",
        "noUnusedVariables": "error",
        "useExhaustiveDependencies": "error"
      },
      "suspicious": {
        "noExplicitAny": "error",
        "noConsoleLog": "warn"
      },
      "security": {
        "noDangerouslySetInnerHtml": "error"
      },
      "a11y": {
        "useButtonType": "error",
        "useValidAriaProps": "error"
      }
    }
  },
  "overrides": [
    {
      "include": ["**/*.spec.ts", "**/*.test.ts"],
      "linter": {
        "rules": {
          "suspicious": {
            "noConsoleLog": "off"
          }
        }
      }
    }
  ]
}
```

## Biome Workspace & Architecture Baseline Check (Baseline CLI)

When implementing, refactoring, or auditing Biome modules, use the bundled read-only workspace inspector to inspect `biome.json`, `biome.jsonc`, `package.json`, target `*.json, *.jsonc` files, and Biome architectural gates (`schemaAndVcsUseIgnoreFile`, `strictCorrectnessSecurityAndA11yRules`, `scopedTestOverridesAndFormatter`, `noDisabledRecommendedRulesInBiomeHygiene`) before modifying files:

```console
node .agents/skills/biome/scripts/check-biome.mjs --json
```

*(If loaded from `.cursor/skills/biome` or `.claude/skills/biome`, run the corresponding `scripts/check-biome.mjs` path from the workspace root.)*

| Flag | Description |
| :--- | :--- |
| `--json` | Emit structured JSON workspace diagnostics (`biomeJsonConfigReady`, `targetFilesFound`, `schemaAndVcsUseIgnoreFile`, `strictCorrectnessSecurityAndA11yRules`, `scopedTestOverridesAndFormatter`, `noDisabledRecommendedRulesInBiomeHygiene`, `strictPassed`, `recommendations`) |
| `--strict` | Exit with code 1 if `biomeJsonConfigReady`, `targetFilesFound`, `schemaAndVcsUseIgnoreFile`, `strictCorrectnessSecurityAndA11yRules`, `scopedTestOverridesAndFormatter`, or `noDisabledRecommendedRulesInBiomeHygiene` fail (supported alone or combined with `--json` / `--schema`) |
| `--schema` | Print resolved Biome manifest inventory, matched files per gate, and anti-pattern diagnostics |
| `--cwd <dir>` | Inspect a target workspace directory instead of the current working directory |

## Implementation Workflow

1. Inspect pinned `@biomejs/biome` versions, `biome.json` rule severities, VCS ignore alignment, and CI invocation flags before modifying lint settings. Run `node .agents/skills/biome/scripts/check-biome.mjs --json` from the workspace root to inspect active workspace baseline settings in one read-only pass.
2. Implement composable changes following `references/architecture-rules.md`.
3. Add or update deterministic tests covering nominal paths, boundary conditions, and failure states.
4. Verify workspace baseline invariants with `node .agents/skills/biome/scripts/check-biome.mjs --strict` and walk through `references/verification-checklist.md` before finalizing.

## Additional References

- [Architecture Rules](./references/architecture-rules.md)
- [Verification Checklist](./references/verification-checklist.md)
