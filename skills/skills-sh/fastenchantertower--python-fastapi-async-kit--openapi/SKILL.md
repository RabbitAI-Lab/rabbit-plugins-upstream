---
name: openapi
description: "Contract-first OpenAPI 3.1.0 API specification engineering with JSON Schema 2020-12 typing, RFC 9457 Problem Details error models, idempotent write headers, and breaking-change lint gates. Includes bundled read-only workspace baseline inspector (`node .agents/skills/openapi/scripts/check-openapi.mjs --json`)."
license: MIT
metadata:
  category: "API Specifications & Contracts"
  version: "2.4.4"
---

# OpenAPI

Contract-first OpenAPI 3.1.0 API specification engineering with JSON Schema 2020-12 typing, RFC 9457 Problem Details error models, idempotent write headers, and breaking-change lint gates.

## Mandatory Step 1 — Run Workspace Baseline Inspector First

**CRITICAL PREREQUISITE:** Before generating, reviewing, or modifying any code with this skill, you MUST execute the bundled read-only diagnostic script (`scripts/check-openapi.mjs --json`) via your Shell/Bash tool to load the live workspace AST, compiler, and dependency baseline JSON:

```console
node .agents/skills/openapi/scripts/check-openapi.mjs --json
```

1. **Mandatory Baseline Scan (Do Not Skip)**: Run `node .agents/skills/openapi/scripts/check-openapi.mjs --json` from the workspace root first (or if installed globally/per-agent under `~/.agents/skills/openapi`, `~/.claude/skills/openapi`, `.cursor/skills/openapi/scripts/check-openapi.mjs`, or `.claude/skills/openapi/scripts/check-openapi.mjs`, execute `node "<skill-folder-path>/scripts/check-openapi.mjs" --json` relative to this `SKILL.md` file) and parse `detectedPackages`, `configsFound`, `gates`, and `recommendations` before proposing changes.
2. **Apply Architecture Rules**: Implement composable changes aligned with the JSON baseline report and the reference patterns below.
3. **Post-Edit Verification**: Run `node .agents/skills/openapi/scripts/check-openapi.mjs --strict` to verify all baseline gates pass before finalizing.

## When to Use

Apply this skill when working on tasks involving:

- Authoring contract-first OpenAPI 3.1.0 YAML specifications for typed client and server SDK generation
- Modeling standardized `application/problem+json` (RFC 9457) error envelopes across all 4xx and 5xx responses
- Defining strict request/response schemas with `additionalProperties: false`, explicit `required` fields, and `oneOf` discriminators
- Specifying reusable `Idempotency-Key` headers, cursor pagination parameters, and Bearer security schemes in `components`
- Automating Spectral / Redocly OpenAPI linting and `oasdiff` breaking-change gates in pull request CI
- Migrating legacy OpenAPI 3.0 `nullable: true` schemas cleanly to JSON Schema 2020-12 type arrays in OpenAPI 3.1

## Architecture & Implementation Rules

### 1. Strict JSON Schema 2020-12 Typing & Deterministic Codegen Contracts
- Declare `openapi: 3.1.0` with an explicit `jsonSchemaDialect` and use `type: [string, 'null']` instead of OpenAPI 3.0 `nullable: true`.
- Assign a unique, stable camelCase `operationId` to every operation so generated SDK method names never break when paths or tags reorganize.
- Set `additionalProperties: false` on request schemas and define explicit `minLength`, `maxLength`, `minimum`, `maximum`, and `format` constraints for boundary validation.
- Centralize shared parameters (`Idempotency-Key`, cursor `limit`), headers, security schemes, and response envelopes inside `#/components/*` via `$ref`.

### 2. RFC 9457 Errors, Idempotent Writes & Automated Compatibility Gates
- Model every 4xx and 5xx response using `application/problem+json` referencing a shared `ProblemDetails` schema (`type`, `title`, `status`, `detail`, `instance`).
- Require an `Idempotency-Key` header on every non-idempotent `POST` command that mutates financial, billing, or external side-effect state.
- Document explicit pagination envelopes (`items`, `nextCursor`) with strict `limit` ceilings (`maximum: 100`) instead of unbounded array responses.
- Run `oasdiff breaking` against the default branch specification in CI so removing fields, narrowing enums, or adding required request properties fails merge checks.

### 3. Reference Pattern (`specs/payments-openapi-3.1.yaml`)

```yaml
openapi: 3.1.0
info:
  title: Ledger Payouts API
  version: 2.1.0
  summary: Contract-first payout creation and cursor-paginated listing API.
servers:
  - url: /v2
security:
  - bearerAuth: []
paths:
  /payouts:
    post:
      operationId: createPayout
      summary: Create an idempotent payout
      parameters:
        - $ref: '#/components/parameters/IdempotencyKey'
      requestBody:
        required: true
        content:
          application/json: { schema: { $ref: '#/components/schemas/CreatePayoutRequest' } }
      responses:
        '201':
          description: Payout accepted and persisted
          content:
            application/json: { schema: { $ref: '#/components/schemas/PayoutResource' } }
        '409': { $ref: '#/components/responses/ProblemError' }
        '422': { $ref: '#/components/responses/ProblemError' }
components:
  securitySchemes:
    bearerAuth: { type: http, scheme: bearer, bearerFormat: JWT }
  parameters:
    IdempotencyKey:
      name: Idempotency-Key
      in: header
      required: true
      schema: { type: string, format: uuid }
  responses:
    ProblemError:
      description: RFC 9457 structured error envelope
      content:
        application/problem+json: { schema: { $ref: '#/components/schemas/ProblemDetails' } }
  schemas:
    CreatePayoutRequest:
      type: object
      additionalProperties: false
      required: [accountId, amountMinor, currency]
      properties:
        accountId: { type: string, minLength: 6, maxLength: 64 }
        amountMinor: { type: integer, format: int64, minimum: 1 }
        currency: { type: string, pattern: '^[A-Z]{3}$' }
        memo: { type: [string, 'null'], maxLength: 140 }
    PayoutResource:
      type: object
      additionalProperties: false
      required: [id, status, amountMinor, currency, createdAt]
      properties:
        id: { type: string, format: uuid }
        status: { type: string, enum: [pending, settled, failed] }
        amountMinor: { type: integer, format: int64, minimum: 1 }
        currency: { type: string, pattern: '^[A-Z]{3}$' }
        createdAt: { type: string, format: date-time }
    ProblemDetails:
      type: object
      required: [type, title, status]
      properties:
        type: { type: string, format: uri-reference }
        title: { type: string }
        status: { type: integer, minimum: 400, maximum: 599 }
        detail: { type: string }
```

## OpenAPI Workspace & Architecture Baseline Check (Baseline CLI)

When implementing, refactoring, or auditing OpenAPI modules, run the bundled zero-dependency, read-only workspace inspector (`node:fs`/`node:path` only, no `npm install` required) first to inspect `specs/payments-openapi-3.1.yaml`, `openapi.yaml`, `package.json`, target `*.yaml, *.yml` files, and OpenAPI architectural gates (`openapi31HeaderAndIdempotencyKeyParam`, `rfc9457ProblemDetailsErrorResponses`, `strictAdditionalPropertiesFalseAndJsonSchemaNullUnion`, `noDeprecatedOpenApi30NullableKeywordHygiene`) in one pass instead of manual file-by-file probing:

```console
node .agents/skills/openapi/scripts/check-openapi.mjs --json
```

*(If this skill was loaded from `.cursor/skills/openapi`, `.claude/skills/openapi`, `.windsurf/skills/openapi`, or `skills/openapi`, replace `.agents/skills/openapi` with that skill directory path when running from the workspace root.)*

| Flag | Description |
| :--- | :--- |
| `--json` | Emit structured JSON workspace diagnostics with exit code `0` (`openapi31SpecYamlReady`, `targetFilesFound`, `openapi31HeaderAndIdempotencyKeyParam`, `rfc9457ProblemDetailsErrorResponses`, `strictAdditionalPropertiesFalseAndJsonSchemaNullUnion`, `noDeprecatedOpenApi30NullableKeywordHygiene`, `strictPassed`, `recommendations`) |
| `--strict` | Exit with code 1 if `openapi31SpecYamlReady`, `targetFilesFound`, `openapi31HeaderAndIdempotencyKeyParam`, `rfc9457ProblemDetailsErrorResponses`, `strictAdditionalPropertiesFalseAndJsonSchemaNullUnion`, or `noDeprecatedOpenApi30NullableKeywordHygiene` fail (supported alone or combined with `--json` / `--schema`) |
| `--schema` | Print resolved OpenAPI manifest inventory, matched files per gate, and anti-pattern diagnostics |
| `--cwd <dir>` | Inspect a target workspace directory instead of the current working directory |

## Implementation Workflow

1. **Baseline Workspace Scan**: Run `node .agents/skills/openapi/scripts/check-openapi.mjs --json` from the workspace root first to capture active manifests, target file inventory, and baseline gate status in one read-only pass. Inspect existing OpenAPI specification root files, Spectral/Redocly rulesets, and SDK codegen targets before altering schemas or endpoints.
2. Implement composable changes following `references/architecture-rules.md`.
3. Add or update deterministic tests covering nominal paths, boundary conditions, and failure states.
4. **Post-Edit Verification**: Run `node .agents/skills/openapi/scripts/check-openapi.mjs --strict` to verify workspace baseline invariants and walk through `references/verification-checklist.md` before finalizing.

## Additional References

- [Architecture Rules](./references/architecture-rules.md)
- [Verification Checklist](./references/verification-checklist.md)
