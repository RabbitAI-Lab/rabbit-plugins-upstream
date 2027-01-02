import json
import os
import re
import sys
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))
import free_llm_router as r  # noqa: E402


def fake_providers():
    return [
        {"id": "a", "name": "A", "base_url": "https://a.example/v1",
         "env_var": "A_KEY", "extra_env_vars": [], "default_model": "a-free",
         "priority": 1, "anonymous_allowed": False},
        {"id": "b", "name": "B", "base_url": "https://b.example/v1",
         "env_var": "B_KEY", "extra_env_vars": [], "default_model": "b-free",
         "priority": 2, "anonymous_allowed": False},
    ]


class TestRegistry(unittest.TestCase):
    def test_nine_providers_schema_no_secrets(self):
        providers = r.load_providers()
        self.assertEqual(len(providers), 9)
        ids = {p["id"] for p in providers}
        self.assertEqual(ids, {"gemini", "openrouter", "nvidia", "adaption",
                               "cloudflare", "cohere", "kilo", "zai", "groq"})
        raw = (ROOT / "providers.json").read_text()
        self.assertIsNone(re.search(r"sk-[A-Za-z0-9]{16,}", raw))
        for p in providers:
            for field in ("id", "name", "base_url", "env_var", "signup_url",
                          "default_model", "free_limits", "card_required",
                          "caveats", "priority"):
                self.assertIn(field, p, f"{p['id']} missing {field}")
            self.assertTrue(p["base_url"].startswith("https://"))
            self.assertIn(p["card_required"], ("no", "verify"))


class TestFailover(unittest.TestCase):
    def test_failover_on_429_then_success(self):
        calls = []

        def transport(url, payload, api_key, timeout):
            calls.append(url)
            if "a.example" in url:
                return 429, {"error": {"message": "rate limited"}}, {"Retry-After": "120"}
            return 200, {"choices": [{"message": {"content": "hello from b"}}]}, {}

        with tempfile.TemporaryDirectory() as td:
            state_path = Path(td) / "state.json"
            result = r.chat("hi", fake_providers(),
                            env={"A_KEY": "x" * 10, "B_KEY": "y" * 10},
                            state={"cooldown_until": {}}, state_path=state_path,
                            transport=transport, now_fn=lambda: 1000.0)
            self.assertEqual(result["provider"], "b")
            self.assertEqual(result["text"], "hello from b")
            self.assertEqual(len(calls), 2)
            state = json.loads(state_path.read_text())
            self.assertEqual(state["cooldown_until"]["a"], 1120.0)  # Retry-After honored

    def test_cooldown_skip(self):
        def transport(url, payload, api_key, timeout):
            self.assertIn("b.example", url)  # a must be skipped
            return 200, {"choices": [{"message": {"content": "b ok"}}]}, {}

        with tempfile.TemporaryDirectory() as td:
            result = r.chat("hi", fake_providers(),
                            env={"A_KEY": "x" * 10, "B_KEY": "y" * 10},
                            state={"cooldown_until": {"a": 2000.0}},
                            state_path=Path(td) / "s.json",
                            transport=transport, now_fn=lambda: 1000.0)
            self.assertEqual(result["provider"], "b")
            self.assertEqual(result["attempts"][0]["result"], "skipped")

    def test_network_error_failover(self):
        def transport(url, payload, api_key, timeout):
            if "a.example" in url:
                raise TimeoutError("timed out")
            return 200, {"choices": [{"message": {"content": "b ok"}}]}, {}

        with tempfile.TemporaryDirectory() as td:
            result = r.chat("hi", fake_providers(),
                            env={"A_KEY": "x" * 10, "B_KEY": "y" * 10},
                            state={"cooldown_until": {}},
                            state_path=Path(td) / "s.json", transport=transport)
            self.assertEqual(result["provider"], "b")


class TestPlanAndMasking(unittest.TestCase):
    def test_dry_run_plan_no_keys(self):
        result = r.chat("hi", r.load_providers(), env={}, dry_run=True,
                        state={"cooldown_until": {}})
        self.assertTrue(result["dry_run"])
        plan = {s["id"]: s for s in result["plan"]}
        self.assertFalse(plan["gemini"]["will_try"])
        self.assertEqual(plan["gemini"]["skip_reason"], "missing env key")
        self.assertTrue(plan["kilo"]["will_try"])  # anonymous allowed

    def test_env_detection_and_masking(self):
        providers = r.load_providers()
        gemini = next(p for p in providers if p["id"] == "gemini")
        self.assertFalse(r.is_configured(gemini, env={}))
        secret = "super" + "secret-value-1234567890"
        self.assertTrue(r.is_configured(gemini, env={"GEMINI_API_KEY": secret}))
        masked = r.mask(secret)
        self.assertNotIn(secret, masked)
        self.assertNotIn("supersecret", masked)
        self.assertEqual(r.mask(None), "(missing)")

    def test_cloudflare_account_substitution(self):
        providers = r.load_providers()
        cf = next(p for p in providers if p["id"] == "cloudflare")
        url = r.resolve_base_url(cf, env={"CLOUDFLARE_ACCOUNT_ID": "acct123"})
        self.assertIn("/accounts/acct123/ai/v1", url)
        self.assertFalse(r.is_configured(cf, env={"CLOUDFLARE_API_TOKEN": "t"}))
        self.assertTrue(r.is_configured(
            cf, env={"CLOUDFLARE_API_TOKEN": "t", "CLOUDFLARE_ACCOUNT_ID": "a"}))


if __name__ == "__main__":
    unittest.main()
