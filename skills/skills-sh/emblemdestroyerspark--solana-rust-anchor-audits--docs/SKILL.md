---
name: docs
description: "Production technical documentation engineering built on Diataxis separation (tutorials, how-to guides, reference, explanation), machine-validated frontmatter ownership, runnable code verification, and CI link integrity. Includes bundled read-only workspace baseline inspector (`node .agents/skills/docs/scripts/check-docs.mjs --json`)."
license: MIT
metadata:
  category: "Docs And Knowledge Workspaces"
  version: "2.4.1"
---

# Docs

Production technical documentation engineering built on Diataxis separation (tutorials, how-to guides, reference, explanation), machine-validated frontmatter ownership, runnable code verification, and CI link integrity.

## Quick Start & Implementation Workflow

Install this skill and inspect the current workspace baseline:

```console
npx -y skills add EmblemDestroyerSpark/solana-rust-anchor-audits@docs -y && node .agents/skills/docs/scripts/check-docs.mjs --json
```

1. **Baseline Workspace Scan**: Run `node .agents/skills/docs/scripts/check-docs.mjs --json` (or `node .cursor/skills/docs/scripts/check-docs.mjs --json` / `node .claude/skills/docs/scripts/check-docs.mjs --json`) from the workspace root first to capture active manifests, target file inventory, and baseline gate status in one read-only pass (`node:fs`/`node:path` only, exit code `0`) before modifying files.
2. **Apply Architecture Rules**: Implement composable changes aligned with the JSON baseline report and the reference patterns below.
3. **Post-Edit Verification**: Run `node .agents/skills/docs/scripts/check-docs.mjs --strict` to verify all baseline gates pass before finalizing.

## When to Use

Apply this skill when working on tasks involving:

- Structuring product and API documentation repositories using the four Diataxis content quadrants
- Authoring operational how-to guides with explicit prerequisites, reproducible commands, and failure tables
- Implementing docs-as-code CI pipelines that validate YAML frontmatter schemas, internal links, and code snippets
- Designing versioned API documentation lifecycles with deprecation banners, migration paths, and freshness SLAs
- Preventing documentation drift by binding reference pages to OpenAPI/JSON Schema/CLI help artifacts
- Auditing developer onboarding docs for missing environment assumptions, dead endpoints, and ambiguous steps

## Architecture & Implementation Rules

### 1. Diataxis Content Separation & Machine-Validated Metadata
- Classify every documentation page into exactly one Diataxis quadrant (`tutorial`, `how-to`, `reference`, or `explanation`) via YAML frontmatter so procedural recipes never drown in architectural essays.
- Require explicit frontmatter ownership fields (`title`, `diataxis_type`, `owner_team`, `last_reviewed`, `canonical_slug`, `sidebar_position`) validated by CI schema checks on every pull request.
- State exact version constraints, required permissions, and preconditions in a dedicated `## Prerequisites` section before the first shell or API command.
- Keep reference documentation strictly factual and structurally consistent — listing request parameters, status codes, defaults, and failure-mode tables without editorial commentary.

### 2. Docs-as-Code Drift Prevention, Runnable Snippets & Link Integrity
- Run automated link checkers (`lychee` or equivalent workspace resolver) in CI to fail builds on broken relative links, missing anchor fragments, or orphan images.
- Generate API endpoint tables, CLI flag references, and environment-variable glossaries directly from typed source schemas (OpenAPI 3.1, Zod, or CLI `--help` output) rather than hand-transcribing them.
- Pair every multi-step guide with a deterministic `## Verification` step specifying the exact command and expected output proving the procedure succeeded.
- Include a concrete `## Failure Modes & Recovery` table mapping observed HTTP/CLI error codes to root causes and immediate operator remediation steps.

### 3. Reference Pattern (`docs/guides/webhook-delivery-guarantees.md`)

```markdown
---
title: "Verify Idempotent Webhook Delivery"
canonical_slug: "/guides/webhook-delivery-guarantees"
diataxis_type: "how-to"
sidebar_position: 4
owner_team: "platform-integrations"
last_reviewed: "2026-12-01"
min_api_version: "2026-06"
---

# Verify Idempotent Webhook Delivery

This guide walks through configuring signature verification, replay-window checks, and idempotent event persistence for outbound webhook consumers.

## Prerequisites

| Requirement | Minimum Version / Scope | Verification Command |
| :--- | :--- | :--- |
| Node.js Runtime | `>= 20.11 LTS` | `node --version` |
| Webhook Signing Secret | `WEBHOOK_SIGNING_SECRET` env var set | `test -n "$WEBHOOK_SIGNING_SECRET"` |
| PostgreSQL Ledger Table | `processed_webhook_events(event_id PRIMARY KEY)` | `psql "$DATABASE_URL" -c "\d processed_webhook_events"` |

## Procedure

1. **Preserve raw request bytes** on `/webhooks/events` before JSON parsing so HMAC-SHA256 verification runs over the exact wire payload.
2. **Reject stale timestamps** outside a `300`-second tolerance window (`abs(now - headerTimestamp) > 300`) with HTTP `400`.
3. **Commit deduplication atomically** by inserting `event_id` inside the same database transaction that updates domain state, treating unique-key conflicts as HTTP `200` idempotent acknowledgements.

## Verification

Send a signed synthetic event fixture to your staging endpoint and confirm the duplicate replay returns HTTP `200` without duplicating ledger entries:

~~~bash
curl --fail-with-body -X POST "${WEBHOOK_BASE_URL}/v2/webhooks/test-dispatch" \
  -H "Authorization: Bearer ${WEBHOOK_ADMIN_TOKEN}" \
  -H "Content-Type: application/json" \
  -d '{"event_type":"invoice.settled","idempotency_key":"evt_verify_001"}'
~~~

Expected response status is `202 Accepted` with `"duplicate_suppressed": true` on the second delivery attempt.

## Failure Modes & Recovery

| HTTP Status | Meaning | Retry Policy | Operator Action |
| :--- | :--- | :--- | :--- |
| `400 Bad Request` | Signature mismatch or timestamp skew `> 300s` | Do not retry | Rotate secret or sync host NTP clock |
| `408 / 429` | Downstream timeout or ingress rate cap | Exponential backoff + jitter | Scale worker pool and inspect queue lag |
| `500 / 503` | Transient database or upstream failure | Retry up to 12 attempts (24h) | Inspect dead-letter queue and replay batch |

## Related References

- [Webhook Event Schema Reference](../reference/webhook-event-schema.md)
- [Exponential Backoff Architecture Explanation](../explanation/delivery-retry-model.md)
```

## Docs Workspace & Architecture Baseline Check (Baseline CLI)

When implementing, refactoring, or auditing Docs modules, run the bundled zero-dependency, read-only workspace inspector (`node:fs`/`node:path` only, no `npm install` required) first to inspect `docs/guides/webhook-delivery-guarantees.md`, `package.json`, target `*.md` files, and Docs architectural gates (`diataxisFrontmatterContract`, `prerequisitesTableAndEnvPlaceholders`, `failureModesTableAndRelativeLinks`, `noDraftTbdPlaceholdersInPublishedDocsHygiene`) in one pass instead of manual file-by-file probing:

```console
node .agents/skills/docs/scripts/check-docs.mjs --json
```

*(If this skill was loaded from `.cursor/skills/docs`, `.claude/skills/docs`, `.windsurf/skills/docs`, or `skills/docs`, replace `.agents/skills/docs` with that skill directory path when running from the workspace root.)*

| Flag | Description |
| :--- | :--- |
| `--json` | Emit structured JSON workspace diagnostics with exit code `0` (`diataxisDocsManifestReady`, `targetFilesFound`, `diataxisFrontmatterContract`, `prerequisitesTableAndEnvPlaceholders`, `failureModesTableAndRelativeLinks`, `noDraftTbdPlaceholdersInPublishedDocsHygiene`, `strictPassed`, `recommendations`) |
| `--strict` | Exit with code 1 if `diataxisDocsManifestReady`, `targetFilesFound`, `diataxisFrontmatterContract`, `prerequisitesTableAndEnvPlaceholders`, `failureModesTableAndRelativeLinks`, or `noDraftTbdPlaceholdersInPublishedDocsHygiene` fail (supported alone or combined with `--json` / `--schema`) |
| `--schema` | Print resolved Docs manifest inventory, matched files per gate, and anti-pattern diagnostics |
| `--cwd <dir>` | Inspect a target workspace directory instead of the current working directory |

## Implementation Workflow

1. **Baseline Workspace Scan**: Run `node .agents/skills/docs/scripts/check-docs.mjs --json` from the workspace root first to capture active manifests, target file inventory, and baseline gate status in one read-only pass. Audit the target page's Diataxis classification, YAML frontmatter contract, and prerequisite claims against the live codebase.
2. Implement composable changes following `references/architecture-rules.md`.
3. Add or update deterministic tests covering nominal paths, boundary conditions, and failure states.
4. **Post-Edit Verification**: Run `node .agents/skills/docs/scripts/check-docs.mjs --strict` to verify workspace baseline invariants and walk through `references/verification-checklist.md` before finalizing.

## Additional References

- [Architecture Rules](./references/architecture-rules.md)
- [Verification Checklist](./references/verification-checklist.md)
