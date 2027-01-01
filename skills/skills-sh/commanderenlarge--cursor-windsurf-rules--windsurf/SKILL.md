---
name: windsurf
description: "Production Windsurf IDE Cascade configuration covering trigger-scoped `.windsurf/rules/*.md` files, character-budget discipline, `.windsurf/workflows/` playbooks, and `.codeiumignore` secret hygiene."
license: MIT
metadata:
  category: "AI Coding IDEs"
  version: "2.4.0"
---

# Windsurf

Production Windsurf IDE Cascade configuration covering trigger-scoped `.windsurf/rules/*.md` files, character-budget discipline, `.windsurf/workflows/` playbooks, and `.codeiumignore` secrets hygiene.

## When to Use

Apply this skill when working on tasks involving:

- Authoring modular `.windsurf/rules/*.md` rules with explicit `trigger` modes (`glob`, `model_decision`, `always_on`, `manual`)
- Keeping Windsurf Cascade rules within per-file (6,000-char) and aggregate (12,000-char) context budgets
- Building repeatable `.windsurf/workflows/*.md` slash-command playbooks with deterministic terminal verification steps
- Configuring `.codeiumignore` to block secrets, build artifacts, and vendor dumps from Windsurf indexing and Cascade reads

## Workspace & Compiler Baseline Check (Step 1)

When this skill is active in an AI coding agent (`Cursor`, `Claude Code`, `Windsurf`, `OpenCode`, `Codex`, or `Cline`), immediately run the bundled `check-windsurf.mjs --json` workspace diagnostic script from the project root as Step 1 before generating, refactoring, or reviewing code:

```console
node .agents/skills/windsurf/scripts/check-windsurf.mjs --json || node .claude/skills/windsurf/scripts/check-windsurf.mjs --json || node .cursor/skills/windsurf/scripts/check-windsurf.mjs --json
```

*(Automatically resolves whether the skill is installed at `.agents/skills/windsurf/scripts/check-windsurf.mjs`, `.claude/skills/windsurf/scripts/check-windsurf.mjs`, or `.cursor/skills/windsurf/scripts/check-windsurf.mjs`.)*

## Architecture & Implementation Rules

### 1. Trigger-Scoped `.windsurf/rules/*.md` Files & Strict Character Budgets
- Decompose workspace guidance into focused `.windsurf/rules/<domain>.md` files using explicit YAML frontmatter (`trigger: glob` + `globs: ...`, or `trigger: model_decision` + concise `description`), reserving `trigger: always_on` strictly for minimal repository-wide invariants.
- Respect Windsurf's rule character ceilings (<= 6,000 characters per single rule file and <= 12,000 characters combined across active rules) so Cascade never silently truncates critical safety constraints.
- Maintain `.codeiumignore` at the repository root excluding `.env*`, credential/key files (`*.pem`, `*.key`), generated build directories (`dist/`, `.next/`, `target/`), and large binary fixtures from indexing.

### 2. Repeatable `.windsurf/workflows/` Playbooks & Cascade Verification Gates
- Structure each `.windsurf/workflows/*.md` playbook as numbered, auditable steps naming exact repository CLI commands (`npm run typecheck`, `pytest -q`, `cargo test`) and explicit stop conditions on failure.
- Require Cascade to run targeted verification commands and inspect real exit codes after every multi-file edit instead of accepting speculative edits without compilation proof.
- Configure Windsurf MCP servers with pinned versions, least-privilege read-only defaults, and environment-referenced tokens rather than plaintext secrets inside committed config files.

### 3. Reference Pattern (`.windsurf/rules/backend-reliability.md`)

```markdown
---
trigger: glob
globs: src/server/**/*.ts
description: "Enforce fail-closed validation, bounded timeouts, structured logging, and verification gates for backend server modules"
---

# Backend Reliability Rules for Windsurf Cascade

## 1. Request Validation & Tenant Isolation
- Validate every inbound request body, route param, and query object at the HTTP handler boundary using strict `zod` schemas before passing control to service functions.
- Resolve tenant scope exclusively from verified server authentication middleware; reject any code path that trusts client-supplied `tenantId` or `orgId` fields directly.
- Reject oversized payloads and cap pagination `limit` parameters (`1..100`) on all collection queries.

## 2. Timeouts, Concurrency Caps & Graceful Teardown
- Attach an explicit `AbortSignal.timeout(8000)` to every outbound HTTP fetch or downstream RPC invocation.
- Wrap multi-table state mutations inside a single database transaction with bounded statement timeouts; never issue unbounded fan-out loops (`Promise.all` over arbitrary user arrays) without a concurrency limiter.
- Register `SIGINT` and `SIGTERM` shutdown handlers that drain in-flight HTTP requests before closing database connection pools.

## 3. secrets Hygiene & `.codeiumignore` Compliance
- Never read, print, or commit `.env*`, private keys, or bearer tokens inside tests, fixtures, or diagnostic logs.
- Emit structured JSON logs containing `requestId`, `route`, `statusCode`, and `durationMs`, masking authorization headers and customer PII.

## 4. Mandatory Cascade Verification Steps
- After editing any file under `src/server/`, run `npm run typecheck` and resolve all TypeScript diagnostics.
- Execute targeted backend tests (`npm test -- src/server/`) including negative boundary cases for malformed inputs and upstream timeouts.
- Inspect `git diff --stat` and confirm only intended backend modules and matching tests were changed.
```

## Windsurf Workspace & Architecture Baseline Check (Baseline CLI)

When implementing, refactoring, or auditing Windsurf modules, use the bundled read-only workspace inspector to inspect `.windsurf/rules/backend-reliability.md`, `.codeiumignore`, target `*.md` files, and Windsurf architectural gates (`validWindsurfTriggerFrontmatter`, `zodBoundaryAndTimeoutDirectives`, `cascadeVerificationSteps`, `noOversizedAlwaysOnWindsurfRuleHygiene`) before modifying files:

```console
node .agents/skills/windsurf/scripts/check-windsurf.mjs --json
```

*(If loaded from `.cursor/skills/windsurf` or `.claude/skills/windsurf`, run the corresponding `scripts/check-windsurf.mjs` path from the workspace root.)*

| Flag | Description |
| :--- | :--- |
| `--json` | Emit structured JSON workspace diagnostics (`windsurfRulesAndCodeiumIgnoreReady`, `targetFilesFound`, `validWindsurfTriggerFrontmatter`, `zodBoundaryAndTimeoutDirectives`, `cascadeVerificationSteps`, `noOversizedAlwaysOnWindsurfRuleHygiene`, `strictPassed`, `recommendations`) |
| `--strict` | Exit with code 1 if `windsurfRulesAndCodeiumIgnoreReady`, `targetFilesFound`, `validWindsurfTriggerFrontmatter`, `zodBoundaryAndTimeoutDirectives`, `cascadeVerificationSteps`, or `noOversizedAlwaysOnWindsurfRuleHygiene` fail (supported alone or combined with `--json` / `--schema`) |
| `--schema` | Print resolved Windsurf manifest inventory, matched files per gate, and anti-pattern diagnostics |
| `--cwd <dir>` | Inspect a target workspace directory instead of the current working directory |

## Implementation Workflow

1. Inspect `.windsurf/rules/*.md` frontmatter triggers, character budgets, `.windsurf/workflows/*.md` playbooks, and `.codeiumignore` exclusions before editing. Run `node .agents/skills/windsurf/scripts/check-windsurf.mjs --json` from the workspace root to inspect active workspace baseline settings in one read-only pass.
2. Implement composable changes following `references/architecture-rules.md`.
3. Add or update deterministic tests covering nominal paths, boundary conditions, and failure states.
4. Verify workspace baseline invariants with `node .agents/skills/windsurf/scripts/check-windsurf.mjs --strict` and walk through `references/verification-checklist.md` before finalizing.

## Additional References

- [Architecture Rules](./references/architecture-rules.md)
- [Verification Checklist](./references/verification-checklist.md)
