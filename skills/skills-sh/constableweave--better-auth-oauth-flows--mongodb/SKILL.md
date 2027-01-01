---
name: mongodb
description: "Production MongoDB document modeling and driver engineering covering ESR compound index ordering, bounded embedded arrays, `Decimal128` accounting, and retryable multi-document replica-set transactions."
license: MIT
metadata:
  category: "NoSQL And Caching Databases"
  version: "2.4.0"
---

# MongoDB

Production MongoDB document modeling and driver engineering covering ESR compound index ordering, bounded embedded arrays, `Decimal128` accounting, and retryable multi-document replica-set transactions.

## When to Use

Apply this skill when working on tasks involving:

- Designing MongoDB document schemas that separate bounded hot subdocuments from unbounded outlier collections
- Ordering compound indexes by Equality-Sort-Range (ESR) to eliminate blocking in-memory `$sort` stages
- Implementing atomic multi-document transfers using `session.withTransaction`, `ReadConcern`, and `WriteConcern`
- Preventing floating-point drift in financial documents with BSON `Decimal128` and JSON Schema collection validators
- Bounding aggregation pipelines with `$match`-first pruning, `maxTimeMS`, and cursor batch limits
- Handling idempotent writes and duplicate-key error code `11000` cleanly across retryable MongoDB commands

## Workspace & Compiler Baseline Check (Step 1)

When this skill is active in an AI coding agent (`Cursor`, `Claude Code`, `Windsurf`, `OpenCode`, `Codex`, or `Cline`), immediately run the bundled `check-mongodb.mjs --json` workspace diagnostic script from the project root as Step 1 before generating, refactoring, or reviewing code:

```console
node .agents/skills/mongodb/scripts/check-mongodb.mjs --json || node .claude/skills/mongodb/scripts/check-mongodb.mjs --json || node .cursor/skills/mongodb/scripts/check-mongodb.mjs --json
```

*(Automatically resolves whether the skill is installed at `.agents/skills/mongodb/scripts/check-mongodb.mjs`, `.claude/skills/mongodb/scripts/check-mongodb.mjs`, or `.cursor/skills/mongodb/scripts/check-mongodb.mjs`.)*

## Architecture & Implementation Rules

### 1. Document Boundaries, ESR Compound Indexes & Schema Validation
- Embed tightly coupled child data only when cardinality is strictly bounded (under ~100 elements); move unbounded event logs or comments to their own collection to avoid 16 MB BSON growth and working-set thrashing.
- Order every compound index following the Equality -> Sort -> Range (ESR) rule so queries satisfy both filter selectivity and sort direction directly from the B-tree without `SORT` memory spills.
- Attach server-side `$jsonSchema` collection validation (`validationLevel: 'strict'`, `validationAction: 'error'`) enforcing required fields, BSON types (`decimal`, `date`, `string`), and enum bounds.
- Create explicit partial or TTL indexes (`expireAfterSeconds`) on ephemeral idempotency receipts and session documents so storage does not grow without bound.

### 2. Replica-Set Transactions, Connection Pooling & Query Timeouts
- Instantiate a single long-lived `MongoClient` per process with bounded `maxPoolSize`, `serverSelectionTimeoutMS`, and `socketTimeoutMS` instead of opening connections per request.
- Use `client.withSession` and `session.withTransaction` with `readConcern: { level: 'snapshot' }` and `writeConcern: { w: 'majority', j: true }` whenever invariants span multiple documents.
- Pass `{ session }` into every single read and write inside a transaction callback; omitting `session` silently executes that operation outside the transaction boundary.
- Bound every aggregation and find cursor with `maxTimeMS` and explicit `.project(...)` field allowlists so runaway queries abort before saturating WiredTiger tickets.

### 3. Reference Pattern (`src/db/mongoLedgerRepository.ts`)

```typescript
import {
  Decimal128, MongoClient, MongoServerError, ObjectId,
  type ClientSession, type Db, type Document,
} from 'mongodb';

export interface WalletDoc {
  _id: ObjectId;
  tenantId: string;
  balance: Decimal128;
  version: number;
  updatedAt: Date;
}

export interface TransferInput {
  tenantId: string;
  fromWalletId: ObjectId;
  toWalletId: ObjectId;
  amountText: string;
  idempotencyKey: string;
}

export async function executeAtomicTransfer(
  client: MongoClient, db: Db, input: TransferInput,
): Promise<{ status: 'applied' | 'duplicate' }> {
  const wallets = db.collection<WalletDoc>('wallets');
  const receipts = db.collection<Document>('transfer_receipts');
  const debit = Decimal128.fromString(`-${input.amountText}`);
  const credit = Decimal128.fromString(input.amountText);
  let outcome: 'applied' | 'duplicate' = 'applied';

  await client.withSession(async (session: ClientSession) => {
    await session.withTransaction(
      async () => {
        try {
          await receipts.insertOne(
            { tenantId: input.tenantId, idempotencyKey: input.idempotencyKey, createdAt: new Date() },
            { session },
          );
        } catch (err) {
          if (err instanceof MongoServerError && err.code === 11000) {
            outcome = 'duplicate';
            return;
          }
          throw err;
        }
        const now = new Date();
        const source = await wallets.findOne(
          { _id: input.fromWalletId, tenantId: input.tenantId },
          { session, maxTimeMS: 2000 },
        );
        if (!source) throw new Error('Source wallet not found for tenant');
        const debited = await wallets.updateOne(
          { _id: source._id, tenantId: input.tenantId, version: source.version },
          { $inc: { balance: debit, version: 1 }, $set: { updatedAt: now } },
          { session },
        );
        if (debited.modifiedCount !== 1) throw new Error('Concurrent source wallet modification');
        const credited = await wallets.updateOne(
          { _id: input.toWalletId, tenantId: input.tenantId },
          { $inc: { balance: credit, version: 1 }, $set: { updatedAt: now } },
          { session },
        );
        if (credited.matchedCount !== 1) throw new Error('Destination wallet not found');
      },
      { readConcern: { level: 'snapshot' }, writeConcern: { w: 'majority', j: true }, maxCommitTimeMS: 4000 },
    );
  });
  return { status: outcome };
}
```

## MongoDB Workspace & Architecture Baseline Check (Baseline CLI)

When implementing, refactoring, or auditing MongoDB modules, use the bundled read-only workspace inspector to inspect `package.json`, `tsconfig.json`, target `*.ts, *.js, *.mjs` files, and MongoDB architectural gates (`decimal128AndIdempotencyDuplicateHandling`, `tenantScopedOptimisticVersionAndMaxTimeMs`, `snapshotMajorityTransactionWithCommitTimeout`, `noWhereJavaScriptOperatorInMongoHygiene`) before modifying files:

```console
node .agents/skills/mongodb/scripts/check-mongodb.mjs --json
```

*(If loaded from `.cursor/skills/mongodb` or `.claude/skills/mongodb`, run the corresponding `scripts/check-mongodb.mjs` path from the workspace root.)*

| Flag | Description |
| :--- | :--- |
| `--json` | Emit structured JSON workspace diagnostics (`mongodbDriverPackageReady`, `targetFilesFound`, `decimal128AndIdempotencyDuplicateHandling`, `tenantScopedOptimisticVersionAndMaxTimeMs`, `snapshotMajorityTransactionWithCommitTimeout`, `noWhereJavaScriptOperatorInMongoHygiene`, `strictPassed`, `recommendations`) |
| `--strict` | Exit with code 1 if `mongodbDriverPackageReady`, `targetFilesFound`, `decimal128AndIdempotencyDuplicateHandling`, `tenantScopedOptimisticVersionAndMaxTimeMs`, `snapshotMajorityTransactionWithCommitTimeout`, or `noWhereJavaScriptOperatorInMongoHygiene` fail (supported alone or combined with `--json` / `--schema`) |
| `--schema` | Print resolved MongoDB manifest inventory, matched files per gate, and anti-pattern diagnostics |
| `--cwd <dir>` | Inspect a target workspace directory instead of the current working directory |

## Implementation Workflow

1. Inspect existing MongoDB collection indexes, `$jsonSchema` validators, and `explain('executionStats')` query plans before modifying repository operations. Run `node .agents/skills/mongodb/scripts/check-mongodb.mjs --json` from the workspace root to inspect active workspace baseline settings in one read-only pass.
2. Implement composable changes following `references/architecture-rules.md`.
3. Add or update deterministic tests covering nominal paths, boundary conditions, and failure states.
4. Verify workspace baseline invariants with `node .agents/skills/mongodb/scripts/check-mongodb.mjs --strict` and walk through `references/verification-checklist.md` before finalizing.

## Additional References

- [Architecture Rules](./references/architecture-rules.md)
- [Verification Checklist](./references/verification-checklist.md)
