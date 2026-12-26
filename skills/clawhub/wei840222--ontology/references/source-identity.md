# Source identity across records and views

Use this pattern when an item appears in an authoritative record and in one or more lists, dashboards, reports, or other views. The graph indexes these appearances; the owning source still decides what the item is and what its state means.

## Give the item one stable identity

1. Identify the owning source and the canonical record before assigning an ID. Reuse an existing immutable, non-reused ID where available. If the source has no stable ID, add one to the canonical record only when source edits are authorized and the item actually needs cross-view tracking. Start with a few items; do not backfill the whole source by default.
2. Put the same value in references to that record rather than minting a new ID for every appearance. The source adapter owns the marker syntax. An editable Markdown list could use an invisible `<!-- item-id: <uuid> -->` on the canonical item and `<!-- item-ref: <uuid> -->` on each view. Other source formats can use a frontmatter key, database ID, or native reference. The graph CLI does not read these markers itself.
3. Index with `upsert` and an exact `(authority, kind, external_id)` source ref. Scope `authority` to the system or collection that owns the ID; `kind` and `external_id` are not mutable labels. The graph node ID is separate. Titles, paths, URLs, line numbers, and content hashes are locators or matching hints, not identity. A rename, reorder, or move within the same authority keeps the source ID. A copied item receives a new ID only when it is independently tracked.

## Resolve and reconcile before writing

- Collect canonical records and references separately in the authorized scope. Require one current canonical record for each indexed source ref; repeated references across views are allowed. Report duplicate canonical records, unresolved references, and incomplete scans. Leave affected identities and links unchanged until resolved. Do not merge by label or infer deletion, completion, or another state transition from a missing row, a failed read, or a derived view.
- Use separate relations for a canonical record and a view occurrence when queries need that distinction. The locator belongs to the occurrence or record it identifies. Record multiple occurrences within the same view as properties (for example, a list of locators) or as their own nodes when independent lookup matters; a directed triple only has one edge.
- On a verified move, update the locator without changing the ref. If the canonical surface is a different node, explicitly unlink the old canonical edge and link the new one in the same validated batch. Repoint view locators only when verified. Do not discard historical appearances merely because they are absent from a current view.
- Reconcile dated state evidence in the owning source before projecting state. A reference is evidence of appearance, not evidence that the action succeeded. Source edits and graph commits are separate operations; validate both and report any partial completion. If a source already has a prose record, link to it rather than requiring an OKF copy.

## Worked example: source record and report

Use synthetic data to test source and view roles. The `many_to_one` constraint is an upper bound, not proof that every item has a canonical record. The caller checks source coverage and reference resolution before `apply`; `validate` checks only the graph.

```json
{
  "types": {"Item": {"required": ["name", "locator"]}, "Surface": {"required": ["name"]}},
  "relations": {
    "primary_record_in": {"from": ["Item"], "to": ["Surface"], "cardinality": "many_to_one"},
    "referenced_in": {"from": ["Item"], "to": ["Surface"]}
  }
}
```

```json
[
  {"op":"upsert","as":"source","type":"Surface","ref":{"authority":"demo:surfaces","kind":"Surface","external_id":"registry-01"},"properties":{"name":"Registry"}},
  {"op":"upsert","as":"view","type":"Surface","ref":{"authority":"demo:surfaces","kind":"Surface","external_id":"report-01"},"properties":{"name":"Report"}},
  {"op":"upsert","as":"item","type":"Item","ref":{"authority":"demo:registry","kind":"Item","external_id":"item-07"},"properties":{"name":"Verify example record","locator":"registry/items.md"}},
  {"op":"link","from":"$item","rel":"primary_record_in","to":"$source"},
  {"op":"link","from":"$item","rel":"referenced_in","to":"$view"}
]
```

Run `init --schema FILE` and `apply --file FILE` on an authorized scratch graph using the two blocks. Read the item by ref and use `related` with each relation to verify exactly one Registry and one Report. Replay the same batch and verify no journal change. Rename and move the item by upserting the same ref, then confirm the node ID is unchanged. Add an item with the same title but another source ID and confirm it gets a different node ID. Test duplicate canonical markers and an unresolved view reference in synthetic source material; the caller should report them without applying changes for those items.

See the [CLI contract](contract.md) for ref and batch semantics and [new domain modeling](modeling.md) for the design-to-verification workflow.
