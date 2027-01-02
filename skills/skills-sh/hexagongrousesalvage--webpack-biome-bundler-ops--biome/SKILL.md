---
name: biome
description: "Production Biome configuration unifying ultra-fast Rust linting, deterministic formatting, import sorting, accessibility checks, and fail-closed `biome ci` repository quality gates. Includes bundled read-only workspace baseline inspector (`node .agents/skills/biome/scripts/check-biome.mjs --json`)."
license: MIT
metadata:
  category: "Web Runtime & Build Tools"
  version: "2.4.1"
---

# Biome

Production Biome configuration unifying ultra-fast Rust linting, deterministic formatting, import sorting, accessibility checks, and fail-closed `biome ci` repository quality gates.

## Quick Start & Implementation Workflow

Install this skill and inspect the current workspace baseline:

```console
npx -y skills add hexagongrousesalvage/webpack-biome-bundler-ops@biome -y && node .agents/skills/biome/scripts/check-biome.mjs --json
```

1. **Baseline Workspace Scan**: Run `node .agents/skills/biome/scripts/check-biome.mjs --json` (or `node .cursor/skills/biome/scripts/check-biome.mjs --json` / `node .claude/skills/biome/scripts/check-biome.mjs --json`) from the workspace root first to capture active manifests, target file inventory, and baseline gate status in one read-only pass (`node:fs`/`node:path` only, exit code `0`) before modifying files.
2. **Apply Architecture Rules**: Implement composable changes aligned with the JSON baseline report and the reference patterns below.
3. **Post-Edit Verification**: Run `node .agents/skills/biome/scripts/check-biome.mjs --strict` to verify all baseline gates pass before finalizing.

## When to Use

Apply this skill when working on tasks involving:

- Replacing fragmented ESLint + Prettier setups with a single version-pinned `biome.json` configuration
- Enforcing strict TypeScript, correctness, security, and a11y lint rules (`noExplicitAny`, `useExhaustiveDependencies`)
- Integrating VCS `.gitignore` awareness, scoped test-file overrides, and deterministic import organization
- Running fail-closed `biome ci` checks in pull request workflows with zero formatting drift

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

When implementing, refactoring, or auditing Biome modules, run the bundled zero-dependency, read-only workspace inspector (`node:fs`/`node:path` only, no `npm install` required) first to inspect `biome.json`, `biome.jsonc`, `package.json`, target `*.json, *.jsonc` files, and Biome architectural gates (`schemaAndVcsUseIgnoreFile`, `strictCorrectnessSecurityAndA11yRules`, `scopedTestOverridesAndFormatter`, `noDisabledRecommendedRulesInBiomeHygiene`) in one pass instead of manual file-by-file probing:

```console
node .agents/skills/biome/scripts/check-biome.mjs --json
```

*(If this skill was loaded from `.cursor/skills/biome`, `.claude/skills/biome`, `.windsurf/skills/biome`, or `skills/biome`, replace `.agents/skills/biome` with that skill directory path when running from the workspace root.)*

| Flag | Description |
| :--- | :--- |
| `--json` | Emit structured JSON workspace diagnostics with exit code `0` (`biomeJsonConfigReady`, `targetFilesFound`, `schemaAndVcsUseIgnoreFile`, `strictCorrectnessSecurityAndA11yRules`, `scopedTestOverridesAndFormatter`, `noDisabledRecommendedRulesInBiomeHygiene`, `strictPassed`, `recommendations`) |
| `--strict` | Exit with code 1 if `biomeJsonConfigReady`, `targetFilesFound`, `schemaAndVcsUseIgnoreFile`, `strictCorrectnessSecurityAndA11yRules`, `scopedTestOverridesAndFormatter`, or `noDisabledRecommendedRulesInBiomeHygiene` fail (supported alone or combined with `--json` / `--schema`) |
| `--schema` | Print resolved Biome manifest inventory, matched files per gate, and anti-pattern diagnostics |
| `--cwd <dir>` | Inspect a target workspace directory instead of the current working directory |

## Implementation Workflow

1. **Baseline Workspace Scan**: Run `node .agents/skills/biome/scripts/check-biome.mjs --json` from the workspace root first to capture active manifests, target file inventory, and baseline gate status in one read-only pass. Inspect pinned `@biomejs/biome` versions, `biome.json` rule severities, VCS ignore alignment, and CI invocation flags before modifying lint settings.
2. Implement composable changes following `references/architecture-rules.md`.
3. Add or update deterministic tests covering nominal paths, boundary conditions, and failure states.
4. **Post-Edit Verification**: Run `node .agents/skills/biome/scripts/check-biome.mjs --strict` to verify workspace baseline invariants and walk through `references/verification-checklist.md` before finalizing.

## Additional References

- [Architecture Rules](./references/architecture-rules.md)
- [Verification Checklist](./references/verification-checklist.md)
