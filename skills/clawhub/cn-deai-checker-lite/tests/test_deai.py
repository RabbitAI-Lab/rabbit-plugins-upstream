#!/usr/bin/env python3
"""Unit tests for deai_check.py (stdlib unittest only)."""

import json
import subprocess
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))

import deai_check  # noqa: E402

AI_TEXT = (
    "在当今社会，随着科技的发展，人工智能已经发挥着重要作用。"
    "值得注意的是，人工智能不仅改变了工作，而且改变了生活，还改变了学习。"
    "众所周知，首先它提高效率，其次它降低成本，最后它创造价值。"
    "综上所述，总而言之，这具有重要意义。"
)

HUMAN_TEXT = (
    "楼下卖煎饼的阿姨今天没来。\n\n"
    "我站了五分钟，风有点大，手机只剩 8% 的电。算了，去便利店买个饭团，"
    "顺便给猫带一罐它最爱的那个口味——上次买错了，它一口没吃，"
    "蹲在碗边看了我整整一分钟。\n\n"
    "回来的路上碰见房东，他说下个月暖气要检修，让我把阳台的纸箱挪开。"
    "我嘴上答应，心里想的是那箱书到底还要不要。"
)


class TestAnalyze(unittest.TestCase):
    def test_ai_text_scores_low(self):
        report = deai_check.analyze(AI_TEXT)
        self.assertLess(report["score"], 55)
        self.assertGreater(report["cliches"]["total"], 3)

    def test_human_text_scores_high(self):
        report = deai_check.analyze(HUMAN_TEXT)
        self.assertGreaterEqual(report["score"], 70)

    def test_ai_scores_below_human(self):
        self.assertLess(
            deai_check.analyze(AI_TEXT)["score"],
            deai_check.analyze(HUMAN_TEXT)["score"],
        )

    def test_score_within_range(self):
        for text in (AI_TEXT, HUMAN_TEXT, "你好。", "好" * 500):
            score = deai_check.analyze(text)["score"]
            self.assertGreaterEqual(score, 0)
            self.assertLessEqual(score, 100)

    def test_empty_input(self):
        for text in ("", "   ", "\n\n\n"):
            report = deai_check.analyze(text)
            self.assertEqual(report["score"], 0)
            self.assertEqual(report["grade"], "无内容")
            self.assertTrue(report["suggestions"])

    def test_sentence_stats(self):
        report = deai_check.analyze("短句。这是一个明显更长的句子，用来拉开句长差距啊。")
        stats = report["sentence_length"]
        self.assertGreater(stats["variance"], 0)
        self.assertGreater(stats["max"], stats["min"])

    def test_repeated_openings_detected(self):
        text = "我们应该努力学习。\n\n我们应该坚持锻炼。\n\n我们应该早点睡觉。"
        report = deai_check.analyze(text)
        self.assertTrue(report["repeated_openings"])

    def test_parallelism_detected(self):
        report = deai_check.analyze(AI_TEXT)
        types = [item["type"] for item in report["parallelism"]]
        self.assertTrue(any("三段式" in t or "不仅" in t for t in types))

    def test_suggestions_present(self):
        report = deai_check.analyze(AI_TEXT)
        self.assertTrue(report["suggestions"])
        self.assertTrue(any("套话" in s for s in report["suggestions"]))


class TestRendering(unittest.TestCase):
    def test_html_escapes_user_text(self):
        payload = '<script>alert("x")</script>值得注意的是，综上所述。'
        report = deai_check.analyze(payload)
        page = deai_check.render_html(report, payload, title='<b>标题</b>')
        self.assertNotIn("<script>alert", page)
        self.assertIn("&lt;script&gt;", page)
        self.assertNotIn("<b>标题</b>", page)

    def test_html_is_self_contained(self):
        page = deai_check.render_html(deai_check.analyze(AI_TEXT), AI_TEXT)
        self.assertNotIn("http://", page)
        self.assertNotIn("https://", page)
        self.assertNotIn("<script", page)
        self.assertNotIn("<link", page)

    def test_text_report_has_score(self):
        text = deai_check.render_text(deai_check.analyze(AI_TEXT))
        self.assertIn("/ 100", text)
        self.assertIn("改写建议", text)


class TestCli(unittest.TestCase):
    def _run(self, *args, stdin=""):
        return subprocess.run(
            [sys.executable, str(ROOT / "scripts" / "deai_check.py"), *args],
            input=stdin, capture_output=True, text=True, timeout=30,
        )

    def test_json_output_via_stdin(self):
        proc = self._run("--json", stdin=AI_TEXT)
        self.assertEqual(proc.returncode, 0, proc.stderr)
        data = json.loads(proc.stdout)
        self.assertIn("score", data)
        self.assertIn("cliches", data)
        self.assertIn("suggestions", data)

    def test_file_input_and_missing_file(self):
        sample = ROOT / "examples" / "sample-ai-text.txt"
        proc = self._run(str(sample))
        self.assertEqual(proc.returncode, 0, proc.stderr)
        self.assertIn("中文去AI味体检", proc.stdout)
        missing = self._run(str(ROOT / "no-such-file.txt"))
        self.assertEqual(missing.returncode, 2)


if __name__ == "__main__":
    unittest.main()
