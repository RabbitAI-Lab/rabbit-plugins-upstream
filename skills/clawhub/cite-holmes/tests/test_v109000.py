#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""v10.9.0 收官综合锁（F119）——留出集 160→190（第六轮动态取样）+ benchmark v10
快照 + ADR-0014 + 全链连续性。"""
import json
import os
import sys
import unittest

HERE = os.path.dirname(os.path.abspath(__file__))
SK = os.path.join(HERE, "..")
sys.path.insert(0, os.path.join(SK, "scripts"))
import verify_refs as vr  # noqa: E402


class F119_Holdout(unittest.TestCase):
    def test_holdout_expanded_and_intact(self):
        with open(os.path.join(SK, "examples", "holdout_real.json"),
                  encoding="utf-8") as f:
            h = json.load(f)
        refs = h["refs"]
        exp = h["expected"]
        n = len(refs)
        self.assertGreaterEqual(n, 190)
        self.assertEqual(set(exp), {str(i) for i in range(1, n + 1)})
        dois = set()
        clean = 0
        for i, r in enumerate(refs, 1):
            lab = exp[str(i)]
            self.assertIn(lab, ("clean", "planted"))
            if lab == "clean":
                clean += 1
                self.assertTrue(any(str(r.get(k) or "").strip()
                                    for k in ("doi", "pmid", "arxiv", "url")),
                                f"clean 条 {i} 无可核验标识符")
            d = str(r.get("doi") or "").strip().lower()
            if d:
                self.assertNotIn(d, dois, f"条 {i} DOI 重复")
                dois.add(d)
        self.assertGreaterEqual(clean, n - 20)
        # 第六轮扩容段（161..n）全部 clean 且带 DOI 与题名
        for i in range(161, n + 1):
            self.assertEqual(exp[str(i)], "clean")
            self.assertTrue(refs[i - 1].get("doi") and refs[i - 1].get("title"))
        planted = {k for k, v in exp.items() if v == "planted"}
        self.assertEqual(set(h.get("planted_notes") or {}), planted)
        self.assertEqual(len(planted), 15)

    def test_legacy_160_frozen_and_117_snapshot(self):
        import hashlib
        with open(os.path.join(SK, "examples", "holdout_real.json"),
                  encoding="utf-8") as f:
            h = json.load(f)
        refs = h["refs"]
        # v9 收官快照（前 160 条 + 1..160 expected + planted_notes）只增不减
        base = [{k: r.get(k) for k in ("title", "doi", "pmid", "year")}
                for r in refs[:160]]
        be = {str(i): h["expected"][str(i)] for i in range(1, 161)}
        pn = sorted((h.get("planted_notes") or {}).items())
        snap160 = hashlib.sha256(json.dumps(
            {"refs": base, "expected": be, "planted_notes": pn},
            sort_keys=True, ensure_ascii=False).encode("utf-8")).hexdigest()
        self.assertEqual(
            snap160,
            "4c0f7e36e1a40a090556ad71ffeaa92bcb40a615d1554237a72f541376ef3dd3",
            "前 160 条/expected/planted_notes 被篡改（只增不减纪律破坏）")
        # 前 117 条 v8 快照继续冻结
        legacy = [{k: r.get(k) for k in ("title", "doi", "pmid", "year")}
                  for r in refs[:117]]
        le = {str(i): h["expected"][str(i)] for i in range(1, 118)}
        snap117 = hashlib.sha256(json.dumps(
            {"refs": legacy, "expected": le, "planted_notes": pn},
            sort_keys=True, ensure_ascii=False).encode("utf-8")).hexdigest()
        self.assertEqual(
            snap117,
            "2432f0c1702758dcd80757e238b9d570cae340e29d9b94851749150cfb6cf12c")


class F119_FinaleDocs(unittest.TestCase):
    def test_adr_0014_and_index_unchanged(self):
        p = os.path.join(SK, "docs", "adr", "0014-v10-line-summary.md")
        self.assertTrue(os.path.isfile(p))
        t = open(p, encoding="utf-8").read()
        for kw in ("F110", "F111", "F112", "F113", "F114", "F115", "F116",
                   "F117", "F118", "F119", "先绿后提", "v10 线"):
            self.assertIn(kw, t, f"ADR-0014 缺 {kw}")
        idx = open(os.path.join(SK, "docs", "adr", "README.md"),
                   encoding="utf-8").read()
        self.assertEqual(sum(1 for l in idx.splitlines()
                             if l.startswith("| [ADR-")), 7)

    def test_benchmark_v10_synced(self):
        with open(os.path.join(SK, "examples", "holdout_real.json"),
                  encoding="utf-8") as f:
            n = len(json.load(f)["refs"])
        b = open(os.path.join(SK, "docs", "benchmark.md"), encoding="utf-8").read()
        self.assertIn("v10 线基准快照", b)
        v10 = b.split("## v10 线基准快照", 1)[1]
        self.assertIn(str(n), v10)
        self.assertIn("partial 175 / invalid 10 / unreachable 3 / unverified 2", v10)
        self.assertIn("capture=100%", v10)
        self.assertIn("false_kill=0", v10)
        self.assertIn("GATE PASS", v10)
        self.assertIn("gate_v109_evidence", v10)
        self.assertNotIn("__TEST_N__", b)

    def test_manifest_and_budget(self):
        m = json.load(open(os.path.join(SK, "tests", "shipped_manifest.json"),
                           encoding="utf-8"))
        self.assertIn("test_v109000.py", m["files"])
        import hashlib
        from pathlib import Path
        files = ("verify_refs.py", "ch_text.py", "ch_netio.py", "ch_registry.py",
                 "ch_semantic.py", "ch_verify.py", "ch_graph.py", "ch_reports.py",
                 "ch_cli.py")
        for f in files:
            self.assertLess(os.path.getsize(os.path.join(SK, "scripts", f)),
                            122_894, f)
            a = hashlib.sha256(Path(SK, "scripts", f).read_bytes()).hexdigest()
            b = hashlib.sha256(Path(SK, "mcp", f).read_bytes()).hexdigest()
            self.assertEqual(a, b, f"{f} 双副本失同步")
        self.assertEqual(vr.VERSION, "11.0.0")


if __name__ == "__main__":
    unittest.main(verbosity=2)
