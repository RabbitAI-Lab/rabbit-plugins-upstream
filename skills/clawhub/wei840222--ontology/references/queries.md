# Query and traversal reference

Use the unified CLI for every graph. Prefix commands with `python3 <skill-dir>/scripts/ontology.py --workspace /absolute/workspace --graph NAME`; alternatively use `--graph-file PATH` in place of `--graph NAME` (relative paths resolve from the workspace; absolute paths must be contained there). See [contract.md](contract.md) for identity, batches, output codes, and full command semantics.

## Direct reads, discovery, and filters

Start unfamiliar sessions with `manifest` to inspect available types, relations, observed properties, and source authorities, then use `search` to locate candidate nodes before resolving exact details with `get`, `related`, or `walk`:

```bash
# Compact graph overview (types, counts, relations, observed properties, authorities)
python3 <skill-dir>/scripts/ontology.py --workspace /srv/knowledge --graph main manifest

# Case-insensitive keyword search across properties and refs
python3 <skill-dir>/scripts/ontology.py --workspace /srv/knowledge --graph main search --q "checkout"
python3 <skill-dir>/scripts/ontology.py --workspace /srv/knowledge --graph main search --q "k8s:prod" --type Service --limit 20

# Retrieve a node by graph UUID
python3 <skill-dir>/scripts/ontology.py --workspace /srv/knowledge --graph main get --id 8dd80ca9-25b8-4c85-bf3f-f4c82cc60c84

# List all tasks or people
python3 <skill-dir>/scripts/ontology.py --workspace /srv/knowledge --graph main list --type Task
python3 <skill-dir>/scripts/ontology.py --workspace /srv/knowledge --graph main list --type Person

# Exact top-level property filters
python3 <skill-dir>/scripts/ontology.py --workspace /srv/knowledge --graph main query --type Task --where '{"status":"open"}'
python3 <skill-dir>/scripts/ontology.py --workspace /srv/knowledge --graph main query --type Task --where '{"priority":"high"}'
python3 <skill-dir>/scripts/ontology.py --workspace /srv/knowledge --graph main query --type Task --where '{"assignee":"p_001"}'
```

Query matching is exact on top-level property values; a missing property does not match null. Illustrative IDs such as `p_001` are placeholders—actual created node IDs are UUIDv4. Use source refs for external identities rather than assuming IDs are portable across graphs.

## Immediate relations

`related` returns immediate neighbors, with all edge properties preserved. Direction is explicit; an omitted direction uses the CLI default. For example:

```bash
# Project tasks
python3 <skill-dir>/scripts/ontology.py --workspace /srv/knowledge --graph main related --id proj_001 --rel has_task --direction outgoing

# Project owning person, expressed by edges from project to person
python3 <skill-dir>/scripts/ontology.py --workspace /srv/knowledge --graph main related --id proj_001 --rel has_owner

# Events attended by a person (if person -> event attendee_of edges are used)
python3 <skill-dir>/scripts/ontology.py --workspace /srv/knowledge --graph main related --id p_001 --rel attendee_of --direction outgoing

# Incoming blockers for a task when blocker -> blocked-task edges use blocks
python3 <skill-dir>/scripts/ontology.py --workspace /srv/knowledge --graph main related --id task_001 --rel blocks --direction incoming

# All immediate relations in either direction
python3 <skill-dir>/scripts/ontology.py --workspace /srv/knowledge --graph main related --id p_001 --direction both --limit 100
```

Relation orientation is a modeling choice; the comments state the orientation assumed by each example. Other useful patterns include project team members (`has_member`), project goals (`has_goal`), tasks assigned to a person (often incoming `assigned_to`), people in an organization (often incoming `member_of`), events at a location (often incoming `located_at`), and event attendees (often incoming `attendee_of` when the stored direction is person-to-event).

## Multi-hop traversal

Use `walk` for breadth-first reachability, not an all-paths or full edge export. It returns each reachable node once at shortest distance and the edge used to discover it.

```bash
python3 <skill-dir>/scripts/ontology.py --workspace /srv/knowledge --graph main walk --id proj_001 --rel has_task --direction outgoing --depth 3 --limit 100
python3 <skill-dir>/scripts/ontology.py --workspace /srv/knowledge --graph main walk --ref '{"authority":"crm:west","kind":"Person","external_id":"person-42"}' --direction both --depth 2
```

For tasks blocked by incomplete dependencies, query blocked tasks and inspect their incoming `blocks` neighbors with `related`; then inspect each neighbor's status. For no-blocker tasks, query open tasks and exclude those with incoming blocker edges. These are query recipes, not built-in aggregate operators. Overdue-task date comparison likewise requires application-side logic; property filters compare exact values.

## Domain query recipes

These concise examples preserve common people, work, events, and information lookups. Replace illustrative IDs with UUIDs returned by the graph.

```bash
# Open tasks assigned to a person
python3 <skill-dir>/scripts/ontology.py --workspace /srv/knowledge --graph main query --type Task --where '{"status":"open","assignee":"p_001"}'

# Project overview: tasks, team, goals
python3 <skill-dir>/scripts/ontology.py --workspace /srv/knowledge --graph main related --id proj_001 --rel has_task
python3 <skill-dir>/scripts/ontology.py --workspace /srv/knowledge --graph main related --id proj_001 --rel has_member
python3 <skill-dir>/scripts/ontology.py --workspace /srv/knowledge --graph main related --id proj_001 --rel has_goal

# People's assignments; organization members
python3 <skill-dir>/scripts/ontology.py --workspace /srv/knowledge --graph main related --id p_001 --rel assigned_to --direction incoming
python3 <skill-dir>/scripts/ontology.py --workspace /srv/knowledge --graph main related --id org_001 --rel member_of --direction incoming

# Events at a location and event attendees
python3 <skill-dir>/scripts/ontology.py --workspace /srv/knowledge --graph main related --id loc_001 --rel located_at --direction incoming
python3 <skill-dir>/scripts/ontology.py --workspace /srv/knowledge --graph main related --id event_001 --rel attendee_of --direction incoming

# Documents mentioning a project; policy, account, or device integrations
python3 <skill-dir>/scripts/ontology.py --workspace /srv/knowledge --graph main related --id proj_001 --rel mentions --direction incoming
python3 <skill-dir>/scripts/ontology.py --workspace /srv/knowledge --graph main list --type Policy
python3 <skill-dir>/scripts/ontology.py --workspace /srv/knowledge --graph main list --type Account
python3 <skill-dir>/scripts/ontology.py --workspace /srv/knowledge --graph main list --type Device
```

For summaries (for example, task counts by status per project or open workload by assignee), fetch matching nodes and immediate relations, then aggregate in the calling application. For a target path, use `walk`, then trace the `via` discovery edge from the target back to the root using each result's `direction`; a truncated traversal cannot prove the absence of a path.

For programmatic use, call the same CLI and parse its JSON. For example, count task status for a project using the actual direct-edge result:

```python
from collections import Counter
import json
import subprocess

def task_status_summary(cli_prefix, project_id):
    result = subprocess.run(
        [*cli_prefix, "related", "--id", project_id, "--rel", "has_task", "--limit", "1000"],
        check=True, capture_output=True, text=True,
    )
    outcome = json.loads(result.stdout)
    if outcome["truncated"]:
        raise ValueError("Too many tasks for a complete status summary")
    return Counter(item["node"]["properties"].get("status", "unknown") for item in outcome["edges"])
```
