#!/usr/bin/env python3
"""Local typed ontology graph; Python 3.10+ (PyYAML for YAML schema files and OKF notes)."""

import argparse
from collections import defaultdict, deque
from contextlib import contextmanager
from datetime import datetime, timezone
import json
import os
from pathlib import Path
import re
import stat
import sys
import tempfile
from uuid import uuid4


class GraphError(Exception):
    def __init__(self, code, message, status=1, **details):
        super().__init__(message)
        self.code = code
        self.status = status
        self.details = details


def require(ok, message, code="invalid_input"):
    if not ok:
        raise GraphError(code, message)


def object_fields(value, allowed, required=()):
    require(isinstance(value, dict), "Expected a JSON object")
    require(set(value) <= set(allowed) and set(required) <= set(value),
            "Unexpected fields or missing required fields")


def string(value):
    return isinstance(value, str) and bool(value) and value.strip() == value


def strings(value):
    return isinstance(value, list) and all(string(x) for x in value) and len(set(value)) == len(value)


def ref_key(value):
    fields = ("authority", "kind", "external_id")
    object_fields(value, fields, fields)
    require(all(string(value[k]) for k in fields), "Reference fields must be nonempty strings without surrounding whitespace")
    return tuple(value[k] for k in fields)


def checked_schema(schema):
    object_fields(schema, ("types", "relations"), ("types", "relations"))
    types, relations = schema["types"], schema["relations"]
    require(isinstance(types, dict) and types and isinstance(relations, dict), "Schema needs types and relations objects")
    for name, rule in types.items():
        require(string(name), "Invalid type name")
        object_fields(rule, ("required", "forbidden", "enum", "datetime_order"))
        required, forbidden = rule.get("required", []), rule.get("forbidden", [])
        require(strings(required) and strings(forbidden), "required and forbidden must list unique property names")
        require(not set(required) & set(forbidden), "A property cannot be required and forbidden")
        enums = rule.get("enum", {})
        require(isinstance(enums, dict), "enum must map property names to allowed values")
        for key, values in enums.items():
            require(string(key) and isinstance(values, list) and values, "Each enum must list at least one value")
        orders = rule.get("datetime_order", [])
        require(isinstance(orders, list), "datetime_order must be a list of [earlier, later] pairs")
        for pair in orders:
            require(isinstance(pair, list) and len(pair) == 2 and strings(pair), "Invalid datetime_order pair")
    for name, rule in relations.items():
        require(string(name), "Invalid relation name")
        object_fields(rule, ("from", "to", "acyclic", "cardinality"), ("from", "to"))
        for key in ("from", "to"):
            require(strings(rule[key]) and rule[key] and set(rule[key]) <= set(types), "Relation endpoints must name declared types")
        require(type(rule.get("acyclic", False)) is bool, "acyclic must be a boolean")
        require(rule.get("cardinality", "many_to_many") in ("one_to_one", "one_to_many", "many_to_one", "many_to_many"), "Invalid cardinality")
    return schema


def parse_json(text):
    def pairs(items):
        result = {}
        for k, v in items:
            require(k not in result, "Duplicate JSON key")
            result[k] = v
        return result

    def no_constant(_):
        raise GraphError("invalid_input", "Non-finite JSON number")

    return json.loads(text, object_pairs_hook=pairs, parse_constant=no_constant)


def encode(value):
    return json.dumps(value, ensure_ascii=True, allow_nan=False, sort_keys=True, separators=(",", ":"))


def now():
    return datetime.now(timezone.utc).isoformat()


class Graph:
    def __init__(self, schema):
        self.schema = checked_schema(schema)
        self.nodes = {}
        self.refs = {}
        self.edges = {}
        self.deleted = set()

    def node_by_ref(self, ref):
        return self.nodes.get(self.refs.get(ref_key(ref)))

    def record(self, event):
        op = event["op"]
        if op == "put":
            node = event["node"]
            node_id = node["id"]
            require(node_id not in self.deleted, "Deleted node ID cannot be reused", "conflict")
            keys = [ref_key(ref) for ref in node["refs"]]
            old = self.nodes.get(node_id)
            require(not old or all(ref_key(ref) in keys for ref in old["refs"]), "Cannot remove an existing ref", "conflict")
            require(len(set(keys)) == len(keys) and all(self.refs.get(k, node_id) == node_id for k in keys), "Source ref already belongs to a different node", "conflict")
            self.nodes[node_id] = node
            self.refs.update((k, node_id) for k in keys)
        elif op == "delete":
            node_id = event["id"]
            self.nodes.pop(node_id)
            self.deleted.add(node_id)
            for key in [k for k in self.edges if node_id in (k[0], k[2])]:
                del self.edges[key]
        elif op == "schema":
            self.schema = checked_schema(event["schema"])
        elif op in ("link", "unlink"):
            edge = event["edge"]
            key = (edge["from"], edge["rel"], edge["to"])
            if op == "link":
                self.edges[key] = edge
            else:
                self.edges.pop(key, None)
        else:
            raise GraphError("invalid_graph", "Unknown journal operation")

    def validate(self):
        for node in self.nodes.values():
            rule = self.schema["types"].get(node["type"])
            require(rule is not None, "Unknown entity type", "invalid_graph")
            properties = node["properties"]
            require(all(k in properties and properties[k] is not None for k in rule.get("required", [])),
                    f"Missing required property on {node['id']}", "constraint_violation")
            require(not any(k in properties for k in rule.get("forbidden", [])),
                    f"Forbidden property on {node['id']}", "constraint_violation")
            for key, allowed in rule.get("enum", {}).items():
                if key in properties:
                    require(any(encode(properties[key]) == encode(v) for v in allowed),
                            f"Property {key} is outside its enum on {node['id']}", "constraint_violation")
            for earlier, later in rule.get("datetime_order", []):
                if properties.get(earlier) is None or properties.get(later) is None:
                    continue
                try:
                    start = (datetime.fromisoformat(properties[earlier][:-1] + "+00:00" if properties[earlier].endswith("Z") else properties[earlier])
                             if isinstance(properties[earlier], str) else None)
                    end = (datetime.fromisoformat(properties[later][:-1] + "+00:00" if properties[later].endswith("Z") else properties[later])
                           if isinstance(properties[later], str) else None)
                    ordered = start is not None and end is not None and start <= end
                except (ValueError, TypeError):
                    ordered = False
                require(ordered, f"Expected comparable ISO dates or datetimes: {earlier} <= {later}", "constraint_violation")
        grouped = defaultdict(list)
        for source, relation, target in self.edges:
            rule = self.schema["relations"].get(relation)
            require(rule is not None, "Unknown relation type", "constraint_violation")
            require(source in self.nodes and target in self.nodes, "Relation endpoint does not exist", "constraint_violation")
            require(self.nodes[source]["type"] in rule["from"] and self.nodes[target]["type"] in rule["to"],
                    "Relation endpoint type does not match schema", "constraint_violation")
            grouped[relation].append((source, target))
        for relation, pairs in grouped.items():
            rule = self.schema["relations"][relation]
            cardinality = rule.get("cardinality", "many_to_many")
            if cardinality in ("one_to_one", "many_to_one"):
                require(len({a for a, _ in pairs}) == len(pairs), "Too many targets for a source", "constraint_violation")
            if cardinality in ("one_to_one", "one_to_many"):
                require(len({b for _, b in pairs}) == len(pairs), "Too many sources for a target", "constraint_violation")
            if rule.get("acyclic"):
                neighbors, indegree = defaultdict(list), defaultdict(int)
                for a, b in pairs:
                    neighbors[a].append(b)
                    indegree[a] += 0
                    indegree[b] += 1
                pending = deque(n for n in indegree if indegree[n] == 0)
                seen = 0
                while pending:
                    n = pending.popleft()
                    seen += 1
                    for b in neighbors[n]:
                        indegree[b] -= 1
                        if indegree[b] == 0:
                            pending.append(b)
                require(seen == len(indegree), f"Cycle in relation {relation}", "constraint_violation")

    def apply(self, operations):
        require(isinstance(operations, list) and 0 < len(operations) <= 1000, "Expected an array of 1–1000 operations")
        aliases, events, results = {}, [], []

        def endpoint(value):
            require(string(value), "Endpoint must be a node ID or an earlier $alias")
            return aliases.get(value, value)

        for op in operations:
            require(isinstance(op, dict), "Operation must be an object")
            action = op.get("op")
            if action in ("create", "upsert", "update", "attach_ref"):
                rules = {
                    "create": (("type", "properties", "as"), ("type",)),
                    "upsert": (("type", "properties", "as", "ref"), ("type", "ref")),
                    "update": (("id", "properties"), ("id", "properties")),
                    "attach_ref": (("id", "ref"), ("id", "ref")),
                }
                allowed, required = rules[action]
                object_fields(op, ("op", *allowed), required)
                props = op.get("properties", {})
                require(isinstance(props, dict), "properties must be an object")
                ref = op.get("ref")
                if "ref" in op:
                    ref_key(ref)
                old = self.node_by_ref(ref) if action == "upsert" else None
                if action == "upsert":
                    require(old is not None or ref_key(ref) not in self.refs, "Source ref is reserved by a deleted node", "conflict")
                if action in ("update", "attach_ref"):
                    old = self.nodes.get(endpoint(op["id"]))
                    require(old is not None, "Node does not exist", "conflict")
                node_type = old["type"] if old else op["type"]
                require(string(node_type) and node_type in self.schema["types"], "Unknown entity type")
                require("type" not in op or node_type == op["type"], "Source ref belongs to a different node type", "conflict")
                refs = list(old["refs"]) if old else []
                if ref is not None and ref not in refs:
                    refs.append(ref)
                properties = {**(old["properties"] if old else {}), **props}
                if old and encode(properties) == encode(old["properties"]) and refs == old["refs"]:
                    event, node = None, old
                else:
                    stamp = now()
                    node = {"id": old["id"] if old else str(uuid4()), "type": node_type,
                            "properties": properties, "refs": refs,
                            "created_at": old["created_at"] if old else stamp, "updated_at": stamp}
                    event = {"op": "put", "node": node}
                if "as" in op:
                    alias = op["as"]
                    require(isinstance(alias, str) and re.fullmatch(r"[A-Za-z][A-Za-z0-9_-]*", alias) and "$" + alias not in aliases,
                            "Alias must be unique and match [A-Za-z][A-Za-z0-9_-]*")
                    aliases["$" + alias] = node["id"]
                result = {"id": node["id"], "changed": bool(event)}
            elif action == "delete":
                object_fields(op, ("op", "id"), ("id",))
                node_id = endpoint(op["id"])
                require(node_id in self.nodes, "Node does not exist", "conflict")
                event = {"op": "delete", "id": node_id}
                result = {"id": node_id, "changed": True}
            elif action in ("link", "unlink"):
                fields = ("op", "from", "rel", "to")
                object_fields(op, (*fields, "properties") if action == "link" else fields, fields)
                properties = op.get("properties", {})
                require(isinstance(properties, dict), "Relation properties must be an object")
                require(string(op["rel"]), "Invalid relation name")
                key = (endpoint(op["from"]), op["rel"], endpoint(op["to"]))
                require(key[0] in self.nodes and key[2] in self.nodes, "Relation endpoint does not exist", "conflict")
                require(key[1] in self.schema["relations"], "Unknown relation type")
                edge = dict(zip(("from", "rel", "to"), key))
                old_edge = self.edges.get(key)
                if action == "link":
                    merged = {**(old_edge or {}).get("properties", {}), **properties}
                    if merged:
                        edge["properties"] = merged
                    changed = old_edge is None or encode(edge) != encode(old_edge)
                else:
                    changed = old_edge is not None
                event = {"op": action, "edge": edge} if changed else None
                result = {"edge": edge, "changed": changed}
            else:
                raise GraphError("invalid_input", "Unknown batch operation")
            if event:
                self.record(event)
                events.append(event)
            results.append(result)
        self.validate()
        return events, results

    def adjacency(self, relation, direction):
        require(relation is None or relation in self.schema["relations"], "Unknown relation type")
        index = defaultdict(list)
        for (source, rel, target), edge in sorted(self.edges.items()):
            if relation and rel != relation:
                continue
            if direction in ("outgoing", "both"):
                index[source].append((target, edge, "outgoing"))
            if direction in ("incoming", "both"):
                index[target].append((source, edge, "incoming"))
        return index

    def related(self, root, relation, direction, limit):
        require(1 <= limit <= 1000, "limit must be 1–1000")
        matches = self.adjacency(relation, direction)[root]
        # A self-loop appears once even when querying both directions.
        seen, results = set(), []
        for other, edge, way in matches:
            key = (edge["from"], edge["rel"], edge["to"])
            if key in seen:
                continue
            if len(results) >= limit:
                return {"edges": results, "truncated": True}
            seen.add(key)
            results.append({"edge": edge, "node": self.nodes[other], "direction": way})
        return {"edges": results, "truncated": False}

    def walk(self, root, relation, direction, depth, limit):
        require(1 <= depth <= 32 and 1 <= limit <= 1000, "depth must be 1–32 and limit 1–1000")
        index = self.adjacency(relation, direction)
        visited, results = {root}, []
        queue = deque([(root, 0)])
        while queue:
            node_id, dist = queue.popleft()
            if dist >= depth:
                continue
            for nxt, edge, way in index[node_id]:
                if nxt in visited:
                    continue
                if len(results) >= limit:
                    return {"nodes": results, "truncated": True}
                visited.add(nxt)
                queue.append((nxt, dist + 1))
                results.append({"node": self.nodes[nxt], "distance": dist + 1, "via": edge, "direction": way})
        return {"nodes": results, "truncated": False}


def graph_path(workspace, name, file=None):
    base = Path(workspace)
    require(base.is_absolute() and base.is_dir(), "--workspace must be an existing absolute directory")
    root = base.resolve()
    if file is None:
        require(re.fullmatch(r"[A-Za-z0-9][A-Za-z0-9_-]{0,63}", name), "Invalid graph name")
        path = root / ".ontology" / (name + ".jsonl")
    else:
        path = root / file
    require(path.is_relative_to(root) and path != root and ".." not in path.parts,
            "Graph path must stay within the workspace")
    require(not any(p.is_symlink() for p in (path, *path.parents) if p != root and p.is_relative_to(root)),
            "Graph storage must not be a symlink")
    require(not path.exists() or path.is_file(), "Graph path is not a regular file")
    return path


def load(path):
    if not path.is_file():
        raise GraphError("graph_not_found", "Graph does not exist; initialize it explicitly", 2)
    journal = path.read_bytes()
    require(journal.endswith(b"\n"), "Incomplete journal; no changes made", "invalid_graph")
    try:
        lines = journal.decode("utf-8").splitlines()
        header = parse_json(lines[0])
        require(header["format_version"] == 1, "Unsupported journal format", "invalid_graph")
        graph = Graph(header["schema"])
        for raw in lines[1:]:
            entry = parse_json(raw)
            require(isinstance(entry["events"], list), "Invalid journal batch", "invalid_graph")
            for event in entry["events"]:
                graph.record(event)
        graph.validate()
    except (ValueError, KeyError, IndexError, TypeError, GraphError) as exc:
        raise GraphError("invalid_graph", "Invalid journal or schema; no changes made") from exc
    return graph, journal


@contextmanager
def writer(path):
    path.parent.mkdir(mode=0o700, parents=True, exist_ok=True)
    lock = path.with_name(path.name[:-6] + ".lock" if path.name.endswith(".jsonl") else path.name + ".lock")
    try:
        lock.mkdir(mode=0o700)
    except FileExistsError:
        raise GraphError("graph_busy", "Writer lock exists; retry later or have the operator verify a stale lock") from None
    try:
        yield
    finally:
        lock.rmdir()


def atomic_write(path, data, mode=None):
    fd, name = tempfile.mkstemp(dir=path.parent, prefix=".graph-")
    try:
        with os.fdopen(fd, "wb") as stream:
            if mode is not None:
                os.fchmod(stream.fileno(), mode)
            stream.write(data)
            stream.flush()
            os.fsync(stream.fileno())
        os.replace(name, path)
    finally:
        Path(name).unlink(missing_ok=True)


EDGE_FIELDS = ("from", "rel", "to")
ENTITY_BINDING = "x-ontology-entity-id"
EDGE_BINDING = "x-ontology-edge"
PROSE_ALLOW = "x-ontology-project"
PROSE_PROPERTIES = "x-ontology-properties"


def edge_key(edge):
    return tuple(edge[k] for k in EDGE_FIELDS)


def prose_uuid(value):
    return isinstance(value, str) and re.fullmatch(
        r"[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}", value)


def frontmatter_yaml():
    try:
        import yaml
    except ImportError:
        raise GraphError("yaml_unavailable", "OKF projection requires PyYAML") from None

    class UniqueLoader(yaml.SafeLoader):
        def construct_mapping(self, node, deep=False):
            result = super().construct_mapping(node, deep=deep)
            if len(result) != len(node.value):
                raise yaml.YAMLError("Duplicate YAML key or ambiguous merge")
            return result

    return yaml, UniqueLoader


def prose_path_mode(path, root):
    require(path.is_relative_to(root) and not any(
        part.is_symlink() for part in (path, *path.parents) if part.is_relative_to(root)
    ), "Symlink in OKF path", "invalid_prose_path")
    return path.lstat().st_mode


def prose_files(root, directory):
    try:
        mode = prose_path_mode(directory, root)
    except FileNotFoundError:
        return
    except GraphError:
        yield directory
        return
    if not stat.S_ISDIR(mode):
        yield directory
        return
    for child in sorted(directory.iterdir()):
        if child.name.startswith("."):
            continue
        if not child.is_symlink() and child.is_dir():
            yield from prose_files(root, child)
        elif child.is_symlink() or (child.suffix == ".md" and child.name not in ("index.md", "log.md")):
            yield child


def load_prose(raw, yaml, loader):
    text = raw.decode("utf-8")
    match = re.match(r"\A---(\r?\n)(.*?)^---[ \t]*(?:\r?\n|\Z)", text, re.M | re.S)
    if match is None:
        require(not re.match(r"\A---\r?\n", text),
                "Unclosed frontmatter", "invalid_frontmatter")
        return None, None
    data = yaml.load(match[2], Loader=loader)
    require(isinstance(data, dict), "Frontmatter must be a YAML mapping", "invalid_frontmatter")
    return match, data


def prose_binding(data):
    if ENTITY_BINDING not in data and EDGE_BINDING not in data:
        return None
    if ENTITY_BINDING in data:
        value = data[ENTITY_BINDING]
        require(EDGE_BINDING not in data and prose_uuid(value), "Invalid entity binding", "invalid_binding")
        return value
    edge = data[EDGE_BINDING]
    require(isinstance(edge, dict) and set(edge) == set(EDGE_FIELDS) and prose_uuid(edge["from"])
            and prose_uuid(edge["to"]) and string(edge["rel"]), "Invalid edge binding", "invalid_binding")
    return edge_key(edge)


def prose_location(path, key):
    parts = path.parts
    if isinstance(key, str):
        return parts == ("entities", f"{key}.md")
    return len(parts) == 3 and parts[:2] == ("relations", key[0])


def projected_fields(key, record, data):
    allow = data.get(PROSE_ALLOW, [])
    require(strings(allow), "x-ontology-project must list unique property names", "invalid_projection")
    props = record.get("properties", {})
    managed = {}
    if isinstance(key, str):
        managed["type"] = record["type"]
        name = props.get("name")
        if isinstance(name, str) and name.strip():
            managed["title"] = name
    if PROSE_ALLOW in data or PROSE_PROPERTIES in data:
        managed[PROSE_PROPERTIES] = {name: props[name] for name in allow if name in props}
    return managed


def equal_projected(actual, expected):
    try:
        return encode(actual) == encode(expected)
    except (TypeError, ValueError):
        return False


def render_projection(match, data, changes, yaml, loader):
    # Splice only managed YAML entries instead of reserializing the frontmatter.
    source = match[2]
    tree = yaml.compose(source, Loader=loader)
    require(isinstance(tree, yaml.MappingNode) and not tree.flow_style and not any(
        getattr(event, "anchor", None) is not None for event in yaml.parse(source, Loader=loader)
    ), "Automatic repair needs a block mapping without anchors or aliases", "unsupported_frontmatter")

    def value_end(node):
        if isinstance(node, yaml.MappingNode) and not node.flow_style:
            return max((value_end(value) for _, value in node.value), default=node.end_mark.index)
        if isinstance(node, yaml.SequenceNode) and not node.flow_style:
            return max(map(value_end, node.value), default=node.end_mark.index)
        return node.end_mark.index

    def flow(value):
        if isinstance(value, dict):
            return "{" + ", ".join(f"{flow(k)}: {flow(value[k])}" for k in sorted(value)) + "}"
        if isinstance(value, list):
            return "[" + ", ".join(map(flow, value)) + "]"
        if isinstance(value, float):
            # PyYAML resolves an exponent as numeric only with a decimal mantissa.
            return re.sub(r"^(-?\d+)(e[+-]\d+)$", r"\1.0\2", encode(value))
        scalar = json.dumps(value, ensure_ascii=False, allow_nan=False)
        # YAML accepts single-code-point escapes for non-BMP characters.
        return scalar.replace("\x7f", "\\x7f").encode("ascii", "backslashreplace").decode("ascii")

    def render(key, value):
        return f"{key}: {flow(value)}"

    replacements = []
    pending = dict(changes)
    for key, value in tree.value:
        if not isinstance(key, yaml.ScalarNode) or key.value not in pending:
            continue
        start, end = key.start_mark.index, value_end(value)
        require(key.start_mark.column == 0, "Managed keys must start at column zero", "unsupported_frontmatter")
        replacement = render(key.value, pending.pop(key.value))
        if source[start:end].endswith("\n"):
            replacement += match[1]
        replacements.append((start, end, replacement))
    for start, end, replacement in reversed(replacements):
        source = source[:start] + replacement + source[end:]
    source += "".join(render(key, value) + match[1] for key, value in pending.items())
    new = (match.string[:match.start(2)] + source + match.string[match.end(2):]).encode("utf-8")
    _, parsed = load_prose(new, yaml, loader)
    require(isinstance(parsed, dict) and all(equal_projected(parsed.get(k), v) for k, v in changes.items())
            and {k: v for k, v in parsed.items() if k not in changes}
            == {k: v for k, v in data.items() if k not in changes},
            "Projection would change non-managed metadata", "unsupported_frontmatter")
    return new


def inspect_prose(journal, graph, apply=False, keys=None):
    root = journal.with_name(journal.name + ".okf")
    notes, indexed, by_record = [], defaultdict(list), defaultdict(list)

    def report(path, status, key=None, **details):
        result = {"path": path.relative_to(root).as_posix(), "status": status, **details}
        notes.append(result)
        if key is not None:
            by_record[key].append(result)

    present = True
    try:
        require(stat.S_ISDIR(prose_path_mode(root, root)), "OKF root is not a directory", "invalid_prose_path")
    except FileNotFoundError:
        present = False
    except (GraphError, OSError) as exc:
        report(root, "error", code=exc.code if isinstance(exc, GraphError) else "prose_io")
    try:
        candidates = [] if not present or notes else [p for name in ("entities", "relations") for p in prose_files(root, root / name)]
        if candidates:
            yaml, loader = frontmatter_yaml()
    except (GraphError, OSError, RecursionError) as exc:
        report(root, "error", code=exc.code if isinstance(exc, GraphError) else "prose_io")
        candidates = []

    for path in candidates:
        try:
            mode = prose_path_mode(path, root)
            require(stat.S_ISREG(mode), "Not a regular OKF note", "invalid_prose_path")
            raw = path.read_bytes()
            match, data = load_prose(raw, yaml, loader)
            if data is not None and (key := prose_binding(data)) is not None:
                indexed[key].append((path, mode, raw, match, data))
        except (GraphError, OSError, ValueError, TypeError, RecursionError, yaml.YAMLError) as exc:
            report(path, "invalid", code=exc.code if isinstance(exc, GraphError) else "note_unreadable")

    # An unreadable candidate could contain a duplicate binding; do not guess.
    scan_failed = bool(notes)
    for key, pages in indexed.items():
        if keys is not None and key not in keys:
            continue
        record = graph.nodes.get(key) if isinstance(key, str) else graph.edges.get(key)
        for path, mode, raw, match, data in pages:
            try:
                if len(pages) > 1:
                    report(path, "conflict", key, code="duplicate_binding")
                elif not prose_location(path.relative_to(root), key):
                    report(path, "invalid", key, code="invalid_note_location")
                elif not string(data.get("type")):
                    report(path, "invalid", key, code="invalid_note_type")
                elif record is None:
                    report(path, "orphan", key)
                else:
                    managed = projected_fields(key, record, data)
                    changes = {k: v for k, v in managed.items() if not equal_projected(data.get(k), v)}
                    if not changes:
                        report(path, "clean", key)
                    elif not apply or scan_failed:
                        report(path, "drift", key, fields=sorted(changes))
                    else:
                        new = render_projection(match, data, changes, yaml, loader)
                        require(prose_path_mode(path, root) == mode and path.read_bytes() == raw,
                                "Note changed during projection", "note_changed")
                        atomic_write(path, new, mode=stat.S_IMODE(mode) & 0o777)
                        report(path, "updated", key, fields=sorted(changes))
            except (GraphError, OSError, ValueError, TypeError, RecursionError, yaml.YAMLError) as exc:
                report(path, "error", key, code=exc.code if isinstance(exc, GraphError) else "prose_write_failed")
    notes.sort(key=lambda note: note["path"])
    summary = {"bundle": root.name if present else None, "notes": notes,
               "consistent": all(n["status"] in ("clean", "updated") for n in notes)}
    return summary, by_record, scan_failed


def prose_read(by_record, key, scan_failed):
    notes = by_record.get(key, [])
    if scan_failed:
        return {"status": "unknown", "notes": notes}
    if len(notes) > 1:
        return {"status": "conflict", "notes": notes}
    return notes[0] if notes else {"status": "missing"}


def read_input(name):
    return parse_json(sys.stdin.read() if name == "-" else Path(name).read_text(encoding="utf-8"))


class Parser(argparse.ArgumentParser):
    def error(self, message):
        raise GraphError("usage", message, 64)


def read_schema(name):
    if Path(name).suffix.lower() not in (".yaml", ".yml"):
        return read_input(name)
    try:
        yaml, loader = frontmatter_yaml()
    except GraphError:
        raise GraphError("yaml_unavailable", "YAML schema files require PyYAML; use JSON otherwise") from None
    try:
        return parse_json(encode(yaml.load(Path(name).read_text(encoding="utf-8"), Loader=loader)))
    except (yaml.YAMLError, TypeError, ValueError) as error:
        raise GraphError("invalid_schema", "Expected a YAML document with JSON-compatible values") from error


def merge_schema(old, fragment):
    if isinstance(old, dict) and isinstance(fragment, dict):
        return {**old, **{k: merge_schema(old[k], v) if k in old else v for k, v in fragment.items()}}
    if isinstance(old, list) and isinstance(fragment, list):
        result = list(old)
        known = {encode(v) for v in result}
        for value in fragment:
            key = encode(value)
            if key not in known:
                result.append(value)
                known.add(key)
        return result
    require(encode(old) == encode(fragment), "Schema additions cannot replace an existing value", "conflict")
    return old


def parser_for_cli():
    parser = Parser(description=__doc__)
    parser.add_argument("--workspace", required=True)
    storage = parser.add_mutually_exclusive_group(required=True)
    storage.add_argument("--graph", help="Graph name under the workspace .ontology directory")
    storage.add_argument("--graph-file", help="Explicit journal path within the workspace")
    commands = parser.add_subparsers(dest="command", required=True)
    commands.add_parser("init").add_argument("--schema", required=True, help="JSON/YAML schema file, or - for JSON stdin")
    commands.add_parser("apply").add_argument("--file", required=True, help="JSON operations file, or - for stdin")
    commands.add_parser("validate").add_argument("--schema", "-s", help="Also validate against this JSON/YAML schema without saving it")
    commands.add_parser("manifest", help="Summarize declared schema, counts, observed properties, and authorities")
    schema = commands.add_parser("schema", help="Inspect the effective graph schema")
    schema.add_subparsers(dest="schema_command", required=True).add_parser("show")
    prose = commands.add_parser("prose", help="Inspect or rebuild OKF frontmatter projections")
    sync = prose.add_subparsers(dest="prose_command", required=True).add_parser("sync")
    sync_mode = sync.add_mutually_exclusive_group(required=True)
    sync_mode.add_argument("--check", action="store_true", help="Report without changing notes")
    sync_mode.add_argument("--apply", action="store_true", help="Repair managed fields in existing notes")
    schema_input = commands.add_parser("schema-append").add_mutually_exclusive_group(required=True)
    schema_input.add_argument("--data", help="JSON schema fragment")
    schema_input.add_argument("--file", help="JSON/YAML schema fragment, or - for JSON stdin")
    for command in ("create", "update", "delete", "relate"):
        direct = commands.add_parser(command)
        if command == "create":
            direct.add_argument("--type", "-t", required=True)
        if command in ("update", "delete"):
            direct.add_argument("--id", required=True)
        if command == "relate":
            direct.add_argument("--from", dest="source", required=True)
            direct.add_argument("--rel", "-r", required=True)
            direct.add_argument("--to", required=True)
        if command == "update":
            direct.add_argument("--props", "-p", required=True)
        elif command != "delete":
            direct.add_argument("--props", "-p", default="{}")
    for command in ("list", "query", "search"):
        listing = commands.add_parser(command)
        listing.add_argument("--type", "-t")
        listing.add_argument("--limit", type=int, default=100)
        if command == "query":
            listing.add_argument("--where", "-w", default="{}", help="Exact-match JSON object of top-level properties")
        if command == "search":
            listing.add_argument("--q", required=True, help="Case-insensitive substring matched against node properties and refs")
    for command in ("get", "walk", "related"):
        sub = commands.add_parser(command)
        if command != "walk":
            sub.add_argument("--with-prose", action="store_true", help="Include read-only OKF note status")
        selector = sub.add_mutually_exclusive_group(required=True)
        selector.add_argument("--id")
        selector.add_argument("--ref", help="JSON source reference")
        if command != "get":
            sub.add_argument("--rel", "-r")
            sub.add_argument("--direction", "--dir", "-d", choices=("outgoing", "incoming", "both"), default="outgoing")
            sub.add_argument("--limit", type=int, default=100)
        if command == "walk":
            sub.add_argument("--depth", type=int, default=1)
    return parser


def operation_for(args):
    action = args.command
    if action == "relate":
        return {"op": "link", "from": args.source, "rel": args.rel, "to": args.to,
                "properties": parse_json(args.props)}
    if action == "create":
        return {"op": action, "type": args.type, "properties": parse_json(args.props)}
    if action == "update":
        return {"op": action, "id": args.id, "properties": parse_json(args.props)}
    return {"op": "delete", "id": args.id}


def commit(path, journal, events):
    if events:
        entry = encode({"events": events}) + "\n"
        atomic_write(path, journal + entry.encode())


def iter_strings(value):
    if isinstance(value, str):
        yield value
    elif isinstance(value, list):
        for item in value:
            yield from iter_strings(item)
    elif isinstance(value, dict):
        for item in value.values():
            yield from iter_strings(item)


def node_matches_search(node, needle):
    if any(needle in text.lower() for text in iter_strings(node["properties"])):
        return True
    return any(needle in ref[field].lower() for ref in node["refs"] for field in ("authority", "kind", "external_id"))


def graph_manifest(path, graph, label):
    by_type = defaultdict(list)
    for node in graph.nodes.values():
        by_type[node["type"]].append(node)
    edge_counts = defaultdict(int)
    for _, rel, _ in graph.edges:
        edge_counts[rel] += 1
    types = {}
    for name in sorted(graph.schema["types"]):
        rule = graph.schema["types"][name]
        members = by_type[name]
        types[name] = {
            "count": len(members),
            "required": list(rule.get("required", [])),
            "observed_properties": sorted({k for n in members for k in n["properties"]}),
            "authorities": sorted({ref["authority"] for n in members for ref in n["refs"]}),
        }
    relations = {}
    for name in sorted(graph.schema["relations"]):
        rule = graph.schema["relations"][name]
        relations[name] = {
            "count": edge_counts[name],
            "from": list(rule["from"]),
            "to": list(rule["to"]),
            "cardinality": rule.get("cardinality", "many_to_many"),
            "acyclic": bool(rule.get("acyclic", False)),
        }
    bundle = path.with_name(path.name + ".okf")
    try:
        has_bundle = stat.S_ISDIR(prose_path_mode(bundle, bundle))
    except (FileNotFoundError, GraphError, OSError):
        has_bundle = False
    return {
        "graph": label,
        "nodes": len(graph.nodes),
        "edges": len(graph.edges),
        "types": types,
        "relations": relations,
        "has_prose_bundle": has_bundle,
    }


def main():
    args = parser_for_cli().parse_args()
    path = graph_path(args.workspace, args.graph, args.graph_file)
    if args.command == "init":
        schema = checked_schema(read_schema(args.schema))
        with writer(path):
            require(not path.exists(), "Graph already exists", "conflict")
            atomic_write(path, (encode({"format_version": 1, "schema": schema}) + "\n").encode())
        return {"graph": args.graph if args.graph is not None else str(path), "format_version": 1}
    if args.command == "prose":
        if args.apply:
            if not path.is_file():
                raise GraphError("graph_not_found", "Graph does not exist; initialize it explicitly", 2)
            with writer(path):
                graph, _ = load(path)
                summary, _, _ = inspect_prose(path, graph, apply=True)
        else:
            graph, _ = load(path)
            summary, _, _ = inspect_prose(path, graph)
        if not summary["consistent"]:
            raise GraphError("prose_inconsistent", "OKF notes require attention", prose=summary)
        return {"prose": summary}
    if args.command in ("apply", "create", "update", "delete", "relate", "schema-append"):
        if not path.is_file():
            raise GraphError("graph_not_found", "Graph does not exist; initialize it explicitly", 2)
        with writer(path):
            graph, journal = load(path)
            if args.command == "schema-append":
                fragment = parse_json(args.data) if args.data is not None else read_schema(args.file)
                require(isinstance(fragment, dict), "Schema fragment must be an object")
                merged = checked_schema(merge_schema(graph.schema, fragment))
                events = [] if encode(merged) == encode(graph.schema) else [{"op": "schema", "schema": merged}]
                if events:
                    graph.record(events[0])
                    graph.validate()
                    commit(path, journal, events)
                return {"changed": bool(events), "schema": graph.schema}
            if args.command == "apply":
                operations = read_input(args.file)
            else:
                operations = [operation_for(args)]
            events, results = graph.apply(operations)
            commit(path, journal, events)
            response = {"changed": bool(events), "results": results}
            # Retry projection on a no-op without appending any journal events.
            keys = {edge_key(item["edge"]) if "edge" in item else item["id"] for item in results}
            summary, _, _ = inspect_prose(path, graph, apply=True, keys=keys)
            if summary["notes"]:
                response["prose"] = summary
            if any(n["status"] not in ("clean", "updated", "orphan") for n in summary["notes"]):
                raise GraphError("prose_pending", "Graph operation succeeded; OKF notes need attention",
                                 graph_committed=bool(events), **response)
            return response
    graph, _ = load(path)
    if args.command == "manifest":
        label = args.graph if args.graph is not None else str(path)
        return {"manifest": graph_manifest(path, graph, label)}
    if args.command == "schema" and args.schema_command == "show":
        return {"schema": graph.schema}
    if args.command == "validate":
        if args.schema is not None:
            graph.schema = checked_schema(read_schema(args.schema))
            graph.validate()
        return {"valid": True, "nodes": len(graph.nodes), "edges": len(graph.edges)}
    if args.command in ("list", "query", "search"):
        require(args.type is None or args.type in graph.schema["types"], "Unknown entity type")
        require(1 <= args.limit <= 1000, "limit must be 1–1000")
        if args.command == "search":
            require(isinstance(args.q, str) and bool(args.q.strip()), "--q must be a nonempty search string")
            needle = args.q.strip().lower()
            selected = sorted(
                (n for n in graph.nodes.values()
                 if (args.type is None or n["type"] == args.type) and node_matches_search(n, needle)),
                key=lambda n: n["id"],
            )
            return {"nodes": selected[:args.limit], "truncated": len(selected) > args.limit}
        where = parse_json(args.where) if args.command == "query" else {}
        require(isinstance(where, dict), "--where must be a JSON object")
        selected = sorted(
            (n for n in graph.nodes.values()
             if (args.type is None or n["type"] == args.type)
             and all(k in n["properties"] and encode(n["properties"][k]) == encode(v)
                     for k, v in where.items())),
            key=lambda n: n["id"],
        )
        return {"nodes": selected[:args.limit], "truncated": len(selected) > args.limit}
    node = graph.nodes.get(args.id) if args.id is not None else graph.node_by_ref(parse_json(args.ref))
    if node is None:
        raise GraphError("not_found", "No matching node", 2)
    if args.command in ("get", "related"):
        result = ({"node": node} if args.command == "get" else
                  graph.related(node["id"], args.rel, args.direction, args.limit))
        if args.with_prose:
            keys = {node["id"]} if args.command == "get" else {edge_key(item["edge"]) for item in result["edges"]}
            summary, by_record, scan_failed = inspect_prose(path, graph, keys=keys)
            if args.command == "get":
                result["prose"] = prose_read(by_record, node["id"], scan_failed)
            else:
                for item in result["edges"]:
                    item["prose"] = prose_read(by_record, edge_key(item["edge"]), scan_failed)
            if scan_failed:
                result["prose_issues"] = [n for n in summary["notes"] if n["status"] in ("invalid", "error")]
        return result
    return graph.walk(node["id"], args.rel, args.direction, args.depth, args.limit)

def cli():
    try:
        print(encode({"ok": True, **main()}))
    except GraphError as error:
        print(encode({"ok": False, "error": {"code": error.code, "message": str(error)},
                      **error.details}), file=sys.stderr)
        sys.exit(error.status)
    except (ValueError, RecursionError, OSError) as error:
        print(encode({"ok": False, "error": {"code": "input_or_io_error", "message": type(error).__name__}}), file=sys.stderr)
        sys.exit(1)



if __name__ == "__main__":
    cli()
