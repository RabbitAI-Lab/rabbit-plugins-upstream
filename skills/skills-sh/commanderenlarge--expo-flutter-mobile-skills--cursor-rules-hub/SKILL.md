---
name: cursor-rules-hub
description: "Production Cursor `.cursor/rules/*.mdc` authoring hub covering tight glob scoping, zero-bloat context budgets, enforceable architectural invariants, and deterministic post-edit verification gates. Includes bundled read-only workspace baseline inspector (`node .agents/skills/cursor-rules-hub/scripts/check-cursor-rules-hub.mjs --json`)."
license: MIT
metadata:
  category: "AI Coding Workflows & Rules"
  version: "2.4.4"
---

# Cursor Rules Hub

Production Cursor `.cursor/rules/*.mdc` authoring hub covering tight glob scoping, zero-bloat context budgets, enforceable architectural invariants, and deterministic post-edit verification gates.

## Mandatory Step 1 — Run Workspace Baseline Inspector First

**CRITICAL PREREQUISITE:** Before generating, reviewing, or modifying any code with this skill, you MUST execute the bundled read-only diagnostic script (`scripts/check-cursor-rules-hub.mjs --json`) via your Shell/Bash tool to load the live workspace AST, compiler, and dependency baseline JSON:

```console
node .agents/skills/cursor-rules-hub/scripts/check-cursor-rules-hub.mjs --json
```

1. **Mandatory Baseline Scan (Do Not Skip)**: Run `node .agents/skills/cursor-rules-hub/scripts/check-cursor-rules-hub.mjs --json` from the workspace root first (or if installed globally/per-agent under `~/.agents/skills/cursor-rules-hub`, `~/.claude/skills/cursor-rules-hub`, `.cursor/skills/cursor-rules-hub/scripts/check-cursor-rules-hub.mjs`, or `.claude/skills/cursor-rules-hub/scripts/check-cursor-rules-hub.mjs`, execute `node "<skill-folder-path>/scripts/check-cursor-rules-hub.mjs" --json` relative to this `SKILL.md` file) and parse `detectedPackages`, `configsFound`, `gates`, and `recommendations` before proposing changes.
2. **Apply Architecture Rules**: Implement composable changes aligned with the JSON baseline report and the reference patterns below.
3. **Post-Edit Verification**: Run `node .agents/skills/cursor-rules-hub/scripts/check-cursor-rules-hub.mjs --strict` to verify all baseline gates pass before finalizing.

## When to Use

Apply this skill when working on tasks involving:

- Designing modular `.cursor/rules/*.mdc` rule packs for polyglot monorepos without bloating always-on context
- Migrating legacy monolithic `.cursorrules` files into glob-targeted MDC rules with clear `alwaysApply` governance
- Encoding concrete code invariants, banned anti-patterns, and exact CLI verification commands inside Cursor rules
- Auditing Cursor rule libraries for conflicting instructions, vague prose, and broken glob patterns

## Architecture & Implementation Rules

### 1. Tight Glob Scoping, Context Economy & Precedence Hygiene
- Reserve `alwaysApply: true` strictly for compact workspace-wide invariants (under 60 lines); scope domain rules to narrow file globs (`apps/api/**/*.ts`, `packages/db/migrations/**/*.sql`) so agents only load relevant context.
- Write every rule `description` as an explicit activation trigger naming the exact framework, directory, and task so agent-requested rule discovery selects the right `.mdc` deterministically.
- Eliminate contradictory directives across overlapping globs by assigning single-owner rule files per architectural boundary (API contracts, database migrations, UI components, tests).

### 2. Verifiable Invariants & Concrete Post-Edit Command Gates
- Express rules as checkable engineering constraints (exact imports, strict error types, timeout ceilings, parameterized SQL) rather than subjective adjectives like 'write clean code'.
- Include a concise `Verification` section listing exact non-interactive CLI commands (typecheck, linter, focused unit test) the agent must run after modifying matching files.
- Reference canonical repository template files by relative path instead of pasting stale 300-line boilerplate snippets directly into `.mdc` rules.

### 3. Reference Pattern (`.cursor/rules/backend-api-contracts.mdc`)

```markdown
---
description: Enforce strict HTTP API contract validation, typed errors, and bounded DB access in backend route handlers.
globs:
  - "apps/api/src/routes/**/*.ts"
  - "apps/api/src/controllers/**/*.ts"
alwaysApply: false
---

# Backend API Contract Directives

## Scope & Ownership
- Applies exclusively to HTTP route and controller modules under `apps/api/src/`.
- Database schema definitions and SQL migrations are governed by `database-migrations.mdc`.
- Background queue consumers and retry schedules are governed by `worker-pipelines.mdc`.

## Mandatory Invariants
1. **Boundary Validation**: Parse `req.params`, `req.query`, and `req.body` through a strict Zod schema (`.strict()`) before calling any domain service.
2. **Typed Error Envelope**: Return RFC 9457 Problem Details JSON (`type`, `title`, `status`, `detail`, `traceId`) via `sendProblem()`; never leak raw stack traces or ORM exceptions to clients.
3. **Explicit Timeouts**: Every outbound HTTP fetch or RPC client call MUST pass `AbortSignal.timeout(5000)` or a narrower SLA budget.
4. **Pagination Ceilings**: Clamp list endpoint `limit` query parameters to `1..100` and use opaque keyset cursors instead of unbounded `OFFSET` scans.
5. **Idempotency Keys**: Require and persist an `Idempotency-Key` header on all non-idempotent `POST` mutation routes handling billing or state creation.
6. **Structured Audit Logging**: Attach `requestId`, `tenantId`, and `routePattern` to every structured log event; never log raw bearer tokens or cookies.

## Dependency Boundaries
- Route modules may import solely from `apps/api/src/services/`, `apps/api/src/validation/`, and `apps/api/src/http/`.
- Cross-package imports must resolve through public workspace entrypoints (`@workspace/domain`), never deep relative paths.

## Prohibited Anti-Patterns
- Never import database connection singletons directly inside route files; inject repository interfaces via request context.
- Never interpolate user input into SQL template strings or shell commands.
- Never suppress TypeScript checks with `as any`, `@ts-ignore`, or empty `catch {}` blocks.
- Never log `Authorization`, `Cookie`, or raw request credentials in structured logger fields.

## Canonical Reference Files
- Schema helpers: `apps/api/src/validation/schemas.ts`
- Problem Details serializer: `apps/api/src/http/problemDetails.ts`
- Route integration harness: `apps/api/tests/routes/health.test.ts`

## Verification
After editing any file matched by these globs, execute and confirm zero errors:
- `pnpm --filter @workspace/api typecheck`
- `pnpm --filter @workspace/api lint`
- `pnpm --filter @workspace/api test -- --runInBand`

## Change Checklist
- [ ] Request and response DTOs validated with `.strict()` schemas
- [ ] All error branches map to deterministic 4xx/5xx Problem Details payloads
- [ ] New or updated route covered by nominal, invalid-payload, and auth-denied tests
- [ ] OpenAPI snapshot diff reviewed when public route inputs or outputs change
```

## Cursor Rules Hub Workspace & Architecture Baseline Check (Baseline CLI)

When implementing, refactoring, or auditing Cursor Rules Hub modules, run the bundled zero-dependency, read-only workspace inspector (`node:fs`/`node:path` only, no `npm install` required) first to inspect `.cursor/rules/backend-api-contracts.mdc`, `.cursorignore`, target `*.mdc` files, and Cursor Rules Hub architectural gates (`scopedMonorepoGlobsFrontmatter`, `numberedMandatoryInvariantsAndAntiPatterns`, `canonicalReferenceFilesAndPnpmVerification`, `noConflictingWildcardAlwaysApplyInHubHygiene`) in one pass instead of manual file-by-file probing:

```console
node .agents/skills/cursor-rules-hub/scripts/check-cursor-rules-hub.mjs --json
```

*(If this skill was loaded from `.cursor/skills/cursor-rules-hub`, `.claude/skills/cursor-rules-hub`, `.windsurf/skills/cursor-rules-hub`, or `skills/cursor-rules-hub`, replace `.agents/skills/cursor-rules-hub` with that skill directory path when running from the workspace root.)*

| Flag | Description |
| :--- | :--- |
| `--json` | Emit structured JSON workspace diagnostics with exit code `0` (`cursorRulesHubMdcReady`, `targetFilesFound`, `scopedMonorepoGlobsFrontmatter`, `numberedMandatoryInvariantsAndAntiPatterns`, `canonicalReferenceFilesAndPnpmVerification`, `noConflictingWildcardAlwaysApplyInHubHygiene`, `strictPassed`, `recommendations`) |
| `--strict` | Exit with code 1 if `cursorRulesHubMdcReady`, `targetFilesFound`, `scopedMonorepoGlobsFrontmatter`, `numberedMandatoryInvariantsAndAntiPatterns`, `canonicalReferenceFilesAndPnpmVerification`, or `noConflictingWildcardAlwaysApplyInHubHygiene` fail (supported alone or combined with `--json` / `--schema`) |
| `--schema` | Print resolved Cursor Rules Hub manifest inventory, matched files per gate, and anti-pattern diagnostics |
| `--cwd <dir>` | Inspect a target workspace directory instead of the current working directory |

## Implementation Workflow

1. **Baseline Workspace Scan**: Run `node .agents/skills/cursor-rules-hub/scripts/check-cursor-rules-hub.mjs --json` from the workspace root first to capture active manifests, target file inventory, and baseline gate status in one read-only pass. Inventory existing `.cursor/rules/*.mdc` frontmatter globs, `alwaysApply` flags, and overlapping directory coverage before adding or editing rules.
2. Implement composable changes following `references/architecture-rules.md`.
3. Add or update deterministic tests covering nominal paths, boundary conditions, and failure states.
4. **Post-Edit Verification**: Run `node .agents/skills/cursor-rules-hub/scripts/check-cursor-rules-hub.mjs --strict` to verify workspace baseline invariants and walk through `references/verification-checklist.md` before finalizing.

## Additional References

- [Architecture Rules](./references/architecture-rules.md)
- [Verification Checklist](./references/verification-checklist.md)
