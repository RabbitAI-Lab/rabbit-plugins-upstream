---
name: claude-code
description: "Production Claude Code repository engineering covering concise hierarchical CLAUDE.md playbooks, least-privilege .claude/settings.json permission allowlists, deterministic PreToolUse hooks, and subagent isolation."
license: MIT
metadata:
  category: "AI Coding Agents"
  version: "2.4.0"
---

# Claude Code

Production Claude Code repository engineering covering concise hierarchical CLAUDE.md playbooks, least-privilege .claude/settings.json permission allowlists, deterministic PreToolUse hooks, and subagent isolation.

## When to Use

Apply this skill when working on tasks involving:

- Authoring repository-level `CLAUDE.md` and subdirectory override files with exact build/test verification gates
- Hardening `.claude/settings.json` permission allow/deny rules for safe autonomous terminal and file editing
- Implementing deterministic `PreToolUse` and `PostToolUse` hook scripts in `.claude/hooks/` for workspace guardrails
- Structuring custom slash commands (`.claude/commands/`) and scoped subagents (`.claude/agents/`) for team workflows

## Workspace & Compiler Baseline Check (Step 1)

When this skill is active in an AI coding agent (`Cursor`, `Claude Code`, `Windsurf`, `OpenCode`, `Codex`, or `Cline`), immediately run the bundled `check-claude-code.mjs --json` workspace diagnostic script from the project root as Step 1 before generating, refactoring, or reviewing code:

```console
node .agents/skills/claude-code/scripts/check-claude-code.mjs --json || node .claude/skills/claude-code/scripts/check-claude-code.mjs --json || node .cursor/skills/claude-code/scripts/check-claude-code.mjs --json
```

*(Automatically resolves whether the skill is installed at `.agents/skills/claude-code/scripts/check-claude-code.mjs`, `.claude/skills/claude-code/scripts/check-claude-code.mjs`, or `.cursor/skills/claude-code/scripts/check-claude-code.mjs`.)*

## Architecture & Implementation Rules

### 1. Concise Hierarchical `CLAUDE.md` & Explicit Permission Policy
- Keep root `CLAUDE.md` under 120 lines containing strictly high-signal facts: exact package manager, build/lint/test commands, repository map, and non-negotiable security invariants — moving verbose subsystem docs into nested directory `CLAUDE.md` files.
- Commit team-shared least-privilege allow/deny rules in `.claude/settings.json` (denying reads of `.env*`, key files, and destructive git pushes) while keeping personal overrides untracked in `.claude/settings.local.json`.
- Pair every custom slash command in `.claude/commands/*.md` with explicit scoped tool permissions and mandatory post-edit test execution.

### 2. Deterministic `PreToolUse` Hooks & Fail-Closed Workspace Guardrails
- Enforce hard safety invariants (workspace-root file confinement, protected branch guards, credential-path blocks) inside executable `.claude/hooks/` scripts rather than relying solely on prompt reminders.
- Parse the JSON hook payload from stdin (`tool_name`, `tool_input`, `cwd`), canonicalize candidate file paths with `path.resolve`, and return explicit `hookSpecificOutput.permissionDecision: 'deny'` with an actionable reason whenever policy fails.
- Keep hooks fast (< 150 ms), offline, and zero-dependency so every `Edit`, `Write`, or `Bash` invocation remains snappy and predictable across developer machines.

### 3. Reference Pattern (`.claude/hooks/pre-tool-guard.mjs`)

```javascript
import fs from 'node:fs';
import path from 'node:path';

const PROTECTED_SEGMENTS = new Set(['.git', '.env', '.env.local', '.env.production']);
const BLOCKED_BASH_PATTERNS = [
  /\bgit\s+push\s+(?:--force|-f)\b/i,
  /\bgit\s+reset\s+--hard\b/i,
  /\bchmod\s+-R\s+777\b/i,
  /\bcurl\b[^|]*\|\s*(?:sh|bash)\b/i,
];

function emitDecision(decision, reason) {
  const payload = {
    hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: decision, permissionDecisionReason: reason },
  };
  process.stdout.write(`${JSON.stringify(payload)}\n`);
}

function validateWorkspacePath(cwd, candidatePath) {
  const workspaceRoot = fs.realpathSync(path.resolve(cwd));
  const resolved = path.resolve(workspaceRoot, candidatePath);
  const canonicalTarget = fs.existsSync(resolved)
    ? fs.realpathSync(resolved)
    : path.join(fs.realpathSync(path.dirname(resolved)), path.basename(resolved));
  const rel = path.relative(workspaceRoot, canonicalTarget);
  if (rel.startsWith('..') || path.isAbsolute(rel)) {
    return { allowed: false, reason: `Path escapes workspace root: ${candidatePath}` };
  }
  for (const part of rel.split(path.sep).filter(Boolean)) {
    if (PROTECTED_SEGMENTS.has(part) || part.endsWith('.pem') || part.endsWith('.key')) {
      return { allowed: false, reason: `Access to protected path segment '${part}' is denied` };
    }
  }
  return { allowed: true, reason: 'Path verified inside workspace boundary' };
}

export function evaluatePreToolEvent(event) {
  const toolName = String(event?.tool_name ?? '');
  const toolInput = event?.tool_input ?? {};
  const cwd = String(event?.cwd ?? process.cwd());

  if (toolName === 'Edit' || toolName === 'Write' || toolName === 'Read') {
    const filePath = String(toolInput.file_path ?? '');
    if (!filePath) return { allowed: false, reason: `Missing file_path for tool ${toolName}` };
    return validateWorkspacePath(cwd, filePath);
  }
  if (toolName === 'Bash') {
    const command = String(toolInput.command ?? '');
    for (const pattern of BLOCKED_BASH_PATTERNS) {
      if (pattern.test(command)) return { allowed: false, reason: `Command blocked by safety policy: ${pattern.source}` };
    }
    return { allowed: true, reason: 'Shell command passed PreToolUse policy' };
  }
  return { allowed: true, reason: `Tool ${toolName} permitted` };
}

function main() {
  const raw = fs.readFileSync(0, 'utf8').trim();
  if (!raw) return emitDecision('deny', 'Empty hook payload on stdin');
  const result = evaluatePreToolEvent(JSON.parse(raw));
  emitDecision(result.allowed ? 'allow' : 'deny', result.reason);
}

main();
```

## Claude Code Workspace & Architecture Baseline Check (Baseline CLI)

When implementing, refactoring, or auditing Claude Code modules, use the bundled read-only workspace inspector to inspect `.claude/settings.json`, `CLAUDE.md`, `.claude/hooks/pre-tool-guard.mjs`, target `*.mjs, *.js` files, and Claude Code architectural gates (`preToolUseStructuredDecisionOutput`, `workspaceRootContainmentAndProtectedSegments`, `destructiveBashCommandGuard`, `noFailOpenOnEmptyStdinHookHygiene`) before modifying files:

```console
node .agents/skills/claude-code/scripts/check-claude-code.mjs --json
```

*(If loaded from `.cursor/skills/claude-code` or `.claude/skills/claude-code`, run the corresponding `scripts/check-claude-code.mjs` path from the workspace root.)*

| Flag | Description |
| :--- | :--- |
| `--json` | Emit structured JSON workspace diagnostics (`claudeCodeSettingsAndHooksReady`, `targetFilesFound`, `preToolUseStructuredDecisionOutput`, `workspaceRootContainmentAndProtectedSegments`, `destructiveBashCommandGuard`, `noFailOpenOnEmptyStdinHookHygiene`, `strictPassed`, `recommendations`) |
| `--strict` | Exit with code 1 if `claudeCodeSettingsAndHooksReady`, `targetFilesFound`, `preToolUseStructuredDecisionOutput`, `workspaceRootContainmentAndProtectedSegments`, `destructiveBashCommandGuard`, or `noFailOpenOnEmptyStdinHookHygiene` fail (supported alone or combined with `--json` / `--schema`) |
| `--schema` | Print resolved Claude Code manifest inventory, matched files per gate, and anti-pattern diagnostics |
| `--cwd <dir>` | Inspect a target workspace directory instead of the current working directory |

## Implementation Workflow

1. Inspect root/nested `CLAUDE.md`, `.claude/settings.json` allow/deny rules, and `.claude/hooks/` scripts before modifying agent governance. Run `node .agents/skills/claude-code/scripts/check-claude-code.mjs --json` from the workspace root to inspect active workspace baseline settings in one read-only pass.
2. Implement composable changes following `references/architecture-rules.md`.
3. Add or update deterministic tests covering nominal paths, boundary conditions, and failure states.
4. Verify workspace baseline invariants with `node .agents/skills/claude-code/scripts/check-claude-code.mjs --strict` and walk through `references/verification-checklist.md` before finalizing.

## Additional References

- [Architecture Rules](./references/architecture-rules.md)
- [Verification Checklist](./references/verification-checklist.md)
