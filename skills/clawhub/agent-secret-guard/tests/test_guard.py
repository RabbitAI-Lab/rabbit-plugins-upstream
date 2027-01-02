"""Tests for agent_secret_guard.

All fake credentials are assembled at runtime from fragments so that no
real-looking secret literal ever exists in this repository (and so the
scanner does not flag its own test suite).
"""

import io
import json
import os
import subprocess
import sys
import tempfile
import unittest
from contextlib import redirect_stderr, redirect_stdout
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

import agent_secret_guard as guard  # noqa: E402

# Runtime-assembled fakes (never write these as contiguous literals).
FAKE_OPENAI = "sk-" + "A1b2C3d4E5f6" * 3
FAKE_ANTHROPIC = "sk-ant-" + "Z9y8X7w6V5u4" * 3
FAKE_GITHUB = "ghp_" + "Ab3dEf7H" * 5
FAKE_GITHUB_PAT = "github_pat_" + "Qw9Er8Ty7Ui6" * 3
FAKE_AWS = "AKIA" + "1234567890ABCDEF"
FAKE_GOOGLE = "AIza" + "SyD9x8W7v6U5t4R3q2P1o0N9m8L7k6J5h4G"
FAKE_SLACK = "xoxb-" + "123456789012-AbCdEfGhIjKl"
FAKE_STRIPE = "sk_live_" + "51H7exampleFakeKey000000".replace("example", "AbCdEf")
FAKE_JWT = ("eyJ" + "hbGciOiJIUzI1NiJ9" + "."
            + "eyJzdWIiOiIxMjM0NTY3ODkwIn0" + "."
            + "SflKxwRJSMeKKF2QT4fwpMeJf36POk6yJV")
FAKE_PEM = "-----BEGIN " + "PRIVATE KEY-----"
FAKE_DB_PASSWORD = "Tr0ub4dor" + "&3xtraLong"
FAKE_DB_URL = "postgres://appuser:" + FAKE_DB_PASSWORD + "@db.internal:5432/app"
FAKE_GENERIC = "kX9mQ2wZ" + "8vN4pL7rT1yB6sD3"


def run_cli(argv):
    out, err = io.StringIO(), io.StringIO()
    with redirect_stdout(out), redirect_stderr(err):
        code = guard.main(argv)
    return code, out.getvalue(), err.getvalue()


class ScanTestCase(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.root = Path(self.tmp.name)

    def tearDown(self):
        self.tmp.cleanup()

    def write(self, name, content):
        path = self.root / name
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(content, encoding="utf-8")
        return path

    def scan_json(self, *extra):
        code, out, _ = run_cli(["scan", str(self.root), "--json", *extra])
        return code, json.loads(out)


class TestDetection(ScanTestCase):
    def assert_rule_detected(self, content, rule):
        self.write("leak.txt", content + "\n")
        code, payload = self.scan_json()
        self.assertEqual(code, 1)
        rules = [f["rule"] for f in payload["findings"]]
        self.assertIn(rule, rules)

    def test_openai_key(self):
        self.assert_rule_detected("key = " + FAKE_OPENAI, "openai-api-key")

    def test_anthropic_key(self):
        self.assert_rule_detected("key = " + FAKE_ANTHROPIC, "anthropic-api-key")

    def test_github_token(self):
        self.assert_rule_detected("t = " + FAKE_GITHUB, "github-token")

    def test_github_fine_grained_pat(self):
        self.assert_rule_detected("t = " + FAKE_GITHUB_PAT,
                                  "github-fine-grained-pat")

    def test_aws_access_key(self):
        self.assert_rule_detected("id = " + FAKE_AWS, "aws-access-key-id")

    def test_google_api_key(self):
        self.assert_rule_detected("k = " + FAKE_GOOGLE, "google-api-key")

    def test_slack_token(self):
        self.assert_rule_detected("s = " + FAKE_SLACK, "slack-token")

    def test_stripe_live_key(self):
        self.assert_rule_detected("s = " + FAKE_STRIPE, "stripe-live-key")

    def test_jwt(self):
        self.assert_rule_detected("auth header: Bearer " + FAKE_JWT, "jwt")

    def test_pem_private_key(self):
        self.assert_rule_detected(FAKE_PEM, "pem-private-key")

    def test_database_url_password(self):
        self.assert_rule_detected("DATABASE_URL=" + FAKE_DB_URL,
                                  "database-url-password")

    def test_generic_assignment(self):
        self.write("config.env", "MY_SERVICE_API_KEY=" + FAKE_GENERIC + "\n")
        code, payload = self.scan_json()
        self.assertEqual(code, 1)
        rules = [f["rule"] for f in payload["findings"]]
        self.assertIn("generic-credential-assignment", rules)

    def test_recursive_and_skips_node_modules(self):
        self.write("src/deep/nested.txt", "k = " + FAKE_OPENAI + "\n")
        self.write("node_modules/pkg/index.js", "k = " + FAKE_GITHUB + "\n")
        code, payload = self.scan_json()
        self.assertEqual(code, 1)
        paths = [f["path"] for f in payload["findings"]]
        self.assertTrue(any("nested.txt" in p for p in paths))
        self.assertFalse(any("node_modules" in p for p in paths))


class TestRedactionAndPlaceholders(ScanTestCase):
    def test_output_is_redacted(self):
        self.write("leak.txt", "k = " + FAKE_OPENAI + "\n")
        code, out, _ = run_cli(["scan", str(self.root)])
        self.assertEqual(code, 1)
        self.assertNotIn(FAKE_OPENAI, out)
        self.assertIn(FAKE_OPENAI[:4] + "***", out)
        self.assertIn("leak.txt:1", out)

    def test_json_output_is_redacted(self):
        self.write("leak.txt", "k = " + FAKE_GITHUB + "\n")
        _, payload = self.scan_json()
        self.assertNotIn(FAKE_GITHUB, json.dumps(payload))

    def test_placeholders_not_flagged(self):
        self.write(".env.example",
                   "OPENAI_API_KEY=your-api-key-here\n"
                   "ANTHROPIC_API_KEY=<your-key>\n"
                   "SOME_TOKEN=${SOME_TOKEN}\n"
                   "OTHER_SECRET=changeme-please-now\n"
                   "EXAMPLE_KEY=example-value-123456\n")
        code, payload = self.scan_json()
        self.assertEqual(code, 0)
        self.assertTrue(payload["clean"])

    def test_entry_point_assignment_not_flagged(self):
        self.write("pyproject.toml",
                   '[project.scripts]\n'
                   'agent-secret-guard = "agent_secret_guard:main"\n')
        code, payload = self.scan_json()
        self.assertEqual(code, 0)
        self.assertTrue(payload["clean"])

    def test_clean_tree_exit_zero(self):
        self.write("README.md", "# hello\nNo credentials here.\n")
        code, out, _ = run_cli(["scan", str(self.root)])
        self.assertEqual(code, 0)
        self.assertIn("Clean", out)

    def test_allowlist_file(self):
        self.write("fixtures/sample.txt", "k = " + FAKE_OPENAI + "\n")
        self.write(".secret-guard-allow",
                   "# test fixtures\nopenai-api-key:fixtures/*.txt\n")
        code, payload = self.scan_json()
        self.assertEqual(code, 0)
        self.assertTrue(payload["clean"])


class TestInitHookDoctor(ScanTestCase):
    def test_init_is_idempotent(self):
        code1, _, _ = run_cli(["init", str(self.root)])
        self.assertEqual(code1, 0)
        snapshot = {name: (self.root / name).read_text(encoding="utf-8")
                    for name in (".claudeignore", ".cursorignore", ".gitignore",
                                 "hooks/pre-commit")}
        code2, out2, _ = run_cli(["init", str(self.root)])
        self.assertEqual(code2, 0)
        for name, content in snapshot.items():
            self.assertEqual((self.root / name).read_text(encoding="utf-8"),
                             content, name)
        self.assertIn(".env", snapshot[".gitignore"])
        self.assertIn("!.env.example", snapshot[".claudeignore"])
        self.assertTrue(os.access(str(self.root / "hooks" / "pre-commit"),
                                  os.X_OK))

    def test_init_preserves_existing_gitignore(self):
        self.write(".gitignore", "node_modules/\n.env\n")
        run_cli(["init", str(self.root)])
        content = (self.root / ".gitignore").read_text(encoding="utf-8")
        self.assertIn("node_modules/", content)
        self.assertEqual(content.count("\n.env\n"), 1)

    def test_install_hook_refuses_overwrite(self):
        (self.root / ".git" / "hooks").mkdir(parents=True)
        code, _, _ = run_cli(["install-hook", str(self.root)])
        self.assertEqual(code, 0)
        self.assertTrue((self.root / ".git" / "hooks" / "pre-commit").is_file())
        code, _, err = run_cli(["install-hook", str(self.root)])
        self.assertEqual(code, 2)
        self.assertIn("--force", err)
        code, _, _ = run_cli(["install-hook", str(self.root), "--force"])
        self.assertEqual(code, 0)

    def test_install_hook_requires_git(self):
        code, _, _ = run_cli(["install-hook", str(self.root)])
        self.assertEqual(code, 2)

    def test_doctor_flags_missing_files(self):
        code, out, _ = run_cli(["doctor", str(self.root)])
        self.assertEqual(code, 1)
        self.assertIn("WARN", out)

    def test_doctor_passes_after_init_in_git_repo(self):
        subprocess.run(["git", "init", "-q", str(self.root)], check=True)
        run_cli(["init", str(self.root)])
        run_cli(["install-hook", str(self.root)])
        code, out, _ = run_cli(["doctor", str(self.root)])
        self.assertEqual(code, 0, out)


class TestStagedScan(ScanTestCase):
    def test_staged_only_scans_staged_files(self):
        subprocess.run(["git", "init", "-q", str(self.root)], check=True)
        subprocess.run(["git", "-C", str(self.root), "config",
                        "user.email", "test@example.invalid"], check=True)
        subprocess.run(["git", "-C", str(self.root), "config",
                        "user.name", "Test"], check=True)
        self.write("staged.txt", "nothing to see\n")
        self.write("unstaged.txt", "k = " + FAKE_OPENAI + "\n")
        subprocess.run(["git", "-C", str(self.root), "add", "staged.txt"],
                       check=True)
        code, out, _ = run_cli(["scan", str(self.root), "--staged"])
        self.assertEqual(code, 0, out)
        subprocess.run(["git", "-C", str(self.root), "add", "unstaged.txt"],
                       check=True)
        code, out, _ = run_cli(["scan", str(self.root), "--staged"])
        self.assertEqual(code, 1)
        self.assertNotIn(FAKE_OPENAI, out)


if __name__ == "__main__":
    unittest.main()
