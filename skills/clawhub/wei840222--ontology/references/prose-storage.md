# Long-form prose with OKF

Use an optional [OKF v0.3 bundle](https://github.com/open-knowledge-format/open-knowledge-format/blob/527e81aff55992be21507e97004286789126f88c/SPEC.md) for entity background, the rationale or exceptions behind a specific edge, and source citations. Keep queryable facts, typed relations, and schema constraints in the JSONL graph. Keep relation **type** definitions (such as what `depends_on` means) in the domain schema documentation, not in every edge note. Link to externally maintained originals rather than copying them by default. The bundle has the same privacy boundary as the graph.

## Locate the bundle

Select an existing graph using the [graph CLI contract](contract.md). The bundle root is the resolved graph journal path with `.okf` appended, for both selector forms. For example, `--graph work` and `--graph-file .ontology/work.jsonl` both map to `.ontology/work.jsonl.okf/`. One graph has at most one bundle. Resolve the bundle and note paths inside the authorized workspace; never follow symlinks outside the bundle. A missing bundle or note means no local prose; a read must not create either.

Create the bundle only for an authorized prose write. Put `index.md` at its root and use it to point to existing concept pages. For example:

```markdown
---
okf_version: "0.3"
description: Background and decisions for the work graph.
---
# Work graph notes
```

## Bind Markdown to graph records

Use one active page per documented graph record. Each page is an OKF concept with YAML frontmatter and a non-empty `type`; include a readable `title`. The two binding keys below are local profile extensions, not OKF core fields. A bound page has exactly one of the binding keys. The graph ID or triple in that key identifies the record; a title, OKF concept path, or Markdown link does not. Never infer or write graph edges from prose links.

### Entity note

Use `entities/<uuid>.md` with the exact UUID returned by the graph. Resolve the entity with `get --id` or `get --ref` first. Example for `entities/8dd80ca9-25b8-4c85-bf3f-f4c82cc60c84.md`:

```markdown
---
type: Service
title: Checkout
x-ontology-entity-id: "8dd80ca9-25b8-4c85-bf3f-f4c82cc60c84"
x-ontology-project: [status]
---
# Checkout

Checkout owns order submission. The design keeps payment retries out of the request path.
```

### Relation note

Use `relations/<from-uuid>/<slug>.md` with a unique readable slug in the source UUID directory. Use `related --id <from-uuid> --rel <relation-type> --direction outgoing` and match the exact `from`, `rel`, and `to` in the returned edge. A truncated result is not evidence that an edge is missing. Look up existing notes by matching the full triple in frontmatter within the source UUID directory, never by slug alone. Example for `relations/8dd80ca9-25b8-4c85-bf3f-f4c82cc60c84/accounts-db-dependency.md`:

```markdown
---
type: Relation Note
title: Checkout depends on Accounts DB
x-ontology-edge:
  from: "8dd80ca9-25b8-4c85-bf3f-f4c82cc60c84"
  rel: depends_on
  to: "f33dbd0e-b391-45d1-b134-31f77754de6f"
x-ontology-project: [critical]
---
# Checkout depends on Accounts DB

Order submission needs live account validation. Do not remove the dependency
until the replacement validation path handles account suspension.
```

Use standard Markdown links to existing pages. Add OKF `sources` for evidence and `verified` or `stale_after` when there is a real review event or review deadline. Those fields describe the note, not the status of the node or edge. Preserve unknown extension keys when editing an existing note.

## One-way projection

- **Graph-managed:** an entity note's `type` comes from the node type; its `title` comes from the node's `name` when that is a non-blank string. With no such name, `title` is left alone. An edge note keeps its own `type` and `title`.
- **Optional per-note allowlist:** `x-ontology-project` lists unique property names to copy from the bound node or edge into `x-ontology-properties`. The CLI replaces the projected map from the current graph, omits absent keys, and preserves explicit `null` and list order. Removing a name from the allowlist removes it from the projection; it does not remove it from the graph. Do not include sensitive fields.
- **Document-managed:** prose, `sources`, `verified`, `stale_after`, OKF `status`, other extensions, and the allowlist. Graph `properties.status`, if allowlisted, appears only inside `x-ontology-properties`. The CLI never imports values from frontmatter or merges lists across stores. The graph's normal property update rules still apply.

Graph writes refresh existing bound notes for the affected objects, including upserts inside `apply`. Creating graph records does not create notes. A repeated write with the same projection leaves the note untouched. Deleting a node or unlinking an edge never deletes, moves, or rebinds a note. If a removed triple is later recreated, review the old rationale before trusting it; matching identity does not verify the prose.

## Check and repair

Use the same workspace and graph selector as for graph commands:

- `get --id ID --with-prose` or `related --id ID --with-prose`: include bundle-relative note paths and binding status without writing. `related` reports notes for its returned edges, not the neighbor nodes.
- `prose sync --check`: inspect the existing bound notes under `entities/` and `relations/` without writing. A graph with no notes is valid. A missing graph record is `orphan`; multiple notes for one key are `conflict`. The check exits 1 with structured JSON on stderr if any note requires attention.
- `prose sync --apply`: repair only managed fields in existing, unambiguous notes. Review the check output first. It will not fix bindings or orphans; unresolved issues still exit 1. Automatic repair requires block-style YAML frontmatter without anchors or aliases. Use PyYAML for projection; a graph without notes does not need it.

`validate` still checks the graph only; the projection commands check local bindings and managed fields, not full OKF conformance. CLI repair and graph writes share the graph writer lock and recheck note contents before replacing a file. Avoid editing the same note in another program while a repair runs; external editors do not honor this lock.

The graph journal commits first. If prose synchronization then fails, the CLI exits 1 with `error.code: prose_pending`, graph results, and `graph_committed: true` when journal events landed. Do **not** replay an already committed batch to fix prose. Resolve the reported note issue and use `prose sync --apply`.
