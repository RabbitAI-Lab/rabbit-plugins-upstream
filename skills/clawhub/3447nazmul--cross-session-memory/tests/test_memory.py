#!/usr/bin/env python3
"""Tests for cross-session-memory (sample v0.1.0). Stdlib unittest only.

Run from the skill folder:
    python3 -m unittest tests.test_memory -v
Every test uses its own temporary store, so nothing touches a real project.
"""

import json
import os
import subprocess
import sys
import tempfile
import unittest

HERE = os.path.dirname(os.path.abspath(__file__))
SCRIPT = os.path.join(HERE, "..", "scripts", "memory.py")


class MemoryCliCase(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.store = os.path.join(self.tmp.name, ".agent-memory", "memory.json")

    def tearDown(self):
        self.tmp.cleanup()

    def cli(self, *args, expect=0):
        proc = subprocess.run(
            [sys.executable, SCRIPT, "--store", self.store, *args],
            capture_output=True, text=True)
        self.assertEqual(proc.returncode, expect,
                         "cmd %r failed: %s %s" % (args, proc.stdout, proc.stderr))
        return proc

    def load(self):
        with open(self.store, encoding="utf-8") as fh:
            return json.load(fh)

    def test_init_creates_empty_store(self):
        self.cli("init")
        data = self.load()
        self.assertEqual(data["schema_version"], 1)
        self.assertEqual(data["records"], [])

    def test_remember_and_recall_round_trip(self):
        self.cli("init")
        self.cli("remember", "proj", "stack", "n8n plus Postgres for workflows",
                 "--kind", "fact")
        out = self.cli("recall", "--query", "workflows").stdout
        self.assertIn("stack", out)
        self.assertIn("n8n plus Postgres", out)

    def test_duplicate_key_is_refused(self):
        self.cli("init")
        self.cli("remember", "proj", "stack", "first value")
        self.cli("remember", "proj", "stack", "second value", expect=2)

    def test_cross_session_persistence(self):
        """A record written by one process is visible to a later process."""
        self.cli("init")
        self.cli("remember", "proj", "owner", "Nazmul owns the Naz Neural Labs page",
                 "--kind", "fact")
        # A brand-new process (not the same Python object) recalls it.
        out = self.cli("recall", "--query", "Nazmul").stdout
        self.assertIn("Nazmul owns", out)

    def test_recall_ranking_prefers_overlap(self):
        self.cli("init")
        self.cli("remember", "proj", "unrelated", "the office plant needs water",
                 "--kind", "fact")
        self.cli("remember", "proj", "deploy", "deploy happens with GitHub Actions on Fridays",
                 "--kind", "fact")
        out = self.cli("recall", "--query", "deploy GitHub Actions").stdout
        first = out.splitlines()[0]
        self.assertIn("deploy", first)

    def test_scope_isolation(self):
        self.cli("init")
        self.cli("remember", "alpha", "key", "alpha-only secret plan", "--kind", "fact")
        self.cli("remember", "beta", "key", "beta-only launch date", "--kind", "fact")
        out = self.cli("recall", "--scope", "alpha").stdout
        self.assertIn("alpha-only", out)
        self.assertNotIn("beta-only", out)

    def test_supersede_keeps_history(self):
        self.cli("init")
        self.cli("remember", "proj", "host", "hosting is Netlify", "--kind", "decision")
        self.cli("supersede", "proj", "host", "hosting is local VM only")
        data = self.load()
        rec = [r for r in data["records"] if r["key"] == "host"][0]
        self.assertEqual(rec["text"], "hosting is local VM only")
        self.assertEqual(rec["status"], "active")
        self.assertEqual(len(rec["history"]), 1)
        self.assertEqual(rec["history"][0]["text"], "hosting is Netlify")

    def test_forget_tombstones_record(self):
        self.cli("init")
        self.cli("remember", "proj", "old", "old phone number", "--kind", "fact")
        self.cli("forget", "proj", "old")
        out = self.cli("recall").stdout
        self.assertNotIn("old phone number", out)
        data = self.load()
        rec = [r for r in data["records"] if r["key"] == "old"][0]
        self.assertEqual(rec["status"], "forgotten")
        self.assertEqual(len(rec["history"]), 1)

    def test_expire_purges_only_expired(self):
        self.cli("init")
        self.cli("remember", "proj", "temp", "temporary promo code", "--ttl-days", "-1")
        self.cli("remember", "proj", "keep", "permanent brand name", "--ttl-days", "30")
        self.cli("expire")
        data = self.load()
        by_key = {r["key"]: r["status"] for r in data["records"]}
        self.assertEqual(by_key["temp"], "expired")
        self.assertEqual(by_key["keep"], "active")

    def test_secret_is_never_stored(self):
        self.cli("init")
        self.cli("remember", "proj", "token", "my key is ghp_abcdefghij1234567890",
                 expect=2)
        self.cli("remember", "proj", "token2", "sk-abcdefghij1234567890abcdefghij",
                 expect=2)
        data = self.load()
        self.assertEqual(data["records"], [])

    def test_brief_respects_budget_and_shows_tasks(self):
        self.cli("init")
        self.cli("remember", "proj", "ship", "ship the ZIP first, never the raw file",
                 "--kind", "task")
        self.cli("remember", "proj", "host", "hosting is local VM only",
                 "--kind", "decision")
        out = self.cli("brief", "--max-tokens", "800").stdout
        self.assertIn("OPEN TASKS", out)
        self.assertIn("ship the ZIP first", out)
        self.assertIn("RECENT DECISIONS", out)
        # The estimate line must stay under the budget.
        last = [line for line in out.splitlines() if line.startswith("brief:")][0]
        used = int(last.split("~")[1].split()[0])
        self.assertLessEqual(used, 800)

    def test_session_end_logs_episode(self):
        self.cli("init")
        self.cli("session-end", "finished the invoice sample, tests 25 of 25",
                 "--scope", "proj")
        data = self.load()
        eps = [r for r in data["records"] if r["kind"] == "episode"]
        self.assertEqual(len(eps), 1)
        self.assertIn("invoice sample", eps[0]["text"])

    def test_audit_passes_clean_and_fails_on_secret(self):
        self.cli("init")
        self.cli("remember", "proj", "clean", "nothing secret here", "--kind", "fact")
        out = self.cli("audit").stdout
        self.assertIn("AUDIT PASS", out)
        # Inject a secret straight into the JSON (bypassing the CLI guard).
        data = self.load()
        data["records"][0]["text"] = "leaked ghp_abcdefghij1234567890 token"
        with open(self.store, "w", encoding="utf-8") as fh:
            json.dump(data, fh)
        proc = subprocess.run(
            [sys.executable, SCRIPT, "--store", self.store, "audit"],
            capture_output=True, text=True)
        self.assertEqual(proc.returncode, 1)
        self.assertIn("AUDIT FAIL", proc.stdout)

    def test_export_writes_human_readable_digest(self):
        self.cli("init")
        self.cli("remember", "proj", "brand", "Naz Neural Labs, orange black cream",
                 "--kind", "fact")
        out_path = os.path.join(self.tmp.name, "MEMORY.md")
        self.cli("export", "--output", out_path)
        with open(out_path, encoding="utf-8") as fh:
            text = fh.read()
        self.assertIn("Naz Neural Labs", text)
        self.assertIn("brand", text)


if __name__ == "__main__":
    unittest.main()
