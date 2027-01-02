import io
import json
import sys
import tempfile
import unittest
from contextlib import redirect_stderr, redirect_stdout
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
import no_card_cloud as cli  # noqa: E402


def run(argv):
    out, err = io.StringIO(), io.StringIO()
    with redirect_stdout(out), redirect_stderr(err):
        code = cli.main(argv)
    return code, out.getvalue(), err.getvalue()


class TestData(unittest.TestCase):
    def test_providers_present_and_no_card(self):
        data = cli.load_data()
        ids = {p["id"] for p in data["providers"]}
        for expected in ["cloudflare-pages", "cloudflare-workers", "cloudflare-d1",
                         "cloudflare-kv", "railway-free", "neon", "turso",
                         "supabase", "github-pages", "github-codespaces"]:
            self.assertIn(expected, ids)
        for p in data["providers"]:
            self.assertEqual(p["card_required"], "no", p["id"])
            for field in ["category", "free_limits", "catch", "best_for", "signup_url", "docs_url"]:
                self.assertTrue(p[field], f"{p['id']}.{field}")
        self.assertEqual(data["verified_as_of"], "2026-12-30")

    def test_list(self):
        code, out, _ = run(["list"])
        self.assertEqual(code, 0)
        self.assertIn("Cloudflare D1", out)
        self.assertIn("Supabase", out)
        code, out, _ = run(["list", "--json"])
        self.assertEqual(code, 0)
        self.assertGreaterEqual(len(json.loads(out)), 10)


class TestRecommend(unittest.TestCase):
    def test_static_low_github_pages(self):
        stack, runner, _, _ = cli.recommend("static", "none", "low", "no")
        self.assertEqual(stack, "github-pages")
        self.assertEqual(runner, "cloudflare-d1")

    def test_static_medium_cloudflare(self):
        stack, _, reasons, _ = cli.recommend("static", "none", "medium", "no")
        self.assertEqual(stack, "cloudflare-d1")
        self.assertTrue(any("unlimited bandwidth" in r for r in reasons))

    def test_fullstack_sqlite_cloudflare_d1(self):
        stack, _, _, warnings = cli.recommend("fullstack", "sqlite", "low", "yes")
        self.assertEqual(stack, "cloudflare-d1")
        self.assertTrue(any("10ms" in w for w in warnings))

    def test_postgres_neon(self):
        stack, runner, _, warnings = cli.recommend("api", "postgres", "low", "yes")
        self.assertEqual(stack, "cloudflare-neon")
        self.assertEqual(runner, "railway-neon")
        self.assertTrue(any("cold start" in w for w in warnings))

    def test_auth_supabase_warns_pause(self):
        stack, _, _, warnings = cli.recommend("fullstack", "auth", "low", "no")
        self.assertEqual(stack, "pages-supabase")
        self.assertTrue(any("PAUSE" in w for w in warnings))

    def test_bot_railway_warns_sleep(self):
        stack, runner, _, warnings = cli.recommend("bot", "postgres", "low", "yes")
        self.assertEqual(stack, "railway-neon")
        self.assertEqual(runner, "cloudflare-d1")
        self.assertTrue(any("SLEEP" in w for w in warnings))

    def test_recommend_cli(self):
        code, out, _ = run(["recommend", "--app", "api", "--db", "postgres",
                            "--traffic", "medium", "--always-on", "yes"])
        self.assertEqual(code, 0)
        self.assertIn("cloudflare-neon", out)
        self.assertIn("init my-app --stack cloudflare-neon", out)


class TestInitAndCheck(unittest.TestCase):
    def test_init_each_stack_and_check_passes(self):
        for stack in cli.STACKS:
            with self.subTest(stack=stack), tempfile.TemporaryDirectory() as td:
                dest = str(Path(td) / "app")
                code, out, _ = run(["init", dest, "--stack", stack])
                self.assertEqual(code, 0, out)
                for rel in ["README.md", ".env.example", ".gitignore", "DEPLOY.md"]:
                    self.assertTrue((Path(dest) / rel).exists(), f"{stack}:{rel}")
                code, out, err = run(["check", dest])
                self.assertEqual(code, 0, err)
                self.assertIn("check OK", out)

    def test_stack_specific_files(self):
        expectations = {
            "cloudflare-d1": ["wrangler.toml", "src/index.js", "schema.sql"],
            "cloudflare-neon": ["wrangler.toml", "src/index.js"],
            "railway-neon": ["railway.json", "app.py"],
            "pages-supabase": ["wrangler.toml", "public/index.html"],
            "github-pages": ["index.html", ".github/workflows/deploy-pages.yml"],
        }
        for stack, rels in expectations.items():
            with self.subTest(stack=stack), tempfile.TemporaryDirectory() as td:
                dest = Path(td) / "app"
                self.assertEqual(run(["init", str(dest), "--stack", stack])[0], 0)
                for rel in rels:
                    self.assertTrue((dest / rel).exists(), f"{stack}:{rel}")
                deploy = (dest / "DEPLOY.md").read_text(encoding="utf-8")
                self.assertIn("no credit card", deploy.lower())

    def test_overwrite_refusal_and_force(self):
        with tempfile.TemporaryDirectory() as td:
            dest = Path(td) / "app"
            self.assertEqual(run(["init", str(dest), "--stack", "github-pages"])[0], 0)
            code, _, err = run(["init", str(dest), "--stack", "github-pages"])
            self.assertEqual(code, 2)
            self.assertIn("--force", err)
            code, _, _ = run(["init", str(dest), "--stack", "github-pages", "--force"])
            self.assertEqual(code, 0)

    def test_check_detects_secret_and_missing(self):
        with tempfile.TemporaryDirectory() as td:
            dest = Path(td) / "app"
            self.assertEqual(run(["init", str(dest), "--stack", "cloudflare-d1"])[0], 0)
            (dest / "leak.txt").write_text("key = sk-" + "a" * 32 + "\n", encoding="utf-8")
            code, _, err = run(["check", str(dest)])
            self.assertEqual(code, 1)
            self.assertIn("secret", err)
            (dest / "leak.txt").unlink()
            (dest / "DEPLOY.md").unlink()
            code, _, err = run(["check", str(dest)])
            self.assertEqual(code, 1)
            self.assertIn("missing required file", err)


if __name__ == "__main__":
    unittest.main()
