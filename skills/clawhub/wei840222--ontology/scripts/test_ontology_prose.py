"""Exercise the OKF projection through the public CLI."""
import json
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest
from unittest.mock import patch

import ontology

try:
    import yaml
except ImportError:
    yaml = None

CLI = Path(__file__).resolve().with_name("ontology.py")
ASSETS = CLI.parent.parent / "assets"


@unittest.skipIf(yaml is None, "OKF projection requires PyYAML")
class ProseTests(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.workspace = Path(temp.name)
        self.bundle = self.workspace / ".ontology/demo.jsonl.okf"
        self.cli("init", "--schema", str(ASSETS / "service-dependencies.json"))
        self.source = self.cli("create", "--type", "Service", "--props", '{"name":"Checkout"}')["results"][0]["id"]
        self.target = self.cli("create", "--type", "Datastore", "--props", '{"name":"Accounts DB"}')["results"][0]["id"]

    def cli(self, *args, data=None, code=0, selector=("--graph", "demo")):
        run = subprocess.run([sys.executable, "-B", str(CLI), "--workspace", str(self.workspace),
                              *selector, *args], input=json.dumps(data) if data is not None else None,
                             capture_output=True, text=True, timeout=8)
        self.assertEqual(run.returncode, code, run.stderr)
        return json.loads(run.stdout if code == 0 else run.stderr)

    def note(self, name, frontmatter):
        path = self.bundle / name
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(f"---\n{frontmatter}\n---\n# Body\n\nKeep this exactly.\n", encoding="utf-8")
        return path

    def entity(self):
        return self.note(f"entities/{self.source}.md", f'type: Service\ntitle: Checkout\n'
                         f'x-ontology-entity-id: "{self.source}"\nx-ontology-project: [status, tags]\n'
                         'status: draft # Editorial state\nsources: [{resource: "https://example.org/spec"}]\n'
                         'x-example-custom: {flag: false}')

    def edge(self, name="db.md"):
        return self.note(f"relations/{self.source}/{name}",
                         f'type: Relation Note\ntitle: Original rationale\nx-ontology-project: [critical]\n'
                         f'x-ontology-edge: {{from: "{self.source}", rel: depends_on, to: "{self.target}"}}')

    def edge_args(self):
        return ("--from", self.source, "--rel", "depends_on", "--to", self.target)

    def test_update_projects_only_allowed_fields_and_preserves_prose(self):
        path = self.entity()
        patch = '{"name":"New: checkout","status":"active","tags":["b","a","b"],"internal":"omit"}'
        self.cli("update", "--id", self.source, "--props", patch)
        rendered = path.read_text()
        meta = yaml.safe_load(rendered.split("---\n", 2)[1])
        self.assertEqual(meta["title"], "New: checkout")
        self.assertEqual(meta["x-ontology-properties"], {"status": "active", "tags": ["b", "a", "b"]})
        self.assertIn('status: draft # Editorial state\nsources: [{resource: "https://example.org/spec"}]', rendered)
        self.assertIn('x-example-custom: {flag: false}', rendered)
        self.assertTrue(rendered.endswith("---\n# Body\n\nKeep this exactly.\n"))
        inode = path.stat().st_ino
        self.cli("update", "--id", self.source, "--props", patch)
        self.assertEqual(path.stat().st_ino, inode)

    def test_check_is_read_only_and_apply_repairs_with_either_selector(self):
        path = self.entity()
        path.write_text(path.read_text().replace('title: Checkout', 'title: Wrong'))
        original = path.read_bytes()
        check = self.cli("prose", "sync", "--check", code=1)
        self.assertEqual(check["prose"]["notes"][0]["status"], "drift")
        self.assertEqual(self.cli("get", "--id", self.source, "--with-prose")["prose"]["status"], "drift")
        self.assertEqual(path.read_bytes(), original)
        self.cli("prose", "sync", "--apply", selector=("--graph-file", ".ontology/demo.jsonl"))
        self.assertEqual(self.cli("prose", "sync", "--check")["prose"]["notes"][0]["status"], "clean")

    def test_edge_update_then_unlink_preserves_orphan(self):
        self.cli("relate", *self.edge_args())
        path = self.edge()
        self.cli("relate", *self.edge_args(), "--props", '{"critical":true}')
        data = self.cli("related", "--id", self.source, "--with-prose")
        self.assertEqual(data["edges"][0]["prose"]["status"], "clean")
        original = path.read_bytes()
        self.cli("apply", "--file", "-", data=[{"op": "unlink", "from": self.source,
                 "rel": "depends_on", "to": self.target}])
        check = self.cli("prose", "sync", "--apply", code=1)
        self.assertEqual(check["prose"]["notes"][0]["status"], "orphan")
        self.assertEqual(path.read_bytes(), original)

    def test_duplicate_binding_reports_partial_commit_without_overwriting(self):
        self.cli("relate", *self.edge_args())
        notes = [self.edge(name) for name in ("a.md", "b.md")]
        originals = [path.read_bytes() for path in notes]
        result = self.cli("relate", *self.edge_args(), "--props", '{"critical":true}', code=1)
        self.assertTrue(result["graph_committed"])
        self.assertEqual({n["status"] for n in result["prose"]["notes"]}, {"conflict"})
        self.assertEqual([path.read_bytes() for path in notes], originals)
        self.assertIs(self.cli("related", "--id", self.source)["edges"][0]["edge"]["properties"]["critical"], True)

    def test_failed_graph_batch_does_not_touch_note(self):
        path = self.entity()
        before = path.read_bytes()
        self.cli("apply", "--file", "-", code=1, data=[
            {"op": "update", "id": self.source, "properties": {"name": "New"}},
            {"op": "link", "from": self.source, "rel": "depends_on", "to": self.source}])
        self.assertEqual(path.read_bytes(), before)

    def test_projection_replaces_old_block_without_touching_next_field(self):
        path = self.entity()
        path.write_text(path.read_text().replace('status: draft # Editorial state',
                        'x-ontology-properties:\n  stale: yes\n# Keep the editorial comment\nstatus: draft # Editorial state'))
        props = {"name": "台灣 😀", "tags": [1e-9, {"x": 2e20}], "status": None}
        self.cli("update", "--id", self.source, "--props", json.dumps(props))
        rendered = path.read_text()
        meta = yaml.safe_load(rendered.split("---\n", 2)[1])
        self.assertEqual(meta["title"], props["name"])
        self.assertEqual(meta["x-ontology-properties"], {k: props[k] for k in ("status", "tags")})
        self.assertIn("# Keep the editorial comment\nstatus: draft # Editorial state", rendered)

    def test_auto_sync_ignores_unrelated_drift_and_upsert_retries_without_journal_growth(self):
        path = self.entity()
        path.write_text(path.read_text().replace('title: Checkout', 'title: Wrong'))
        before = path.read_bytes()
        self.cli("update", "--id", self.target, "--props", '{"name":"New database"}')
        self.assertEqual(path.read_bytes(), before)
        ref = {"authority": "test", "kind": "Service", "external_id": "checkout"}
        upsert = {"op": "upsert", "type": "Service", "ref": ref, "properties": {"name": "Checkout"}}
        self.cli("apply", "--file", "-", data=[{"op": "attach_ref", "id": self.source, "ref": ref}])
        path.write_bytes(before)
        journal = self.bundle.with_suffix("")
        committed = journal.read_bytes()
        result = self.cli("apply", "--file", "-", data=[upsert])
        self.assertFalse(result["changed"])
        self.assertEqual(journal.read_bytes(), committed)
        self.assertIn('title: "Checkout"', path.read_text())

    def test_symlink_note_is_never_followed_and_blocks_projection(self):
        path = self.entity()
        outside = self.workspace / "outside.md"
        outside.write_bytes(path.read_bytes())
        before = outside.read_bytes()
        path.unlink()
        path.symlink_to(outside)
        result = self.cli("update", "--id", self.source, "--props", '{"name":"New"}', code=1)
        self.assertTrue(result["graph_committed"])
        self.assertEqual(result["prose"]["notes"][0]["code"], "invalid_prose_path")
        self.assertTrue(path.is_symlink())
        self.assertEqual(outside.read_bytes(), before)

    def test_note_io_failure_does_not_hide_committed_graph_result(self):
        path = self.entity()
        before = path.read_bytes()
        real_write = ontology.atomic_write

        def fail_note(dest, payload, **kwargs):
            if dest.suffix == ".md":
                raise OSError("simulated note write failure")
            return real_write(dest, payload, **kwargs)

        args = [str(CLI), "--workspace", str(self.workspace), "--graph", "demo", "update",
                "--id", self.source, "--props", '{"name":"Updated"}']
        with patch.object(sys, "argv", args), patch.object(ontology, "atomic_write", fail_note):
            with self.assertRaises(ontology.GraphError) as raised:
                ontology.main()
        self.assertEqual(raised.exception.code, "prose_pending")
        self.assertTrue(raised.exception.details["graph_committed"])
        self.assertEqual(path.read_bytes(), before)
        self.assertEqual(self.cli("get", "--id", self.source)["node"]["properties"]["name"], "Updated")
        self.cli("prose", "sync", "--apply")
        self.assertIn('title: "Updated"', path.read_text())

    def test_without_bundle_does_not_create_one(self):
        self.assertEqual(self.cli("get", "--id", self.source, "--with-prose")["prose"]["status"], "missing")
        self.cli("prose", "sync", "--apply")
        self.assertFalse(self.bundle.exists())

    def test_render_projection_handles_empty_block_mapping_node(self):
        _, loader = ontology.frontmatter_yaml()
        raw = (
            "---\n"
            "type: Service\n"
            "title: Old\n"
            f"x-ontology-entity-id: \"{self.source}\"\n"
            "x-ontology-project: [tier]\n"
            "x-ontology-properties:\n"
            "---\n"
            "# Checkout\n"
        ).encode("utf-8")
        match, data = ontology.load_prose(raw, yaml, loader)
        # Synthesize an empty block MappingNode to verify value_end does not raise ValueError.
        real_compose = yaml.compose

        def compose_with_empty_block(source, Loader=None):
            tree = real_compose(source, Loader=Loader)
            for idx, (k, v) in enumerate(tree.value):
                if k.value == ontology.PROSE_PROPERTIES:
                    tree.value[idx] = (
                        k,
                        yaml.MappingNode("tag:yaml.org,2002:map", [], v.start_mark, v.end_mark, flow_style=False),
                    )
            return tree

        with patch.object(yaml, "compose", compose_with_empty_block):
            rendered = ontology.render_projection(
                match, data, {"title": "Checkout", ontology.PROSE_PROPERTIES: {"tier": 1}}, yaml, loader
            )
        _, parsed = ontology.load_prose(rendered, yaml, loader)
        self.assertEqual(parsed["title"], "Checkout")
        self.assertEqual(parsed[ontology.PROSE_PROPERTIES], {"tier": 1})
