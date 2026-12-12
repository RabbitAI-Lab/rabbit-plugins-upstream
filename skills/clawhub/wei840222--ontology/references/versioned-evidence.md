# Versioned evidence

Use this pattern to answer: What was checked, against which source snapshot, and what supports or contradicts the result? The graph indexes provenance; the owning source or retained capture supplies the evidence.

## Scope the finding and its evidence

- `Finding → evaluated_for → SourceSnapshot` records the target of the assessment, even when no evidence is available. Keep the claim, outcome, and scope explicit. A new assessment gets a new finding ref; a result about an older snapshot remains historical, not current.
- `Finding → uses → EvidenceAnchor` records evidence actually inspected. Put `role` on this edge (for example, `supports` or `contradicts`): the same anchor can play different roles for different claims.
- `EvidenceAnchor → located_in → SourceSnapshot` identifies the version containing the material addressed by the locator. `path:line` is a locator, not an identity on its own. Use an immutable ref tuple `(authority, kind, external_id)` that qualifies the anchor with its snapshot and identifies the occurrence within it. The same path and line in another snapshot gets another ref.

Resolve the source authority (such as the owning repository or capture system) before recording an ID. Record the immutable revision or capture ID, the relevant environment, capture time, and when the finding was evaluated. State what the environment describes: a checkout or capture is not proof of a deployment. A commit ID identifies committed content, not a dirty working tree. If you inspect local changes, identify that captured file set separately; retain the base commit for context if known. If there is no native immutable revision, retain the inspected input and use a digest of a deterministic manifest of relative paths and file-content digests, recording the scope and digest algorithm. A digest identifies that file set, not unrecorded environment or runtime inputs.

Open the exact snapshot before assigning a verdict. A moved locator, missing file, or unavailable revision is not by itself a contradiction. If old material cannot be recovered, report the verification gap without substituting current text. Use `unresolved` when the necessary check was not possible, with a reason and only evidence actually inspected; leave the finding without a `uses` edge if there is none.

## Runnable example: same line, different revision

In this synthetic source, the complete body of `render(text)` at `src/render.py:2` is `return normalize(text)` in `r1`. Reading the complete function in `r2` shows that its body now consists of `return text`, still at line 2. For the narrow static claim “the body of `render` directly calls `normalize`,” this is positive evidence in `r1` and contradictory evidence in `r2`, not a failed lookup of the first anchor. Whether `normalize` ran during an `r2` render in the demo runtime is a separate claim. No execution or trace was checked, so that finding has no anchor.

On an authorized scratch workspace, save the first JSON block as `schema.json` and the second as `batch.json`. These types and relations are local to the example.

```json
{
  "types": {
    "SourceSnapshot": {"required": ["revision", "environment", "captured_at"]},
    "EvidenceAnchor": {"required": ["locator"]},
    "Finding": {
      "required": ["check", "status", "evaluated_at", "note"],
      "enum": {"status": ["observed", "contradicted", "unresolved"]}
    }
  },
  "relations": {
    "evaluated_for": {"from": ["Finding"], "to": ["SourceSnapshot"], "cardinality": "many_to_one"},
    "uses": {"from": ["Finding"], "to": ["EvidenceAnchor"]},
    "located_in": {"from": ["EvidenceAnchor"], "to": ["SourceSnapshot"], "cardinality": "many_to_one"}
  }
}
```

```json
[
  {"op":"upsert","as":"r1","type":"SourceSnapshot",
   "ref":{"authority":"demo:render-source","kind":"SourceSnapshot","external_id":"r1"},
   "properties":{"revision":"r1","environment":"demo source checkout","captured_at":"2026-01-01T10:00:00Z"}},
  {"op":"upsert","as":"r2","type":"SourceSnapshot",
   "ref":{"authority":"demo:render-source","kind":"SourceSnapshot","external_id":"r2"},
   "properties":{"revision":"r2","environment":"demo source checkout","captured_at":"2026-01-02T10:00:00Z"}},
  {"op":"upsert","as":"anchor1","type":"EvidenceAnchor",
   "ref":{"authority":"demo:render-source","kind":"EvidenceAnchor","external_id":"r1:src/render.py:2"},
   "properties":{"locator":"src/render.py:2","excerpt":"return normalize(text)"}},
  {"op":"upsert","as":"anchor2","type":"EvidenceAnchor",
   "ref":{"authority":"demo:render-source","kind":"EvidenceAnchor","external_id":"r2:src/render.py:2"},
   "properties":{"locator":"src/render.py:2","excerpt":"return text"}},
  {"op":"upsert","as":"static1","type":"Finding",
   "ref":{"authority":"demo:render-review","kind":"Finding","external_id":"r1:direct-call:review-1"},
   "properties":{"check":"direct-call","status":"observed","evaluated_at":"2026-01-01T10:05:00Z","note":"Inspected the complete render body in r1; it directly calls normalize."}},
  {"op":"upsert","as":"static2","type":"Finding",
   "ref":{"authority":"demo:render-review","kind":"Finding","external_id":"r2:direct-call:review-1"},
   "properties":{"check":"direct-call","status":"contradicted","evaluated_at":"2026-01-02T10:05:00Z","note":"Inspected the complete render body in r2; its only statement returns text directly."}},
  {"op":"upsert","as":"runtime2","type":"Finding",
   "ref":{"authority":"demo:render-review","kind":"Finding","external_id":"r2:runtime-call:review-1"},
   "properties":{"check":"runtime-call","status":"unresolved","evaluated_at":"2026-01-02T10:05:00Z","note":"Target: demo runtime with r2. No runtime execution or trace was checked."}},
  {"op":"link","from":"$static1","rel":"evaluated_for","to":"$r1"},
  {"op":"link","from":"$static2","rel":"evaluated_for","to":"$r2"},
  {"op":"link","from":"$runtime2","rel":"evaluated_for","to":"$r2"},
  {"op":"link","from":"$static1","rel":"uses","to":"$anchor1","properties":{"role":"supports"}},
  {"op":"link","from":"$static2","rel":"uses","to":"$anchor2","properties":{"role":"contradicts"}},
  {"op":"link","from":"$anchor1","rel":"located_in","to":"$r1"},
  {"op":"link","from":"$anchor2","rel":"located_in","to":"$r2"}
]
```

From the scratch workspace containing both JSON files, run the following with `SKILL_DIR` set to the absolute directory containing ontology’s `SKILL.md`. Use an unused graph name; if `init` fails, stop before applying the batch.

```bash
ontology() { python3 "$SKILL_DIR/scripts/ontology.py" --workspace "$PWD" --graph versioned-evidence-demo "$@"; }
ontology init --schema schema.json &&
  ontology apply --file batch.json &&
  ontology validate &&
  ontology query --type Finding --where '{"check":"direct-call"}' &&
  ontology query --type Finding --where '{"check":"runtime-call"}'
```

Verify the first apply returns `changed: true` and validation returns `valid: true` with 7 nodes and 7 edges. The direct-call query returns two findings (`observed` and `contradicted`); the runtime-call query returns one (`unresolved`). Use the returned node IDs with `related --id ID --rel REL --direction outgoing`:

- Follow `evaluated_for` from the three findings: expect `r1`, `r2`, and `r2`, respectively.
- Follow `uses` from each static finding: expect one anchor each with `edge.properties.role` set to `supports` for `r1` and `contradicts` for `r2`. Both locators are `src/render.py:2`, but the anchor refs and node IDs differ. Follow each anchor’s `located_in` and verify it returns the same snapshot ID as its finding’s `evaluated_for`. The runtime finding has an empty `uses` result.

Replay `ontology apply --file batch.json`. Expect `changed: false`, no appended journal events, and the same refs, node IDs, and edges on readback. This is an exact replay check: `upsert` can merge different property values into an existing ref, so the writer must preserve snapshot and anchor contents under their existing refs.

## Checks the caller owns

`validate` checks the saved graph against its schema, not source freshness or truth. `many_to_one` sets an upper bound, not a required edge. Validation does not enforce same-snapshot consistency across `evaluated_for` and `located_in`, a minimum evidence count for any outcome, or `role` values in this example. Check the target snapshot, follow each evidence edge to verify its scope, and check that the evidence is sufficient for the specific claim and outcome before relying on the graph.

- **Gate:** Tie a check result to the exact candidate snapshot and relevant test environment. Treat an older result as history and an unresolved current check as unresolved, not a pass.
- **Wiki:** A citation records where a statement came from, not whether it is true. Two pages citing the same capture do not independently corroborate it.
- **Explore:** Anchor static findings to the exact source read. Record runtime behavior separately against an identified execution or trace; static code alone does not show what ran.

Use these mappings without adding domain-specific types unless a query needs them. See the [CLI contract](contract.md) for ref and batch semantics and [query patterns](queries.md) for readback.
