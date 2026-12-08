# Model a new domain

Use this workflow when the caller gives a new scenario, even when no packaged schema fits. Design around the questions the graph must answer, not a catalog of all possible entities.

## 1. Define the questions, scope, and source probes

- Ask what the caller wants to look up, compare, or trace. Start with one to three concrete questions and a small example of an expected answer. If the scenario gives enough context, propose those questions and state the assumptions. Clarify only ambiguities that change identity, the relationships, or what may be written.
- Decide whether this is a design discussion, a test with synthetic data, or a request to build a graph. For discussion, return a proposed model without writing graph data. For a build, resolve the authorized workspace, graph, and data sources; do not populate a real graph as part of an example.
- **Probe before drafting:** when real source systems are in scope, inspect a small sample of actual records first (real field names, value distributions, ID stability, and edge cases) before locking in types, enums, or `(authority, kind, external_id)` rules. Ground every type's source mapping and `locator` in observed data rather than guessing from names alone.

## 2. Choose nodes, edges, and fields

- Use a **node** for something with its own identity that people need to find or link from several places. Use a **property** for a description, label, or value that does not need independent links. Use an **edge** for an explicit relationship between two nodes; put context specific to that relationship on the edge.
- For each relation, write a directional sentence such as “Project is managed by Agent.” Name the allowed endpoint types. Set cardinality only if the domain actually requires a maximum in one or both directions; cardinality does not require that every node have an edge. Enable `acyclic` only for relations whose cycles are invalid.
- Keep graph IDs stable. Use a source-owned `(authority, kind, external_id)` with `upsert` when records may be loaded again. Keep names, URLs, and paths as mutable properties. Do not merge same-named records without evidence that their identities match. Keep source systems authoritative; omit sensitive data and fields that do not answer a target question. When the same record appears in multiple source notes or views, use the [source identity pattern](source-identity.md) to model canonical records, appearances, and unresolved identity separately.

## 3. Draft the smallest useful schema and domain profile

Declare the needed `types`, `relations`, endpoint rules, and constraints in JSON or YAML. Use [schema vocabulary](schema.md) for supported validation and [the command contract](contract.md) for exact syntax. Distinguish rules the CLI can enforce from conventions that need to be checked by the caller. Do not change the script simply because the domain is new.

When deriving a reusable domain graph (or a downstream domain skill), capture its target questions, source mapping contract, canonical query recipes, and 3–5 golden checks in the [domain profile template](../templates/domain-profile.md).

## 4. Test the questions before using real data

- For an authorized build or test, initialize a separate scratch graph with `init --schema FILE`, then add a few synthetic records and links in one `apply --file FILE` batch. Include at least one record that should not match.
- Run `validate` and `manifest`, then use `search`, `get`, `query`, `related`, or bounded `walk` to answer the original questions. Check the actual returned IDs, directions, and properties against the expected answers. If you declared a rule that matters, try a violating write in the scratch graph and verify that it did not change the graph. If the source will be loaded repeatedly, replay the same batch and verify no duplicate nodes or edges.
- Hand back the questions, node types, directed relations, identity rules, assumptions, and expected query results. For an implemented model, also report schema and graph locations and the observed checks. Write real records only within the authorized target and source scope.

## 5. Evolve a derived graph safely (attribution + gate)

When a derived graph gives wrong, incomplete, or hard-to-find answers, diagnose the failure before editing (for syncing routine changes from an authoritative source without changing the model, use [projection reconciliation](projection-reconciliation.md)):

1. **Attribute to one layer:**
   - **Content (`apply`):** records, mappings/locators, or evidence are missing or stale.
   - **Schema (`schema-append`):** a required type, relation, enum, cardinality, or acyclicity constraint is missing.
   - **Exposure (domain profile / query recipes / `manifest`):** the data is already in the graph, but callers searched the wrong term, missed a property key, or traversed the wrong edge direction. Fix the profile or query recipe instead of distorting the graph.
2. **Gate on a scratch copy:** before applying schema extensions or revised import rules to a live graph, test the change on a scratch copy and run `validate` plus the domain's **Golden Checks** (and a replay idempotency check). Apply to the live graph only when the new case passes without regressing existing checks.

## Worked example: project routing

Questions: “Who manages Checkout?” and “Which projects are managed by agents who do code review?” Model `Capability` as a node because it is shared and is itself a lookup starting point. A display name is only a property. This example assumes each project has at most one managing agent; an agent may manage many projects.

Save this schema:

```json
{
  "types": {
    "Project": {"required": ["name"]},
    "Agent": {"required": ["name"]},
    "Capability": {"required": ["name"]}
  },
  "relations": {
    "managed_by": {"from": ["Project"], "to": ["Agent"], "cardinality": "many_to_one"},
    "has_capability": {"from": ["Agent"], "to": ["Capability"], "cardinality": "many_to_many"}
  }
}
```

Save this synthetic batch:

```json
[
  {"op":"upsert","as":"checkout","type":"Project","ref":{"authority":"demo:routing","kind":"Project","external_id":"p-01"},"properties":{"name":"Checkout"}},
  {"op":"upsert","as":"billing","type":"Project","ref":{"authority":"demo:routing","kind":"Project","external_id":"p-02"},"properties":{"name":"Billing"}},
  {"op":"upsert","as":"reviewer","type":"Agent","ref":{"authority":"demo:routing","kind":"Agent","external_id":"a-01"},"properties":{"name":"Review Agent"}},
  {"op":"upsert","as":"operator","type":"Agent","ref":{"authority":"demo:routing","kind":"Agent","external_id":"a-02"},"properties":{"name":"Operations Agent"}},
  {"op":"upsert","as":"review","type":"Capability","ref":{"authority":"demo:routing","kind":"Capability","external_id":"c-01"},"properties":{"name":"Code Review"}},
  {"op":"link","from":"$checkout","rel":"managed_by","to":"$reviewer"},
  {"op":"link","from":"$billing","rel":"managed_by","to":"$operator"},
  {"op":"link","from":"$reviewer","rel":"has_capability","to":"$review"}
]
```

After `init`, `apply`, and `validate`, run these subcommands with the same workspace and scratch graph selector:

```sh
related --ref '{"authority":"demo:routing","kind":"Project","external_id":"p-01"}' --rel managed_by
walk --ref '{"authority":"demo:routing","kind":"Capability","external_id":"c-01"}' --direction incoming --depth 2
```

The first query should return Review Agent. The second should return Review Agent at depth 1 and Checkout at depth 2, never Billing. A second `apply` with the same batch should be a no-op. A `managed_by` link from Checkout to Operations Agent should fail while Checkout already has a manager.
