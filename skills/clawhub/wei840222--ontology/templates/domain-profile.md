# Domain Graph Profile: <Domain Name>

Copy and fill this one-page profile when deriving a new domain graph from `ontology`. Keep it short so any caller can orient from this file plus `manifest` without re-deriving conventions.

## 1. Scope & Target Questions

- **Workspace / Graph:** `--workspace <absolute-path> --graph <name>` (or `--graph-file <path>`)
- **OKF Prose Bundle:** `none` | `<graph>.jsonl.okf` (what rationale belongs in prose)
- **Target Questions (3–5):**
  1. <Question 1 — expected answer shape>
  2. <Question 2 — expected answer shape>
  3. <Question 3 — expected answer shape>

## 2. Source Mapping Contract (Probe-Grounded)

Ground every node type in observed source records before writing.

| Type | Owning Source | `ref.authority` | `ref.kind` | `ref.external_id` (immutable) | `locator` (mutable) | Required Properties |
| --- | --- | --- | --- | --- | --- | --- |
| `<TypeA>` | `<system/repo>` | `<scope:id>` | `<Kind>` | `<uid / stable key>` | `<path / URL>` | `name`, ... |

### Relations

| Relation | Direction (`from -> to`) | Cardinality | Acyclic | Edge Properties |
| --- | --- | --- | --- | --- |
| `<rel_name>` | `<TypeA> -> <TypeB>` | `many_to_one` | `false` | `<role / since / ...>` |

## 3. Canonical Query Recipes

```bash
# Orient on graph state
python3 <skill-dir>/scripts/ontology.py --workspace <ws> --graph <name> manifest

# Discover candidates by keyword, then resolve
python3 <skill-dir>/scripts/ontology.py --workspace <ws> --graph <name> search --q "<keyword>" --type <TypeA>
python3 <skill-dir>/scripts/ontology.py --workspace <ws> --graph <name> related --id <uuid> --rel <rel_name> --direction outgoing
```

## 4. Golden Checks (Regression Gate)

Run `validate` plus these known-answer checks on a scratch copy before applying schema or import-rule changes to the live graph:

1. **Check 1:** `<command>` → expect `<exact count / node / relation>`
2. **Check 2:** `<command>` → expect `<exact count / node / relation>`
3. **Negative / Constraint Check:** `<invalid write or non-matching query>` → expect `<rejection or exclusion>`

## 5. Attribution Notes (Optional)

Record recurring failures by layer so fixes target the right level:
- **Content** (`apply`): missing nodes, stale mappings/locators, unanchored evidence.
- **Schema** (`schema-append`): missing types, required/enum/acyclic/cardinality rules.
- **Exposure** (this profile / query recipes / `manifest`): data exists, but callers missed it or queried the wrong direction.
