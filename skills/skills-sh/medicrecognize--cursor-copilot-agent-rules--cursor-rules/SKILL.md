---
name: cursor-rules
description: "Production Cursor Rules engineering covering `.cursor/rules/*.mdc` frontmatter schemas, glob specificity, global rule budgets, conflict detection, and automated CI rule-suite linting. Includes bundled read-only workspace baseline inspector (`node .agents/skills/cursor-rules/scripts/check-cursor-rules.mjs --json`)."
license: MIT
metadata:
  category: "AI Coding IDEs"
  version: "2.4.1"
---

# Cursor Rules

Production Cursor Rules engineering covering `.cursor/rules/*.mdc` frontmatter schemas, glob specificity, global rule budgets, conflict detection, and automated CI rule-suite linting.

## Quick Start & Implementation Workflow

Install this skill and inspect the current workspace baseline:

```console
npx -y skills add MedicRecognize/cursor-copilot-agent-rules@cursor-rules -y && node .agents/skills/cursor-rules/scripts/check-cursor-rules.mjs --json
```

1. **Baseline Workspace Scan**: Run `node .agents/skills/cursor-rules/scripts/check-cursor-rules.mjs --json` (or `node .cursor/skills/cursor-rules/scripts/check-cursor-rules.mjs --json` / `node .claude/skills/cursor-rules/scripts/check-cursor-rules.mjs --json`) from the workspace root first to capture active manifests, target file inventory, and baseline gate status in one read-only pass (`node:fs`/`node:path` only, exit code `0`) before modifying files.
2. **Apply Architecture Rules**: Implement composable changes aligned with the JSON baseline report and the reference patterns below.
3. **Post-Edit Verification**: Run `node .agents/skills/cursor-rules/scripts/check-cursor-rules.mjs --strict` to verify all baseline gates pass before finalizing.

## When to Use

Apply this skill when working on tasks involving:

- Designing multi-file `.cursor/rules/*.mdc` rule suites for monorepos without context bloat or rule collisions
- Migrating legacy root `.cursorrules` monoliths into focused, glob-scoped `.mdc` rule modules
- Writing automated CI linters that validate `.mdc` YAML frontmatter, line budgets, and `alwaysApply` caps
- Auditing Cursor Rules repositories for stale globs, ambiguous instructions, or contradictory stack policies

## Architecture & Implementation Rules

### 1. Rule Activation Modes, Glob Specificity & Context Budget Enforcement
- Classify every `.cursor/rules/*.mdc` file intentionally into one activation mode: Always (`alwaysApply: true`, capped to <= 2 terse repo-wide files), Auto-Attached (`alwaysApply: false` with concrete `globs`), Agent-Requested (`description` present, no globs), or Manual — never leaving orphan rules with both empty `description` and empty `globs`.
- Cap every individual `.mdc` rule file at <= 150 lines and total `alwaysApply: true` corpus at <= 250 lines combined so Cursor's prompt budget stays focused on active source files.
- Replace legacy monolithic `.cursorrules` files with modular domain files (`api-contracts.mdc`, `sql-migrations.mdc`, `testing-gates.mdc`) that only activate when matching files are touched.

### 2. Automated `.mdc` CI Linting & Repository Drift Prevention
- Run a zero-dependency CI linter over `.cursor/rules/**/*.mdc` on every pull request to enforce valid YAML frontmatter, unique `description` scalars, bounded line counts, and non-empty globs on scoped rules.
- Verify that every glob directory prefix declared in `.mdc` frontmatter actually exists in the repository so folder renames never silently disable critical architecture rules.
- Flag accidental secret patterns, hardcoded workstation paths, or broken local command references inside `.mdc` files before they get committed and broadcast to the team.

### 3. Reference Pattern (`scripts/lint-cursor-rules.mjs`)

```javascript
import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';

const MAX_RULE_LINES = 150;
const MAX_ALWAYS_APPLY_FILES = 2;
const MAX_ALWAYS_APPLY_TOTAL_LINES = 250;
const SECRET_PATTERN_RE = /(?:sk_live_|ghp_|AKIA)[0-9A-Za-z]{16,}/;

function parseMdcFrontmatter(source) {
  if (!source.startsWith('---\n')) throw new Error('Missing leading YAML frontmatter fence');
  const end = source.indexOf('\n---\n', 4);
  if (end === -1) throw new Error('Missing closing YAML frontmatter fence');
  const meta = { description: '', globs: [], alwaysApply: false };
  let readingGlobsList = false;
  for (const line of source.slice(4, end).split('\n')) {
    if (readingGlobsList && line.startsWith('  - ')) {
      meta.globs.push(line.slice(4).trim().replace(/^["']|["']$/g, ''));
      continue;
    }
    readingGlobsList = false;
    const idx = line.indexOf(':');
    if (idx <= 0) continue;
    const key = line.slice(0, idx).trim();
    const val = line.slice(idx + 1).trim();
    if (key === 'description') meta.description = val.replace(/^["']|["']$/g, '');
    else if (key === 'alwaysApply') meta.alwaysApply = val === 'true';
    else if (key === 'globs') {
      if (!val) readingGlobsList = true;
      else meta.globs.push(...val.split(',').map((g) => g.trim().replace(/^["']|["']$/g, '')).filter(Boolean));
    }
  }
  return { meta, body: source.slice(end + 5) };
}

export async function lintCursorRulesDir(rulesDir) {
  const entries = await readdir(rulesDir, { withFileTypes: true });
  const mdcFiles = entries.filter((e) => e.isFile() && e.name.endsWith('.mdc')).sort((a, b) => a.name.localeCompare(b.name));
  const issues = [];
  const descriptions = new Map();
  let alwaysApplyCount = 0;
  let alwaysApplyLines = 0;
  for (const file of mdcFiles) {
    const raw = (await readFile(path.join(rulesDir, file.name), 'utf8')).replace(/\r\n/g, '\n');
    const lineCount = raw.split('\n').length;
    if (lineCount > MAX_RULE_LINES) issues.push({ file: file.name, error: `Exceeds ${MAX_RULE_LINES}-line budget (${lineCount} lines)` });
    if (SECRET_PATTERN_RE.test(raw)) issues.push({ file: file.name, error: 'Rule file contains a hardcoded secret pattern' });
    let parsed;
    try {
      parsed = parseMdcFrontmatter(raw);
    } catch (err) {
      issues.push({ file: file.name, error: err.message });
      continue;
    }
    const { meta, body } = parsed;
    if (!meta.alwaysApply && meta.globs.length === 0 && !meta.description) issues.push({ file: file.name, error: 'Orphan rule: set alwaysApply: true, globs, or description' });
    if (meta.alwaysApply) {
      alwaysApplyCount += 1;
      alwaysApplyLines += lineCount;
    }
    if (meta.description) {
      if (descriptions.has(meta.description)) issues.push({ file: file.name, error: `Duplicate description also in ${descriptions.get(meta.description)}` });
      descriptions.set(meta.description, file.name);
    }
    if (body.trim().length < 40) issues.push({ file: file.name, error: 'Rule body is empty or too short to enforce invariants' });
  }
  if (alwaysApplyCount > MAX_ALWAYS_APPLY_FILES) issues.push({ file: '*', error: `Too many alwaysApply rules (${alwaysApplyCount} > ${MAX_ALWAYS_APPLY_FILES})` });
  if (alwaysApplyLines > MAX_ALWAYS_APPLY_TOTAL_LINES) issues.push({ file: '*', error: `Combined alwaysApply budget exceeded (${alwaysApplyLines} > ${MAX_ALWAYS_APPLY_TOTAL_LINES})` });
  return { checkedFiles: mdcFiles.length, alwaysApplyCount, alwaysApplyLines, passed: issues.length === 0, issues };
}
```

## Cursor Rules Workspace & Architecture Baseline Check (Baseline CLI)

When implementing, refactoring, or auditing Cursor Rules modules, run the bundled zero-dependency, read-only workspace inspector (`node:fs`/`node:path` only, no `npm install` required) first to inspect `package.json`, `.cursorignore`, target `*.mjs, *.js, *.ts` files, and Cursor Rules architectural gates (`ruleLineAndAlwaysApplyBudgets`, `mdcYamlFrontmatterParser`, `orphanAndDuplicateDescriptionChecks`, `noUnboundedAlwaysApplyBudgetHygiene`) in one pass instead of manual file-by-file probing:

```console
node .agents/skills/cursor-rules/scripts/check-cursor-rules.mjs --json
```

*(If this skill was loaded from `.cursor/skills/cursor-rules`, `.claude/skills/cursor-rules`, `.windsurf/skills/cursor-rules`, or `skills/cursor-rules`, replace `.agents/skills/cursor-rules` with that skill directory path when running from the workspace root.)*

| Flag | Description |
| :--- | :--- |
| `--json` | Emit structured JSON workspace diagnostics with exit code `0` (`cursorRulesLinterConfigReady`, `targetFilesFound`, `ruleLineAndAlwaysApplyBudgets`, `mdcYamlFrontmatterParser`, `orphanAndDuplicateDescriptionChecks`, `noUnboundedAlwaysApplyBudgetHygiene`, `strictPassed`, `recommendations`) |
| `--strict` | Exit with code 1 if `cursorRulesLinterConfigReady`, `targetFilesFound`, `ruleLineAndAlwaysApplyBudgets`, `mdcYamlFrontmatterParser`, `orphanAndDuplicateDescriptionChecks`, or `noUnboundedAlwaysApplyBudgetHygiene` fail (supported alone or combined with `--json` / `--schema`) |
| `--schema` | Print resolved Cursor Rules manifest inventory, matched files per gate, and anti-pattern diagnostics |
| `--cwd <dir>` | Inspect a target workspace directory instead of the current working directory |

## Implementation Workflow

1. **Baseline Workspace Scan**: Run `node .agents/skills/cursor-rules/scripts/check-cursor-rules.mjs --json` from the workspace root first to capture active manifests, target file inventory, and baseline gate status in one read-only pass. Inspect all `.cursor/rules/*.mdc` frontmatter blocks, `alwaysApply` totals, glob specificity, and legacy `.cursorrules` files before editing.
2. Implement composable changes following `references/architecture-rules.md`.
3. Add or update deterministic tests covering nominal paths, boundary conditions, and failure states.
4. **Post-Edit Verification**: Run `node .agents/skills/cursor-rules/scripts/check-cursor-rules.mjs --strict` to verify workspace baseline invariants and walk through `references/verification-checklist.md` before finalizing.

## Additional References

- [Architecture Rules](./references/architecture-rules.md)
- [Verification Checklist](./references/verification-checklist.md)
