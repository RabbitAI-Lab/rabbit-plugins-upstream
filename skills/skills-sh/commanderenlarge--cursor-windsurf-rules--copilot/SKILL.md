---
name: copilot
description: "Production GitHub Copilot repository customization covering `.github/copilot-instructions.md`, glob-scoped `.github/instructions/*.instructions.md` files, reusable prompt files, and CI-aligned verification."
license: MIT
metadata:
  category: "AI Coding Agents"
  version: "2.4.0"
---

# Copilot

Production GitHub Copilot repository customization covering `.github/copilot-instructions.md`, glob-scoped `.github/instructions/*.instructions.md` files, reusable prompt files, and CI-aligned verification.

## When to Use

Apply this skill when working on tasks involving:

- Structuring `.github/copilot-instructions.md` for accurate Copilot Chat, Edits, and coding-agent pull requests
- Authoring path-scoped `.github/instructions/*.instructions.md` files using `applyTo` glob frontmatter
- Creating reusable `.github/prompts/*.prompt.md` workflows and least-privilege Copilot coding-agent setup steps
- Aligning Copilot code review instructions and `copilot-setup-steps.yml` with real repository CI gates

## Workspace & Compiler Baseline Check (Step 1)

When this skill is active in an AI coding agent (`Cursor`, `Claude Code`, `Windsurf`, `OpenCode`, `Codex`, or `Cline`), immediately run the bundled `check-copilot.mjs --json` workspace diagnostic script from the project root as Step 1 before generating, refactoring, or reviewing code:

```console
node .agents/skills/copilot/scripts/check-copilot.mjs --json || node .claude/skills/copilot/scripts/check-copilot.mjs --json || node .cursor/skills/copilot/scripts/check-copilot.mjs --json
```

*(Automatically resolves whether the skill is installed at `.agents/skills/copilot/scripts/check-copilot.mjs`, `.claude/skills/copilot/scripts/check-copilot.mjs`, or `.cursor/skills/copilot/scripts/check-copilot.mjs`.)*

## Architecture & Implementation Rules

### 1. Repository-Wide vs `applyTo` Path-Scoped Copilot Instructions
- Reserve `.github/copilot-instructions.md` strictly for cross-cutting repository architecture, dependency rules, and canonical test commands; move stack-specific rules into `.github/instructions/<topic>.instructions.md` with exact `applyTo` globs.
- Keep every `.instructions.md` file focused on concrete invariants (schema validation library, error shapes, forbidden imports, exact test invocation) so Copilot applies rules consistently without exceeding prompt budgets.
- Use `.github/prompts/*.prompt.md` for repeatable multi-step tasks (migration scaffolds, endpoint generation, regression test authoring) with explicit input variables and expected output paths.

### 2. Copilot Coding-Agent Environment (`copilot-setup-steps.yml`) & Review Hygiene
- Define `.github/workflows/copilot-setup-steps.yml` with pinned runtime versions, cached lockfile installs, and offline test fixtures so GitHub Copilot's cloud coding agent can compile and verify PRs reliably.
- Keep `.github/workflows/copilot-setup-steps.yml` strictly free of production deploy credentials or write-scoped cloud tokens, granting read-only contents permissions by default.
- Require every Copilot-authored pull request to satisfy branch-protection checks (unit tests, static typecheck, lint, secrets scanning) and cite exact commands executed in the PR summary.

### 3. Reference Pattern (`.github/instructions/api-endpoints.instructions.md`)

```markdown
---
applyTo: "src/api/**/*.ts"
description: "Contract validation, error envelopes, and test verification invariants for HTTP API endpoints"
---

# HTTP API Endpoint Engineering Rules

## 1. Boundary Schema & Input Normalization
- Parse every incoming request body, query string, and path parameter with a strict `zod` schema at the route entry point before calling domain handlers.
- Reject unknown body fields with `.strict()` on write endpoints (`POST`, `PUT`, `PATCH`) and cap pagination `limit` parameters to `1..100`.
- Derive actor identity and tenant scope strictly from verified server session or tokens middleware; never trust client-supplied `tenantId` or `role` body fields.

## 2. Deterministic Error Envelopes & HTTP Status Semantics
- Return uniform JSON error envelopes `{ "error": { "code": string, "message": string, "requestId": string } }` across all 4xx and 5xx responses.
- Never serialize stack traces, SQL fragments, or upstream secrets headers into client responses.
- Enforce explicit idempotency keys (`Idempotency-Key`) on non-idempotent state mutations and return `409 Conflict` when payloads diverge for a reused key.

## 3. Outbound I/O Budgets & Resource Hygiene
- Attach `AbortSignal.timeout(8000)` to every outbound HTTP call and respect inbound request cancellation signals.
- Execute multi-row writes inside a single database transaction with bounded query timeouts; never issue unbounded `SELECT *` queries without explicit ordering and limits.

## 4. Mandatory Verification Before Opening a PR
- Run `npm run typecheck` and confirm zero TypeScript diagnostics across touched packages.
- Run `npm test -- src/api/` and add regression cases for invalid payloads, missing authorization, and upstream timeout handling.
- Confirm `git diff --stat` modifies only intended endpoint, schema, and test files.
```

## Copilot Workspace & Architecture Baseline Check (Baseline CLI)

When implementing, refactoring, or auditing Copilot modules, use the bundled read-only workspace inspector to inspect `.github/instructions/api-endpoints.instructions.md`, `.github/copilot-instructions.md`, `.github/workflows/copilot-setup-steps.yml`, target `*.md` files, and Copilot architectural gates (`applyToScopedFrontmatter`, `boundaryValidationAndErrorEnvelopes`, `mandatoryPrePrVerificationCommands`, `noUnscopedUniversalApplyToStarHygiene`) before modifying files:

```console
node .agents/skills/copilot/scripts/check-copilot.mjs --json
```

*(If loaded from `.cursor/skills/copilot` or `.claude/skills/copilot`, run the corresponding `scripts/check-copilot.mjs` path from the workspace root.)*

| Flag | Description |
| :--- | :--- |
| `--json` | Emit structured JSON workspace diagnostics (`copilotInstructionsReady`, `targetFilesFound`, `applyToScopedFrontmatter`, `boundaryValidationAndErrorEnvelopes`, `mandatoryPrePrVerificationCommands`, `noUnscopedUniversalApplyToStarHygiene`, `strictPassed`, `recommendations`) |
| `--strict` | Exit with code 1 if `copilotInstructionsReady`, `targetFilesFound`, `applyToScopedFrontmatter`, `boundaryValidationAndErrorEnvelopes`, `mandatoryPrePrVerificationCommands`, or `noUnscopedUniversalApplyToStarHygiene` fail (supported alone or combined with `--json` / `--schema`) |
| `--schema` | Print resolved Copilot manifest inventory, matched files per gate, and anti-pattern diagnostics |
| `--cwd <dir>` | Inspect a target workspace directory instead of the current working directory |

## Implementation Workflow

1. Inspect `.github/copilot-instructions.md`, `.github/instructions/*.instructions.md`, and `.github/workflows/copilot-setup-steps.yml` before editing. Run `node .agents/skills/copilot/scripts/check-copilot.mjs --json` from the workspace root to inspect active workspace baseline settings in one read-only pass.
2. Implement composable changes following `references/architecture-rules.md`.
3. Add or update deterministic tests covering nominal paths, boundary conditions, and failure states.
4. Verify workspace baseline invariants with `node .agents/skills/copilot/scripts/check-copilot.mjs --strict` and walk through `references/verification-checklist.md` before finalizing.

## Additional References

- [Architecture Rules](./references/architecture-rules.md)
- [Verification Checklist](./references/verification-checklist.md)
