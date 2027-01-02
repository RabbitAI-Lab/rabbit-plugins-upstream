---
name: planetscale
description: "Production PlanetScale and Vitess engineering covering sharded `vschema.json` primary vindex colocation, consistent unique lookup vindexes, sequence tables, database branches, and non-blocking deploy requests. Includes bundled read-only workspace baseline inspector (`node .agents/skills/planetscale/scripts/check-planetscale.mjs --json`)."
license: MIT
metadata:
  category: "Edge And Serverless Databases"
  version: "2.4.1"
---

# PlanetScale

Production PlanetScale and Vitess engineering covering sharded `vschema.json` primary vindex colocation, consistent unique lookup vindexes, sequence tables, database branches, and non-blocking deploy requests.

## Quick Start & Implementation Workflow

Install this skill and inspect the current workspace baseline:

```console
npx -y skills add JailerObelisk/turso-planetscale-edge-db@planetscale -y && node .agents/skills/planetscale/scripts/check-planetscale.mjs --json
```

1. **Baseline Workspace Scan**: Run `node .agents/skills/planetscale/scripts/check-planetscale.mjs --json` (or `node .cursor/skills/planetscale/scripts/check-planetscale.mjs --json` / `node .claude/skills/planetscale/scripts/check-planetscale.mjs --json`) from the workspace root first to capture active manifests, target file inventory, and baseline gate status in one read-only pass (`node:fs`/`node:path` only, exit code `0`) before modifying files.
2. **Apply Architecture Rules**: Implement composable changes aligned with the JSON baseline report and the reference patterns below.
3. **Post-Edit Verification**: Run `node .agents/skills/planetscale/scripts/check-planetscale.mjs --strict` to verify all baseline gates pass before finalizing.

## When to Use

Apply this skill when working on tasks involving:

- Authoring Vitess/PlanetScale `vschema.json` definitions with co-located `tenant_id` primary `xxhash` vindexes
- Mapping secondary unique lookups across shards using `consistent_lookup_unique` vindexes and unsharded lookup tables
- Replacing MySQL `AUTO_INCREMENT` across sharded tables with Vitess unsharded sequence tables
- Executing zero-downtime schema changes through PlanetScale branches and Online DDL Deploy Requests
- Eliminating cross-shard scatter-gather queries and distributed 2PC overhead in VTGate query routing
- Configuring PlanetScale read-only replicas, connection-string pooling, and MySQL InnoDB primary-key hygiene

## Architecture & Implementation Rules

### 1. Shard-Key Colocation, Vindex Design & Sequence Tables
- Choose a single high-cardinality, immutable primary sharding key (`tenant_id`) shared across all core transactional tables (`tenants`, `users`, `orders`, `order_items`) using `xxhash` so joins and transactions execute single-shard with zero scatter-gather.
- Declare `consistent_lookup_unique` secondary vindexes backed by unsharded lookup tables (with `owner` pointing to the authoritative sharded table) so lookups by `email_sha256` or `order_id` resolve in O(1) directly to one shard.
- Replace per-shard MySQL `AUTO_INCREMENT` on sharded tables with a Vitess `auto_increment` sequence backed by an unsharded sequence table (or ULID/UUIDv7 application IDs) so IDs never collide across shards.
- Avoid cross-shard foreign keys and distributed two-phase commit (`TWOPC`) transactions on hot paths; enforce referential integrity within the co-located tenant shard and via application invariants.

### 2. Branch-Based Deploy Requests, Online DDL & Safe Reverts
- Never run destructive `ALTER TABLE` directly on `main`; develop DDL on isolated PlanetScale development branches, open a Deploy Request, and verify the linter diff before applying.
- Follow expand-contract for column renames and type changes: add the new column in Deploy Request #1, dual-write and backfill in application code, then drop the deprecated column in Deploy Request #2 so Instant Revert stays viable.
- Keep long-running reporting and analytics queries routed to dedicated read-only replica connection strings (`@replica`) so analytical scans cannot saturate primary InnoDB buffer pools.
- Use PlanetScale's `boost` or query-plan insights alongside covering secondary InnoDB indexes to eliminate high `rows_examined / rows_returned` ratios before scaling cluster compute.

### 3. Reference Pattern (`db/planetscale/vschema.json`)

```json
{
  "sharded": true,
  "vindexes": {
    "tenant_xxhash": {
      "type": "xxhash"
    },
    "user_email_lookup": {
      "type": "consistent_lookup_unique",
      "params": {
        "table": "unsharded.user_email_hash_lookup",
        "from": "email_sha256",
        "to": "tenant_id"
      },
      "owner": "users"
    },
    "order_id_lookup": {
      "type": "consistent_lookup_unique",
      "params": {
        "table": "unsharded.order_id_tenant_lookup",
        "from": "id",
        "to": "tenant_id"
      },
      "owner": "orders"
    }
  },
  "tables": {
    "tenants": {
      "column_vindexes": [
        { "column": "id", "name": "tenant_xxhash" }
      ]
    },
    "users": {
      "column_vindexes": [
        { "column": "tenant_id", "name": "tenant_xxhash" },
        { "column": "email_sha256", "name": "user_email_lookup" }
      ]
    },
    "orders": {
      "column_vindexes": [
        { "column": "tenant_id", "name": "tenant_xxhash" },
        { "column": "id", "name": "order_id_lookup" }
      ],
      "auto_increment": {
        "column": "id",
        "sequence": "unsharded.orders_seq"
      }
    },
    "order_items": {
      "column_vindexes": [
        { "column": "tenant_id", "name": "tenant_xxhash" }
      ]
    }
  }
}
```

## PlanetScale Workspace & Architecture Baseline Check (Baseline CLI)

When implementing, refactoring, or auditing PlanetScale modules, run the bundled zero-dependency, read-only workspace inspector (`node:fs`/`node:path` only, no `npm install` required) first to inspect `db/planetscale/vschema.json`, `vschema.json`, `package.json`, target `*.json` files, and PlanetScale architectural gates (`shardedTenantXxhashPrimaryVindex`, `consistentLookupUniqueWithOwner`, `vitessSequenceTableAutoIncrement`, `noUnownedLookupVindexInPlanetScaleHygiene`) in one pass instead of manual file-by-file probing:

```console
node .agents/skills/planetscale/scripts/check-planetscale.mjs --json
```

*(If this skill was loaded from `.cursor/skills/planetscale`, `.claude/skills/planetscale`, `.windsurf/skills/planetscale`, or `skills/planetscale`, replace `.agents/skills/planetscale` with that skill directory path when running from the workspace root.)*

| Flag | Description |
| :--- | :--- |
| `--json` | Emit structured JSON workspace diagnostics with exit code `0` (`vitessVschemaJsonReady`, `targetFilesFound`, `shardedTenantXxhashPrimaryVindex`, `consistentLookupUniqueWithOwner`, `vitessSequenceTableAutoIncrement`, `noUnownedLookupVindexInPlanetScaleHygiene`, `strictPassed`, `recommendations`) |
| `--strict` | Exit with code 1 if `vitessVschemaJsonReady`, `targetFilesFound`, `shardedTenantXxhashPrimaryVindex`, `consistentLookupUniqueWithOwner`, `vitessSequenceTableAutoIncrement`, or `noUnownedLookupVindexInPlanetScaleHygiene` fail (supported alone or combined with `--json` / `--schema`) |
| `--schema` | Print resolved PlanetScale manifest inventory, matched files per gate, and anti-pattern diagnostics |
| `--cwd <dir>` | Inspect a target workspace directory instead of the current working directory |

## Implementation Workflow

1. **Baseline Workspace Scan**: Run `node .agents/skills/planetscale/scripts/check-planetscale.mjs --json` from the workspace root first to capture active manifests, target file inventory, and baseline gate status in one read-only pass. Inspect the keyspace `vschema.json`, PlanetScale branch status, and Query Insights slow/scatter plans before proposing schema or sharding changes.
2. Implement composable changes following `references/architecture-rules.md`.
3. Add or update deterministic tests covering nominal paths, boundary conditions, and failure states.
4. **Post-Edit Verification**: Run `node .agents/skills/planetscale/scripts/check-planetscale.mjs --strict` to verify workspace baseline invariants and walk through `references/verification-checklist.md` before finalizing.

## Additional References

- [Architecture Rules](./references/architecture-rules.md)
- [Verification Checklist](./references/verification-checklist.md)
