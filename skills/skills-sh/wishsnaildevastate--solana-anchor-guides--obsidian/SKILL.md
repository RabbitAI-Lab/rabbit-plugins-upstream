---
name: obsidian
description: "Production Obsidian vault engineering covering strict Properties YAML schemas, atomic note linking, Maps of Content (MOCs), Dataview query contracts, and git-clean cross-platform vault synchronization."
license: MIT
metadata:
  category: "Docs And Knowledge Workspaces"
  version: "2.4.0"
---

# Obsidian

Production Obsidian vault engineering covering strict Properties YAML schemas, atomic note linking, Maps of Content (MOCs), Dataview query contracts, and git-clean cross-platform vault synchronization.

## When to Use

Apply this skill when working on tasks involving:

- Designing scalable Obsidian vault architectures using atomic notes, Maps of Content (MOCs), and flat folders
- Authoring strict Obsidian Properties YAML frontmatter (`aliases`, `tags`, `cssclasses`, `status`, `up`)
- Writing deterministic Dataview (`TABLE`/`LIST`) queries over typed inline fields and frontmatter properties
- Structuring reusable Templater/Core templates with callouts (`> [!abstract]`), wikilinks, and `^block-id` anchors
- Auditing Obsidian vaults for orphan notes, unresolved wikilinks, duplicate aliases, and inconsistent tag taxonomies
- Configuring `.obsidian/` ignore policies and portable relative attachment paths for clean Git/Sync collaboration

## Workspace & Compiler Baseline Check (Step 1)

When this skill is active in an AI coding agent (`Cursor`, `Claude Code`, `Windsurf`, `OpenCode`, `Codex`, or `Cline`), immediately run the bundled `check-obsidian.mjs --json` workspace diagnostic script from the project root as Step 1 before generating, refactoring, or reviewing code:

```console
node .agents/skills/obsidian/scripts/check-obsidian.mjs --json || node .claude/skills/obsidian/scripts/check-obsidian.mjs --json || node .cursor/skills/obsidian/scripts/check-obsidian.mjs --json
```

*(Automatically resolves whether the skill is installed at `.agents/skills/obsidian/scripts/check-obsidian.mjs`, `.claude/skills/obsidian/scripts/check-obsidian.mjs`, or `.cursor/skills/obsidian/scripts/check-obsidian.mjs`.)*

## Architecture & Implementation Rules

### 1. Strict Properties YAML, Flat Taxonomy & Disambiguated Wikilinks
- Standardize note metadata inside Obsidian Properties YAML (`id`, `aliases`, `tags`, `status`, `up`, `created`, `reviewed`) using strict ISO-8601 dates (`YYYY-MM-DD`) and lowercase kebab-case tags without leading `#` inside YAML arrays.
- Keep folder depth shallow (e.g., `inbox/`, `notes/`, `mocs/`, `templates/`, `assets/`) and express domain hierarchy through `up: "[[MOC - Topic]]"` wikilinks so notes can belong to multiple topics without duplication.
- Write atomic notes that capture a single decision, concept, or runbook invariant, linking outward via explicit `[[Note Title#Section|Display Label]]` or `^block-id` anchors rather than ambiguous unaliased dumps.
- Use Obsidian native callout syntax (`> [!abstract]`, `> [!warning]`, `> [!decision]`) to highlight executive summaries and constraints without breaking plain CommonMark portability.

### 2. Deterministic Dataview Queries, Canvas Hygiene & Git Sync Safety
- Keep Dataview queries scoped to explicit folders or tags (`FROM "notes" AND #type/adr`) and avoid unscoped vault-wide scans that degrade startup responsiveness on 5,000+ note vaults.
- Prefer frontmatter properties over ad-hoc inline `key:: value` fields for sortable metadata (`status`, `created`, `reviewed`), reserving inline fields strictly for contextual annotations inside prose.
- Exclude volatile client state (`.obsidian/workspace.json`, `.obsidian/workspace-mobile.json`, plugin caches) from version control while committing shared `.obsidian/app.json` and CSS snippets intentionally.
- Run automated vault linting checks verifying zero broken `[[wikilinks]]`, zero missing required frontmatter keys on `notes/`, and zero orphan notes unlinked from any MOC.

### 3. Reference Pattern (`vault/templates/architecture-decision-note.md`)

```markdown
---
id: "adr-2026-042"
aliases:
  - "ADR-042 Event Bus Partitioning"
  - "Partitioning Strategy for Order Events"
tags:
  - type/adr
  - area/distributed-systems
  - status/accepted
cssclasses:
  - adr-note
  - wide-tables
status: "accepted"
up: "[[MOC - Systems Architecture]]"
created: 2026-11-18
reviewed: 2026-12-10
---

# ADR-042: Deterministic Tenant-Scoped Partition Keys

> [!abstract] Decision Summary
> All order-lifecycle events are partitioned by `sha256(tenant_id) mod 64` rather than random UUIDs, guaranteeing per-tenant causal ordering while bounding hot-shard skew. ^decision-outcome

## Context & Forces

- Out-of-order delivery between `order.created` and `order.cancelled` caused stale projection overwrites in [[Runbook - Incident Triage#^escalation-sla|Escalation SLA]].
- Downstream billing consumers require strict FIFO ordering per tenant without sacrificing horizontal worker parallelism.

## Decision Metadata

- decision_owner:: [[Team - Core Platform]]
- review_cadence:: 90d
- supersedes:: [[ADR-019 Random Topic Sharding]]

> [!warning] Operational Constraint
> Tenants exceeding `5,000 events/sec` must migrate to dedicated isolated topics; never re-hash partition counts in place without draining consumer offsets first.

## Consequences

- **Positive**: Eliminates cross-partition reorder races in projection workers and simplifies dead-letter replay.
- **Trade-off**: Partition count changes require dual-publish cutover coordinated via [[Checklist - Topic Migration]].

## Linked Follow-Ups & Backlinks

~~~dataview
TABLE status AS "Status", reviewed AS "Last Reviewed"
FROM #type/adr OR #type/runbook
WHERE contains(file.outlinks, this.file.link) OR contains(this.file.outlinks, file.link)
SORT reviewed DESC
LIMIT 15
~~~
```

## Obsidian Workspace & Architecture Baseline Check (Baseline CLI)

When implementing, refactoring, or auditing Obsidian modules, use the bundled read-only workspace inspector to inspect `vault/templates/architecture-decision-note.md`, `.gitignore`, target `*.md` files, and Obsidian architectural gates (`yamlPropertiesAndUpMocLink`, `calloutsBlockIdsAndHeadingWikilinks`, `scopedDataviewQueryWithLimit`, `noHashPrefixInYamlTagsArrayHygiene`) before modifying files:

```console
node .agents/skills/obsidian/scripts/check-obsidian.mjs --json
```

*(If loaded from `.cursor/skills/obsidian` or `.claude/skills/obsidian`, run the corresponding `scripts/check-obsidian.mjs` path from the workspace root.)*

| Flag | Description |
| :--- | :--- |
| `--json` | Emit structured JSON workspace diagnostics (`obsidianVaultTemplateReady`, `targetFilesFound`, `yamlPropertiesAndUpMocLink`, `calloutsBlockIdsAndHeadingWikilinks`, `scopedDataviewQueryWithLimit`, `noHashPrefixInYamlTagsArrayHygiene`, `strictPassed`, `recommendations`) |
| `--strict` | Exit with code 1 if `obsidianVaultTemplateReady`, `targetFilesFound`, `yamlPropertiesAndUpMocLink`, `calloutsBlockIdsAndHeadingWikilinks`, `scopedDataviewQueryWithLimit`, or `noHashPrefixInYamlTagsArrayHygiene` fail (supported alone or combined with `--json` / `--schema`) |
| `--schema` | Print resolved Obsidian manifest inventory, matched files per gate, and anti-pattern diagnostics |
| `--cwd <dir>` | Inspect a target workspace directory instead of the current working directory |

## Implementation Workflow

1. Inspect the vault's `.obsidian` settings, existing MOC hierarchy, and frontmatter property conventions before creating or refactoring notes. Run `node .agents/skills/obsidian/scripts/check-obsidian.mjs --json` from the workspace root to inspect active workspace baseline settings in one read-only pass.
2. Implement composable changes following `references/architecture-rules.md`.
3. Add or update deterministic tests covering nominal paths, boundary conditions, and failure states.
4. Verify workspace baseline invariants with `node .agents/skills/obsidian/scripts/check-obsidian.mjs --strict` and walk through `references/verification-checklist.md` before finalizing.

## Additional References

- [Architecture Rules](./references/architecture-rules.md)
- [Verification Checklist](./references/verification-checklist.md)
