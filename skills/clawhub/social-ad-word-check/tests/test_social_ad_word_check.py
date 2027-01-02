#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""通过 subprocess 实际执行 CLI 的单元测试。"""

import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

SCRIPT = Path(__file__).resolve().parents[1] / "scripts" / "social_ad_word_check.py"


def run_cli(*args):
    return subprocess.run(
        [sys.executable, str(SCRIPT), *args],
        capture_output=True,
        text=True,
        encoding="utf-8",
    )


class SocialAdWordCheckTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.dir = Path(self.tmp.name)
        self.addCleanup(self.tmp.cleanup)

    def write(self, name, content, encoding="utf-8"):
        path = self.dir / name
        path.write_bytes(content.encode(encoding))
        return path

    def test_finds_builtin_terms_with_line_and_column(self):
        path = self.write(
            "ad.txt",
            "本店最便宜，效果100%。\n第二行没有问题的普通文案。\n",
        )
        proc = run_cli(str(path))
        self.assertEqual(proc.returncode, 0, proc.stderr)
        self.assertIn("最便宜", proc.stdout)
        self.assertIn("100%", proc.stdout)
        self.assertIn("第1行 第3列", proc.stdout)
        self.assertIn("自查完成", proc.stdout)
        self.assertIn("共发现 2 处", proc.stdout)
        self.assertIn("仅供自查", proc.stdout)

    def test_clean_copy_exits_zero_with_zero_count(self):
        path = self.write("clean.txt", "这款面霜质地清爽，适合日常使用。\n")
        proc = run_cli(str(path))
        self.assertEqual(proc.returncode, 0, proc.stderr)
        self.assertIn("自查完成", proc.stdout)
        self.assertIn("共发现 0 处", proc.stdout)

    def test_missing_input_exits_two(self):
        proc = run_cli(str(self.dir / "nope.txt"))
        self.assertEqual(proc.returncode, 2)
        self.assertIn("错误", proc.stderr)
        self.assertEqual(proc.stdout, "")

    def test_custom_words_file(self):
        ad = self.write("ad2.txt", "本产品独家专利，终身免费。\n")
        words = self.write("words.txt", "独家专利\n# 注释行会被忽略\n终身免费\n")
        proc = run_cli(str(ad), "--words", str(words))
        self.assertEqual(proc.returncode, 0, proc.stderr)
        self.assertIn("独家专利", proc.stdout)
        self.assertIn("终身免费", proc.stdout)
        self.assertIn("共发现 2 处", proc.stdout)

    def test_utf8_bom_and_input_not_modified(self):
        content = "全网第一，绝对安全。\n"
        path = self.write("bom.txt", content, encoding="utf-8-sig")
        before = path.read_bytes()
        proc = run_cli(str(path))
        self.assertEqual(proc.returncode, 0, proc.stderr)
        self.assertIn("全网第一", proc.stdout)
        self.assertIn("绝对安全", proc.stdout)
        self.assertIn("第1行 第1列", proc.stdout)
        self.assertEqual(path.read_bytes(), before)


if __name__ == "__main__":
    unittest.main()
