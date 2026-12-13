---
name: ontology
description: Use when designing a graph model for a new domain or explicitly creating, importing, linking, or querying a typed local graph of entities and dependencies. Not for general memory recall or task tracking.
---

# Ontology

Use one local typed graph to model entities, relationships, dependencies, and provenance across domains. Keep authoritative records in their owning systems; the graph is a queryable index or a deliberately local dataset. Store only the properties and source references needed for the query. Do not store credentials, raw private messages, or sensitive payloads.

## New domain modeling

When the caller gives a new scenario, start from the questions the graph should answer and probe a small sample of real source records when available. Propose nodes, directed relations, source mappings, identity rules, and expected query results. Follow the [new domain modeling workflow](references/modeling.md) (including three-layer attribution and golden-check gating when evolving a derived graph) and record reusable domain graphs with the [domain profile template](templates/domain-profile.md). A modeling discussion alone does not initialize or write a graph.

## Workflow

1. Resolve the intended absolute workspace and graph. Use Python 3.10+ and resolve `scripts/ontology.py` relative to this skill directory. JSON-only graphs use the standard library; YAML schemas and OKF notes require PyYAML. Prefix commands with `python3 <skill-dir>/scripts/ontology.py --workspace <absolute-path> --graph <name>`. Use `--graph-file <path>` instead of `--graph` when a caller needs an explicit workspace-contained journal. Never guess the target or initialize a graph for a read.
2. For an authorized new graph, `init --schema <file>` with the relevant types and relation rules. Start from [service dependencies](assets/service-dependencies.json) or [document citations](assets/document-citations.json), or adapt the examples for people, projects, tasks, events, and other domains in the [schema reference](references/schema.md). Use `schema-append` for validated additions.
3. For reads, start unfamiliar sessions with `manifest` to inspect types, counts, relations, observed properties, and source authorities (or `schema show` for the full effective schema). Use `search --q <text>` to discover candidate nodes, `get --id <uuid>` or `get --ref <JSON>` to resolve identity, `query --type <type> --where <JSON>` for exact top-level filters, `related` for direct edges and their properties, and `walk` for bounded multi-hop dependencies. See [query patterns](references/queries.md) for direction, paths, and summaries.
4. For authorized writes, use `create`, `update`, `relate`, or `delete` for one change. Use `apply --file <operations.json>` for multiple changes that must succeed or fail together. Use `upsert` with an immutable `(authority, kind, external_id)` ref for repeatable imports. Use `attach_ref` only after verifying two sources identify the same entity. Display names and locators may change; edges use stable graph IDs. Deletion hides the node and its edges but does not erase journal history.
5. Check the JSON result and exit status, then run `validate` and read back affected nodes or edges. Resolve source-ref conflicts by inspecting the existing binding. If `graph_busy` persists, do not remove the lock unless an operator has verified that no writer is active.

## Indexing source records across views

If records appear in multiple lists, reports, or dashboards, follow [source identity across records and views](references/source-identity.md). Preserve one source-owned identity, distinguish canonical records from references, and check ambiguous or unresolved identities before graph writes.

Projection reconciliation: when refreshing or removing source-derived fields or edges, follow [source-to-graph reconciliation](references/projection-reconciliation.md) to verify coverage and ownership before applying a scoped diff.

Versioned evidence: when a finding depends on the exact source revision or capture, use [versioned evidence](references/versioned-evidence.md) to keep findings and anchors scoped to that snapshot.

Projection reconciliation: when an authoritative source changes and an existing graph projection needs a minimal diff update or edge removal, follow [projection reconciliation](references/projection-reconciliation.md).

## Long-form prose

When storing or reading longer entity or relationship notes, follow the optional [OKF prose storage workflow](references/prose-storage.md). Keep the graph authoritative for queryable facts and typed relations. Use `prose sync --check` to inspect projection drift and `prose sync --apply` to repair managed fields in existing notes.

## Composition

Model a graph-only plan as a single batch, using aliases to link entities created earlier in the batch. For example, add an event, link it to a project, and create follow-up task dependencies in one validated write. The graph cannot roll back side effects in another system.

For shared state, have each caller document the graph, entity types it reads/writes, the source of authority, and preconditions/postconditions. `ontology` does not automatically enforce declarations in another skill. Keep evidence and causal action records as small typed nodes and edges; do not treat a relationship as proof of causation or permission.

See the [command and storage contract](references/contract.md) for CLI flags, exit statuses, and graph storage behavior.
