# Ontology Graph — CLI contract

All commands use one local CLI and one graph-selection form:

`python3 <skill-dir>/scripts/ontology.py --workspace /absolute/workspace --graph NAME COMMAND ...`

Alternatively select a file with `--graph-file PATH` instead of `--graph NAME`. A relative graph-file path is resolved from the workspace; an absolute path must be contained in it. A named graph is stored at `.ontology/NAME.jsonl` (name: `[A-Za-z0-9][A-Za-z0-9_-]{0,63}`). Workspace paths are absolute, and command behavior does not depend on the current working directory. The examples below use `python3 <skill-dir>/scripts/ontology.py --workspace /srv/knowledge --graph main` as the common prefix.

## Identity and references

Created nodes receive graph-owned UUIDv4 IDs; edges use those IDs. IDs are not derived from names, URLs, titles, or paths. A ref has exactly `authority`, `kind`, and `external_id`; its tuple is unique per graph and compared exactly. Use an adapter's source-owned, non-reused identity. For Kubernetes, include the cluster in authority and use the object UID as external_id; put a reusable path in a locator property. Keep an AWS ARN as identity when suitable, or use it as a locator if the underlying identity may be reused. Independently built graphs need not share UUIDs: use refs for interchange, not names.

## Schema and initialization

`init --schema FILE` initializes a graph with a schema. JSON uses the standard library; .yaml/.yml schemas require PyYAML. Schemas have top-level `types` and `relations`. A type may declare `required` (non-null property names), `forbidden` (absent property names), `enum` (property names mapped to allowed JSON values), and `datetime_order` pairs `[earlier, later]`. When both ordered fields are non-null, their ISO dates/datetimes must be comparable and earlier must not follow later. Missing optional enum properties are not checked; explicit null must be permitted by the enum. A relation may declare allowed `from` and `to` type arrays, `acyclic`, and `cardinality` (`one_to_one`, `one_to_many`, `many_to_one`, or `many_to_many`, default). This is a small validation vocabulary, not general JSON Schema interpretation.

`schema-append --data JSON` or `schema-append --file JSON_OR_YAML` recursively merges dictionaries and adds list entries. It validates transactionally and rejects conflicting scalar changes; it is not an in-place override mechanism.

## Commands

Every command below has the common global workspace and graph selector shown above.

- `init --schema FILE`: initialize the selected graph; schema may be JSON, YAML, or YML as described above.
- `create --type TYPE [--props JSON]`: create a distinct node. When using `apply`, the create operation can declare an `as` alias for later operations.
- `update --id ID --props JSON`: shallow-merge properties without changing identity; null is a value, not a deletion.
- `delete --id ID`: remove the node and cascade-delete its incident edges. Its refs remain reserved, so creating/upserting the same ref after deletion is rejected. This is not permanent erasure.
- `relate --from ID --rel REL --to ID [--props JSON]`: create or update a directed relation. An edge is keyed by its directed triple; repeating it merges supplied edge properties, while omitted properties are retained. No parallel edges with the same triple. To remove an edge, use `apply` with `unlink`.
- `get --id ID` or `get --ref JSON`: retrieve one node. Add `--with-prose` for optional read-only note status.
- `list [--type TYPE] [--limit N]`: list matching nodes.
- `query [--type TYPE] [--where JSON] [--limit N]`: additionally filter by exact top-level property values; missing fields do not match null.
- `search --q TEXT [--type TYPE] [--limit N]`: case-insensitive substring match across string property values (including nested lists/objects) and source refs. Returns `{"ok": true, "nodes": [...], "truncated": bool}`.
- `related --id ID` or `related --ref JSON` `[--rel REL] [--direction outgoing|incoming|both] [--limit N]`: return immediate neighboring nodes and preserve all edge properties.
- `walk --id ID` or `walk --ref JSON`: breadth-first traversal with optional `--rel`, `--direction outgoing|incoming|both`, `--depth 1..32`, and `--limit 1..1000`. Each reachable node appears once at shortest distance, with the discovery edge; this is not an all-paths/all-edges export.
- `prose sync --check` or `prose sync --apply`: inspect or repair existing OKF projections. `related` also accepts `--with-prose` for returned edges. See [prose storage](prose-storage.md) for ownership, exit statuses, and repair behavior.
- `manifest`: replay the selected graph and return a compact summary of declared types (counts, required fields, observed property keys, ref authorities), declared relations (counts, endpoints, cardinality, acyclicity), and whether an OKF prose bundle exists. Never initializes a graph or takes a writer lock; a missing graph exits 2 with `graph_not_found`.
- `schema show`: replay the selected graph and return `{"ok": true, "schema": {...}}` with its effective schema, including committed `schema-append` changes. This read never initializes a graph, takes a writer lock, or touches OKF notes. A missing graph exits 2 with `graph_not_found`.
- `validate [--schema FILE]`: validate against the saved schema. When a separate schema is supplied, also validate against that schema without saving it. Passing both checks does not imply the schemas are equal; compare the `schema show` result with the expected schema when equality matters.
- `apply --file PATH` (or `apply --file -` for JSON on stdin): submit a batch of up to 1,000 operations. IDs may be UUIDs or earlier aliases prefixed with `$`. Supported operations are create, upsert, update, attach_ref, link, unlink, and delete; batch deletes cascade incident edges.

Example batch:

```json
[
  {"op":"upsert","as":"checkout","type":"Service","ref":{"authority":"k8s:demo","kind":"Service","external_id":"uid-1"},"properties":{"name":"checkout","locator":"prod/checkout"}},
  {"op":"upsert","as":"db","type":"Datastore","ref":{"authority":"inventory:demo","kind":"Datastore","external_id":"db-1"},"properties":{"name":"accounts"}},
  {"op":"link","from":"$checkout","rel":"depends_on","to":"$db","properties":{"critical":true}}
]
```

Upsert reuses an existing ref binding and shallow-merges properties; a type mismatch is rejected. `attach_ref` adds a verified ref to an existing node without merging by name. A ref already bound to another node rejects the whole batch. Link/unlink use directed triples; repeated operations are no-ops apart from supplied link-property merges. Batches validate final graph constraints before commit. Batches that fail graph validation persist neither prior steps nor generated IDs; unchanged operations do not write new journal events. OKF projection runs after graph commit. A `prose_pending` response can contain `graph_committed: true`; repair the notes separately rather than resubmitting the batch.

## Storage, output, and limits

Success returns JSON on stdout (exit 0). Graph/node not found exits 2; CLI usage exits 64; other failures exit 1 with a stable JSON error code on stderr. Reads replay the selected graph. Writes retain old records and atomically replace the file with the validated result; writers use a local lock. Network-filesystem crash recovery and power-loss durability are not guaranteed. Verify a leftover lock with an operator before removing it. This is a small local graph, not a distributed database; there is no sync service, automatic cross-source merge, or access-control authority.
