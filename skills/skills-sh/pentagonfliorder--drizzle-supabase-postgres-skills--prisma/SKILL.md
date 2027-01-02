---
name: prisma
description: "Production Prisma ORM schema modeling and PostgreSQL query engineering covering pooled versus direct migration URLs, exact decimal precision, composite tenant indexes, and expand-contract migrations. Includes bundled read-only workspace baseline inspector (`node .agents/skills/prisma/scripts/check-prisma.mjs --json`)."
license: MIT
metadata:
  category: "ORMs And Relational Databases"
  version: "2.4.4"
---

# Prisma

Production Prisma ORM schema modeling and PostgreSQL query engineering covering pooled versus direct migration URLs, exact decimal precision, composite tenant indexes, and expand-contract migrations.

## Mandatory Step 1 — Run Workspace Baseline Inspector First

**CRITICAL PREREQUISITE:** Before generating, reviewing, or modifying any code with this skill, you MUST execute the bundled read-only diagnostic script (`scripts/check-prisma.mjs --json`) via your Shell/Bash tool to load the live workspace AST, compiler, and dependency baseline JSON:

```console
node .agents/skills/prisma/scripts/check-prisma.mjs --json
```

1. **Mandatory Baseline Scan (Do Not Skip)**: Run `node .agents/skills/prisma/scripts/check-prisma.mjs --json` from the workspace root first (or if installed globally/per-agent under `~/.agents/skills/prisma`, `~/.claude/skills/prisma`, `.cursor/skills/prisma/scripts/check-prisma.mjs`, or `.claude/skills/prisma/scripts/check-prisma.mjs`, execute `node "<skill-folder-path>/scripts/check-prisma.mjs" --json` relative to this `SKILL.md` file) and parse `detectedPackages`, `configsFound`, `gates`, and `recommendations` before proposing changes.
2. **Apply Architecture Rules**: Implement composable changes aligned with the JSON baseline report and the reference patterns below.
3. **Post-Edit Verification**: Run `node .agents/skills/prisma/scripts/check-prisma.mjs --strict` to verify all baseline gates pass before finalizing.

## When to Use

Apply this skill when working on tasks involving:

- Modeling multi-tenant PostgreSQL schemas in `prisma/schema.prisma` with explicit snake_case `@map` bindings
- Configuring separate pooled `DATABASE_URL` and unpooled `DIRECT_URL` channels for PgBouncer and `prisma migrate deploy`
- Eliminating N+1 query explosions with explicit `select` projections, `relationLoadStrategy: 'join'`, and cursor pagination
- Designing zero-downtime expand-contract schema migrations without long `ACCESS EXCLUSIVE` table locks
- Enforcing financial precision with `@db.Decimal(19, 4)` and optimistic concurrency via version columns
- Structuring interactive `$transaction` isolation levels, bounded `maxWait`/`timeout` guards, and typed error codes (`P2002`, `P2025`)

## Architecture & Implementation Rules

### 1. Schema Precision, Pool Separation & Tenant-First Indexing
- Declare both `url = env("DATABASE_URL")` for transaction-pooled runtime queries and `directUrl = env("DIRECT_URL")` so `prisma migrate deploy` runs advisory locks directly against the primary.
- Map every model and column to explicit PostgreSQL snake_case identifiers via `@@map` and `@map`, keeping TypeScript camelCase ergonomics without quoting mixed-case identifiers in SQL.
- Lead every multi-tenant composite `@@index` and `@@unique` constraint with `organizationId` so index range scans stay tenant-isolated and satisfy keyset sorting (`createdAt(sort: Desc)`).
- Represent monetary amounts exclusively with `Decimal @db.Decimal(19, 4)` (or integer minor units) and declare explicit `onDelete: Restrict` on ledger relations to prevent silent cascading financial erasure.

### 2. Projection Discipline, Optimistic Concurrency & Transaction Budgets
- Always pass explicit `select` or tightly scoped `include` shapes on API read paths so wide JSONB blobs, credential hashes, or audit payloads never leak over the wire.
- Avoid unbounded `skip`/`take` offset pagination on growing tables; paginate via stable composite cursors (`id` + `createdAt`) aligned with a covering `@@index`.
- Keep interactive `$transaction(async (tx) => ..., { maxWait: 2000, timeout: 5000, isolationLevel: 'Serializable' })` free of outbound HTTP calls, retries on `P2034` write conflicts, and bounded in wall-clock duration.
- Guard concurrent balance or status mutations with an integer `version` field checked in `updateMany({ where: { id, version } })` and translate zero-row updates into explicit conflict errors.

### 3. Reference Pattern (`prisma/schema.prisma`)

```prisma
generator client {
  provider        = "prisma-client-js"
  previewFeatures = ["relationJoins", "typedSql"]
}

datasource db {
  provider  = "postgresql"
  url       = env("DATABASE_URL")
  directUrl = env("DIRECT_URL")
}

enum LedgerDirection {
  DEBIT
  CREDIT

  @@map("ledger_direction")
}

model Organization {
  id           String        @id @default(uuid()) @db.Uuid
  slug         String        @unique @db.VarChar(64)
  displayName  String        @map("display_name") @db.VarChar(120)
  createdAt    DateTime      @default(now()) @map("created_at") @db.Timestamptz(6)
  accounts     Account[]
  ledgerEntries LedgerEntry[]

  @@map("organizations")
}

model Account {
  id             String        @id @default(uuid()) @db.Uuid
  organizationId String        @map("organization_id") @db.Uuid
  code           String        @db.VarChar(32)
  currencyCode   String        @map("currency_code") @db.Char(3)
  balance        Decimal       @default(0) @db.Decimal(19, 4)
  version        Int           @default(1)
  updatedAt      DateTime      @updatedAt @map("updated_at") @db.Timestamptz(6)
  organization   Organization  @relation(fields: [organizationId], references: [id], onDelete: Restrict)
  entries        LedgerEntry[]

  @@unique([organizationId, code])
  @@index([organizationId, updatedAt(sort: Desc)])
  @@map("accounts")
}

model LedgerEntry {
  id             String          @id @default(uuid()) @db.Uuid
  organizationId String          @map("organization_id") @db.Uuid
  accountId      String          @map("account_id") @db.Uuid
  idempotencyKey String          @map("idempotency_key") @db.VarChar(96)
  direction      LedgerDirection
  amount         Decimal         @db.Decimal(19, 4)
  createdAt      DateTime        @default(now()) @map("created_at") @db.Timestamptz(6)
  organization   Organization    @relation(fields: [organizationId], references: [id], onDelete: Restrict)
  account        Account         @relation(fields: [accountId], references: [id], onDelete: Restrict)

  @@unique([organizationId, idempotencyKey])
  @@index([organizationId, accountId, createdAt(sort: Desc)])
  @@map("ledger_entries")
}
```

## Prisma Workspace & Architecture Baseline Check (Baseline CLI)

When implementing, refactoring, or auditing Prisma modules, run the bundled zero-dependency, read-only workspace inspector (`node:fs`/`node:path` only, no `npm install` required) first to inspect `prisma/schema.prisma`, `package.json`, target `*.prisma` files, and Prisma architectural gates (`pooledUrlAndUnpooledDirectUrl`, `decimalMonetaryAndRestrictDelete`, `tenantLeadingCompositeIndexesAndSnakeMap`, `noFloatMonetaryColumnInPrismaSchemaHygiene`) in one pass instead of manual file-by-file probing:

```console
node .agents/skills/prisma/scripts/check-prisma.mjs --json
```

*(If this skill was loaded from `.cursor/skills/prisma`, `.claude/skills/prisma`, `.windsurf/skills/prisma`, or `skills/prisma`, replace `.agents/skills/prisma` with that skill directory path when running from the workspace root.)*

| Flag | Description |
| :--- | :--- |
| `--json` | Emit structured JSON workspace diagnostics with exit code `0` (`prismaSchemaFileReady`, `targetFilesFound`, `pooledUrlAndUnpooledDirectUrl`, `decimalMonetaryAndRestrictDelete`, `tenantLeadingCompositeIndexesAndSnakeMap`, `noFloatMonetaryColumnInPrismaSchemaHygiene`, `strictPassed`, `recommendations`) |
| `--strict` | Exit with code 1 if `prismaSchemaFileReady`, `targetFilesFound`, `pooledUrlAndUnpooledDirectUrl`, `decimalMonetaryAndRestrictDelete`, `tenantLeadingCompositeIndexesAndSnakeMap`, or `noFloatMonetaryColumnInPrismaSchemaHygiene` fail (supported alone or combined with `--json` / `--schema`) |
| `--schema` | Print resolved Prisma manifest inventory, matched files per gate, and anti-pattern diagnostics |
| `--cwd <dir>` | Inspect a target workspace directory instead of the current working directory |

## Implementation Workflow

1. **Baseline Workspace Scan**: Run `node .agents/skills/prisma/scripts/check-prisma.mjs --json` from the workspace root first to capture active manifests, target file inventory, and baseline gate status in one read-only pass. Inspect `prisma/schema.prisma`, datasource pool configuration (`url` vs `directUrl`), and pending files in `prisma/migrations/` before editing models or client queries.
2. Implement composable changes following `references/architecture-rules.md`.
3. Add or update deterministic tests covering nominal paths, boundary conditions, and failure states.
4. **Post-Edit Verification**: Run `node .agents/skills/prisma/scripts/check-prisma.mjs --strict` to verify workspace baseline invariants and walk through `references/verification-checklist.md` before finalizing.

## Additional References

- [Architecture Rules](./references/architecture-rules.md)
- [Verification Checklist](./references/verification-checklist.md)
