"""Black-box tests using only synthetic data and the public CLI."""

import importlib.util
import json
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest
from uuid import UUID

CLI = Path(__file__).resolve().with_name("ontology.py")
ASSETS = CLI.parent.parent / "assets"


def ref(external_id, authority="k8s:demo", kind="Service"):
    return {"authority": authority, "kind": kind, "external_id": external_id}


def service(alias, external_id, name, authority="k8s:demo"):
    return {"op": "upsert", "as": alias, "type": "Service", "ref": ref(external_id, authority),
            "properties": {"name": name}}


def link(source, target, rel="depends_on"):
    return {"op": "link", "from": source, "rel": rel, "to": target}


class OntologyTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.workspace = Path(self.temp.name).resolve()
        self.subdir = self.workspace / "nested"
        self.subdir.mkdir()
        self.journal = self.workspace / ".ontology" / "demo.jsonl"

    def cli(self, *args, data=None, cwd=None, graph="demo", code=0):
        result = subprocess.run([sys.executable, "-B", str(CLI), "--workspace", str(self.workspace),
                                 "--graph", graph, *args], cwd=cwd or self.workspace,
                                input=json.dumps(data) if data is not None else None,
                                text=True, capture_output=True, timeout=8)
        self.assertEqual(result.returncode, code, result.stderr)
        return json.loads(result.stdout if not code else result.stderr)

    def init(self, name="service-dependencies.json", graph="demo"):
        return self.cli("init", "--schema", str(ASSETS / name), graph=graph)

    def apply(self, *ops, **kwargs):
        return self.cli("apply", "--file", "-", data=ops, **kwargs)

    def test_reimport_scope_and_rename(self):
        self.init()
        ops = [service("a", "1", "Checkout"), service("b", "2", "Payments"), link("$a", "$b")]
        first = self.apply(*ops)["results"]
        first_id = first[0]["id"]
        self.assertEqual(UUID(first_id).version, 4)
        before = self.journal.read_bytes()
        second = self.apply(*ops, cwd=self.subdir)
        self.assertFalse(second["changed"])
        self.assertEqual(second["results"][0]["id"], first_id)
        self.assertEqual(self.journal.read_bytes(), before)
        moved = service("a", "1", "Checkout renamed")
        moved["properties"]["locator"] = "new/checkout"
        renamed = self.apply(moved)["results"][0]
        self.assertEqual(renamed["id"], first_id)
        replacement = self.apply(service("a", "3", "Checkout renamed"))["results"][0]["id"]
        different_authority = self.apply(service("a", "1", "Checkout renamed", "k8s:other"))["results"][0]["id"]
        self.assertEqual(len({first_id, replacement, different_authority}), 3)
        self.assertEqual(self.cli("walk", "--id", replacement)["nodes"], [])
        self.assertEqual(self.cli("get", "--ref", json.dumps(ref("1")), cwd=self.subdir)["node"]["id"], first_id)
        self.assertEqual(self.cli("validate")["edges"], 1)

    def test_explicit_ref_binding_cannot_steal(self):
        self.init()
        a, b = [r["id"] for r in self.apply(service("a", "1", "Same"), service("b", "2", "Same"))["results"]]
        another = ref("X", "inventory:demo", "Asset")
        self.apply({"op": "attach_ref", "id": a, "ref": another})
        snapshot = self.journal.read_bytes()
        failure = self.apply({"op": "update", "id": b, "properties": {"name": "Uncommitted"}},
                             {"op": "attach_ref", "id": b, "ref": another}, code=1)
        self.assertEqual(failure["error"]["code"], "conflict")
        self.assertEqual(self.journal.read_bytes(), snapshot)
        self.assertEqual(self.cli("get", "--ref", json.dumps(another))["node"]["id"], a)

    def test_invalid_batch_does_not_partially_commit(self):
        self.init()
        snapshot = self.journal.read_bytes()
        failed = self.apply(service("a", "1", "A"), service("b", "2", "B"), link("$a", "$b"), link("$b", "$a"), code=1)
        self.assertEqual(failed["error"]["code"], "constraint_violation")
        self.apply({"op": "create", "type": "Service"}, code=1)
        self.assertEqual(self.journal.read_bytes(), snapshot)
        self.assertEqual(self.cli("validate")["nodes"], 0)

    def test_late_failure_rolls_back_ref_and_properties(self):
        self.init()
        a = self.apply(service("a", "1", "Original"))["results"][0]["id"]
        new_ref = ref("doc-1", "inventory:demo", "Asset")
        before = self.journal.read_bytes()
        self.apply({"op": "update", "id": a, "properties": {"name": "Uncommitted"}},
                   {"op": "attach_ref", "id": a, "ref": new_ref}, link(a, "missing"), code=1)
        self.assertEqual(self.journal.read_bytes(), before)
        self.assertEqual(self.cli("get", "--id", a)["node"]["properties"]["name"], "Original")
        self.cli("get", "--ref", json.dumps(new_ref), code=2)

    def test_cyclic_walk_stays_within_selected_graph(self):
        self.init("document-citations.json")
        self.init("document-citations.json", graph="foreign")
        def doc(alias):
            return {"op": "upsert", "as": alias, "type": "Document",
                    "ref": ref(alias, "library:demo", "Document"), "properties": {"title": alias}}
        foreign = self.apply(doc("a"), graph="foreign")["results"][0]["id"]
        self.cli("walk", "--id", foreign, code=2)
        a = self.apply(doc("a"), doc("b"), doc("c"), link("$a", "$b", "cites"),
                       link("$b", "$a", "cites"), link("$a", "$c", "cites"))["results"][0]["id"]
        complete = self.cli("walk", "--id", a, "--depth", "32")
        bounded = self.cli("walk", "--id", a, "--depth", "32", "--limit", "1")
        self.assertEqual(len(complete["nodes"]), 2)
        self.assertNotIn(foreign, {item["node"]["id"] for item in complete["nodes"]})
        self.assertTrue(bounded["truncated"])

    def test_directions_depth_unlink_and_limit(self):
        self.init()
        results = self.apply(service("a", "1", "A"), service("b", "2", "B"), service("c", "3", "C"),
                             link("$a", "$b"), link("$b", "$c"))["results"]
        a, b, c = [r["id"] for r in results[:3]]
        data = self.cli("walk", "--id", c, "--direction", "incoming", "--depth", "2", "--rel", "depends_on")
        self.assertEqual([(r["node"]["id"], r["distance"]) for r in data["nodes"]], [(b, 1), (a, 2)])
        data = self.cli("walk", "--id", a, "--depth", "2", "--limit", "1")
        self.assertTrue(data["truncated"])
        data = self.cli("walk", "--id", a, "--depth", "2")
        self.assertEqual([r["node"]["id"] for r in data["nodes"]], [b, c])
        op = {**link(a, b), "op": "unlink"}
        self.assertTrue(self.apply(op)["changed"])
        self.assertFalse(self.apply(op)["changed"])
        self.assertEqual(self.cli("walk", "--id", a)["nodes"], [])

    def test_other_domain_and_isolated_graph(self):
        self.init("document-citations.json", graph="papers")
        def doc(alias, identifier):
            return {"op": "upsert", "as": alias, "type": "Document", "ref": ref(identifier, "library:demo", "Document"),
                    "properties": {"title": identifier}}
        ops = [doc("a", "A"), doc("b", "B"), link("$a", "$b", "cites")]
        first = self.apply(*ops, graph="papers")["results"]
        self.assertFalse(self.apply(*ops, graph="papers")["changed"])
        found = self.cli("walk", "--id", first[1]["id"], "--direction", "incoming", "--rel", "cites", graph="papers")
        self.assertEqual(found["nodes"][0]["node"]["properties"]["title"], "A")
        self.assertFalse(self.journal.exists())
        self.assertEqual(self.cli("validate", code=2)["error"]["code"], "graph_not_found")

    def test_missing_invalid_and_lock_are_distinct(self):
        self.init()
        self.assertEqual(self.cli("get", "--id", "missing", code=2)["error"]["code"], "not_found")
        self.assertEqual(self.cli("walk", "--id", "missing", "--direction", "bad", code=64)["error"]["code"], "usage")
        lock = self.journal.with_suffix(".lock")
        lock.mkdir()
        self.assertEqual(self.apply(service("a", "1", "A"), code=1)["error"]["code"], "graph_busy")
        lock.rmdir()
        with self.journal.open("ab") as stream:
            stream.write(b"partial")
        self.assertEqual(self.cli("validate", code=1)["error"]["code"], "invalid_graph")

    def test_v1_property_query_and_edge_metadata(self):
        self.init()
        edge = {**link("$a", "$b"), "properties": {"confidence": 0.8, "source": "test"}}
        a, b = [r["id"] for r in self.apply(service("a", "1", "A"), service("b", "2", "B"), edge)["results"][:2]]
        found = self.cli("query", "--where", '{"name":"B"}')
        self.assertEqual([n["id"] for n in found["nodes"]], [b])
        self.assertEqual(self.cli("query", "--where", '{"missing":null}')["nodes"], [])
        self.assertFalse(self.apply(link(a, b))["changed"])
        self.apply({**link(a, b), "properties": {"confidence": 0.9}})
        self.assertEqual(self.cli("walk", "--id", b, "--direction", "incoming")["nodes"][0]["via"]["properties"],
                         {"confidence": 0.9, "source": "test"})

    def test_v1_constraints_roll_back_atomically(self):
        schema = {"types": {"Window": {"required": ["start"], "forbidden": ["secret"],
                                      "enum": {"state": ["open", "closed"]},
                                      "datetime_order": [["start", "end"]]}}, "relations": {}}
        self.cli("init", "--schema", "-", data=schema)
        snapshot = self.journal.read_bytes()
        start = "2026-01-01T12:00:00Z"
        for bad in ({"secret": "synthetic"}, {"state": "unknown"}, {"end": "2026-01-01T11:00:00Z"},
                    {"end": "2026-01-01T13:00:00"}):
            result = self.apply({"op": "create", "type": "Window", "properties": {"start": start, **bad}}, code=1)
            self.assertEqual(result["error"]["code"], "constraint_violation")
            self.assertEqual(self.journal.read_bytes(), snapshot)
        self.apply({"op": "create", "type": "Window", "properties": {"start": start, "end": "2026-01-01T14:00:00+02:00", "state": "open"}})
        self.assertEqual(self.cli("validate")["nodes"], 1)

    def test_direct_commands_and_reference_tombstone(self):
        self.init()
        one = self.cli("create", "--type", "Service", "--props", '{"name":"One"}')["results"][0]["id"]
        two = self.apply(service("two", "uid-2", "Two"))["results"][0]["id"]
        self.cli("update", "--id", one, "--props", '{"name":"Renamed"}')
        self.cli("relate", "--from", one, "--to", two, "--rel", "depends_on", "--props", '{"weight":2}')
        data = self.cli("related", "--id", two, "--dir", "incoming")
        self.assertEqual(data["edges"][0]["edge"]["properties"], {"weight": 2})
        self.assertEqual(data["edges"][0]["node"]["properties"]["name"], "Renamed")
        self.cli("delete", "--id", two)
        self.cli("get", "--id", two, code=2)
        self.assertEqual(self.cli("related", "--id", one)["edges"], [])
        self.assertEqual(self.apply(service("two", "uid-2", "Restored"), code=1)["error"]["code"], "conflict")
        self.assertEqual(self.cli("validate")["edges"], 0)

    def test_schema_show_returns_effective_schema_without_writing(self):
        self.init()
        original = json.loads(self.journal.read_text().splitlines()[0])["schema"]
        self.assertEqual(self.cli("schema", "show"), {"ok": True, "schema": original})
        expected = {**original, "types": {**original["types"], "Owner": {"required": ["name"]}}}
        self.cli("schema-append", "--data", json.dumps({"types": {"Owner": {"required": ["name"]}}}))
        self.init("document-citations.json", graph="other")
        # A read needs neither a writer lock nor a usable prose bundle.
        self.journal.with_name("demo.lock").mkdir()
        self.journal.with_name("demo.jsonl.okf").write_text("not a bundle")
        snapshot = self.journal.read_bytes(), self.journal.stat().st_mtime_ns
        files = sorted(self.journal.parent.iterdir())
        self.assertEqual(self.cli("schema", "show", cwd=self.subdir), {"ok": True, "schema": expected})
        self.assertNotIn("Owner", self.cli("schema", "show", graph="other")["schema"]["types"])
        self.assertEqual((self.journal.read_bytes(), self.journal.stat().st_mtime_ns), snapshot)
        self.assertEqual(sorted(self.journal.parent.iterdir()), files)

    def test_schema_show_missing_graph_creates_nothing(self):
        failure = self.cli("schema", "show", code=2)
        self.assertEqual(failure["error"]["code"], "graph_not_found")
        self.assertFalse(self.journal.parent.exists())

    def test_schema_append_is_idempotent_and_validated(self):
        self.init()
        self.apply(service("one", "1", "One"))
        before = self.journal.read_bytes()
        bad = '{"types":{"Service":{"required":["missing"]}}}'
        self.assertEqual(self.cli("schema-append", "--data", bad, code=1)["error"]["code"], "constraint_violation")
        self.assertEqual(self.journal.read_bytes(), before)
        fragment = '{"types":{"Document":{"required":["title"]}}}'
        self.assertTrue(self.cli("schema-append", "--data", fragment)["changed"])
        self.assertFalse(self.cli("schema-append", "--data", fragment)["changed"])
        self.cli("create", "--type", "Document", "--props", '{"title":"Scheme"}')
        self.assertEqual(self.cli("validate")["nodes"], 2)

    @unittest.skipUnless(importlib.util.find_spec("yaml"), "YAML requires PyYAML")
    def test_yaml_schema_and_review_local_graph_path(self):
        schema = self.workspace / "schema.yaml"
        schema.write_text("types:\n  Claim:\n    required: [title]\nrelations: {}\n", encoding="utf-8")
        local = "reviews/a/graph.jsonl"
        prefix = [sys.executable, "-B", str(CLI), "--workspace", str(self.workspace), "--graph-file", local]
        def review(*args, code=0):
            result = subprocess.run([*prefix, *args], cwd=self.subdir, capture_output=True, text=True, timeout=8)
            self.assertEqual(result.returncode, code, result.stderr)
            return json.loads(result.stderr if code else result.stdout)

        review("init", "--schema", str(schema))
        a = review("create", "--type", "Claim", "--props", '{"title":"Evidence"}')["results"][0]["id"]
        self.assertEqual(review("validate", "--schema", str(schema))["nodes"], 1)
        self.assertTrue((self.workspace / local).is_file())
        snapshot = (self.workspace / local).read_bytes()
        schema.write_text("types:\n  Claim:\n    required: [title, source]\nrelations: {}\n", encoding="utf-8")
        self.assertEqual(review("validate", "--schema", str(schema), code=1)["error"]["code"], "constraint_violation")
        self.assertEqual(review("get", "--id", a)["node"]["properties"], {"title": "Evidence"})
        self.assertEqual((self.workspace / local).read_bytes(), snapshot)
        self.assertFalse(self.journal.exists())
        escape = subprocess.run([*prefix[:-1], "../outside.jsonl", "validate"], cwd=self.subdir,
                                capture_output=True, text=True, timeout=8)
        self.assertEqual(json.loads(escape.stderr)["error"]["code"], "invalid_input")

    def test_symlink_storage_refused(self):
        with tempfile.TemporaryDirectory() as other:
            (self.workspace / ".ontology").symlink_to(other, target_is_directory=True)
            result = self.cli("init", "--schema", str(ASSETS / "service-dependencies.json"), code=1)
            self.assertEqual(result["error"]["code"], "invalid_input")
            self.assertEqual(list(Path(other).iterdir()), [])

    def test_yaml_schema_rejects_duplicate_keys(self):
        if importlib.util.find_spec("yaml") is None:
            self.skipTest("PyYAML not installed")
        schema = self.workspace / "dup.yaml"
        schema.write_text(
            "types:\n  Service:\n    required: [name]\n  Service:\n    required: [id]\nrelations: {}\n",
            encoding="utf-8",
        )
        result = self.cli("init", "--schema", str(schema), code=1)
        self.assertEqual(result["error"]["code"], "invalid_schema")
        self.assertFalse(self.journal.exists())

    def test_manifest_summarizes_types_relations_and_prose_bundle(self):
        missing = self.cli("manifest", code=2)
        self.assertEqual(missing["error"]["code"], "graph_not_found")
        self.assertFalse(self.journal.exists())
        self.init()
        self.cli("apply", "--file", "-", data=[
            {"op": "upsert", "as": "api", "type": "Service", "ref": ref("svc-1"),
             "properties": {"name": "Checkout API", "tier": "critical"}},
            {"op": "upsert", "as": "db", "type": "Datastore",
             "ref": ref("db-1", authority="inv:prod", kind="Datastore"),
             "properties": {"name": "Orders DB"}},
            link("$api", "$db"),
        ])
        manifest = self.cli("manifest")["manifest"]
        self.assertEqual(manifest["graph"], "demo")
        self.assertEqual(manifest["nodes"], 2)
        self.assertEqual(manifest["edges"], 1)
        self.assertEqual(manifest["types"]["Service"]["count"], 1)
        self.assertEqual(manifest["types"]["Service"]["required"], ["name"])
        self.assertEqual(manifest["types"]["Service"]["observed_properties"], ["name", "tier"])
        self.assertEqual(manifest["types"]["Service"]["authorities"], ["k8s:demo"])
        self.assertEqual(manifest["types"]["Datastore"]["authorities"], ["inv:prod"])
        self.assertEqual(manifest["relations"]["depends_on"]["count"], 1)
        self.assertTrue(manifest["relations"]["depends_on"]["acyclic"])
        self.assertFalse(manifest["has_prose_bundle"])
        (self.workspace / ".ontology/demo.jsonl.okf").mkdir()
        self.assertTrue(self.cli("manifest")["manifest"]["has_prose_bundle"])

    def test_search_matches_properties_refs_case_insensitively_and_limits(self):
        self.init()
        self.cli("apply", "--file", "-", data=[
            {"op": "upsert", "as": "a", "type": "Service", "ref": ref("uid-checkout"),
             "properties": {"name": "Checkout Service", "tags": ["payments", "Tier-1"]}},
            {"op": "upsert", "as": "b", "type": "Service", "ref": ref("uid-billing"),
             "properties": {"name": "Billing", "meta": {"owner": "Payments Team"}}},
            {"op": "upsert", "as": "db", "type": "Datastore",
             "ref": ref("db-orders", authority="inv:prod", kind="Datastore"),
             "properties": {"name": "Orders Store"}},
        ])
        by_nested = self.cli("search", "--q", "payments")
        self.assertEqual(len(by_nested["nodes"]), 2)
        self.assertFalse(by_nested["truncated"])
        limited = self.cli("search", "--q", "payments", "--limit", "1")
        self.assertEqual(len(limited["nodes"]), 1)
        self.assertTrue(limited["truncated"])
        by_ref = self.cli("search", "--q", "inv:prod", "--type", "Datastore")
        self.assertEqual([n["properties"]["name"] for n in by_ref["nodes"]], ["Orders Store"])
        node_id = by_ref["nodes"][0]["id"]
        self.assertEqual(self.cli("search", "--q", node_id[:8])["nodes"], [])
        self.assertEqual(self.cli("search", "--q", "   ", code=1)["error"]["code"], "invalid_input")
        self.assertEqual(self.cli("search", "--q", "x", "--type", "Unknown", code=1)["error"]["code"], "invalid_input")


if __name__ == "__main__":
    unittest.main()
