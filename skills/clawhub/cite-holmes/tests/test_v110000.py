#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""v11.0.0 误表征分类学锁（F120 --misrep-audit）。"""
import contextlib
import io
import json
import os
import sys
import tempfile
import unittest

HERE = os.path.dirname(os.path.abspath(__file__))
SK = os.path.join(HERE, "..")
sys.path.insert(0, os.path.join(SK, "scripts"))
import verify_refs as vr  # noqa: E402


def _r(i, **kw):
    d = {"index": i, "title": "A Reasonable Paper Title", "doi": "10.1000/abc",
         "verdict": "verified", "note": "", "checks": {}, "semantic_audit": None}
    d.update(kw)
    return d


def _quiet(args):
    buf, err = io.StringIO(), io.StringIO()
    with contextlib.redirect_stdout(buf), contextlib.redirect_stderr(err):
        rc = vr.main_with_args(args)
    return rc, buf.getvalue(), err.getvalue()


class F120_Classify(unittest.TestCase):
    def test_correct_and_taxonomy(self):
        a = vr.misrep_audit([_r(1)])
        self.assertEqual(a["n_entries"], 1)
        self.assertEqual(a["n_correct"], 1)
        self.assertEqual(a["entries"][0]["primary"], "correct")
        self.assertEqual(a["entries"][0]["categories"], ["correct"])
        self.assertEqual(len(a["taxonomy"]), 10)
        self.assertEqual(vr.misrep_audit(None)["n_entries"], 0)
        self.assertEqual(vr.misrep_audit([None, "x"])["n_entries"], 0)

    def test_mechanical_categories(self):
        cases = [
            ({"verdict": "invalid", "note": "DOI 不存在"}, "unresolvable_source"),
            ({"note": "DOI↔PMID 交叉不一致；拼接伪造特征"}, "identifier_mismatch"),
            ({"note": "题名不符（声称 A vs 登记 B）"}, "title_misrepresented"),
            ({"note": "作者不符（实质名单级）"}, "author_misrepresented"),
            ({"note": "期刊不符；载体不符"}, "venue_misrepresented"),
            ({"note": "年份不符（声称 2020 vs DOI 登记 2022）"}, "year_misrepresented"),
            ({"checks": {"retraction": {"retracted": True}}},
             "retracted_or_corrected"),
            ({"note": "撤稿论文"}, "retracted_or_corrected"),
            ({"note": "可恢复候选：题名检索命中"}, "recoverable_gap"),
        ]
        for kw, want in cases:
            e = vr.misrep_audit([_r(1, **kw)])["entries"][0]
            self.assertIn(want, e["categories"], (kw, e))
            self.assertEqual(e["primary"], want, kw)

    def test_semantic_category_flag(self):
        e1 = vr.misrep_audit([_r(1, semantic_audit={"status": "contradicted"})])["entries"][0]
        self.assertIn("semantic_unsupported", e1["categories"])
        self.assertTrue(e1["needs_semantic_review"])
        self.assertEqual(e1["level"], "semantic")
        e2 = vr.misrep_audit([_r(1, note="来源内容与该论断相矛盾")])["entries"][0]
        self.assertIn("semantic_unsupported", e2["categories"])
        a = vr.misrep_audit([_r(1, semantic_audit={"status": "not_in_source"}), _r(2)])
        self.assertEqual(a["n_semantic_review"], 1)
        self.assertEqual(a["n_flagged"], 1)

    def test_evidence_collection_and_refs_alignment(self):
        e = vr.misrep_audit([_r(1, note="题名不符",
                                checks={"doi_metadata": {"note": "登记题名不同"}})])["entries"][0]
        self.assertGreaterEqual(len(e["evidence"]), 2)
        self.assertIn("doi_metadata", " ".join(e["evidence"]))
        res = [{"index": 1, "verdict": "partial"}]
        refs = [{"title": "(无标题)", "doi": "10.1000/x"}]
        e2 = vr.misrep_audit(res, refs=refs)["entries"][0]
        self.assertEqual(e2["title"], "")
        self.assertEqual(e2["doi"], "10.1000/x")

    def test_render_and_malformed(self):
        a = vr.misrep_audit([_r(1, title="<script>|bad", note="年份不符")])
        md = vr.render_misrep_md(a)
        self.assertIn("# 引用误表征分类报告（F120）", md)
        self.assertIn("&lt;script&gt;\\|bad", md)
        self.assertNotIn("<script>", md)
        self.assertIn("year_misrepresented", md)
        self.assertIn("（无数据）", vr.render_misrep_md(None))
        self.assertIsInstance(vr.render_misrep_md({
            "entries": [None, {"evidence": "no", "categories": "no"}]}), str)


class F120_CLI(unittest.TestCase):
    def test_cli_sidecar_json_and_default_off(self):
        with tempfile.TemporaryDirectory() as d:
            rp = os.path.join(d, "refs.json")
            json.dump([{"title": "A Reasonable Paper Title", "doi": "10.1000/abc"}],
                      open(rp, "w", encoding="utf-8"))
            out, jp = os.path.join(d, "r.md"), os.path.join(d, "r.json")
            rc, so, se = _quiet(["--refs", rp, "--offline", "--misrep-audit",
                                 "--out", out, "--json-out", jp])
            self.assertEqual(rc, 0, se)
            self.assertIn("[misrep] 分类 1 条", so)
            sp = os.path.join(d, "r.MISREP.md")
            self.assertTrue(os.path.isfile(sp))
            j = json.load(open(jp, encoding="utf-8"))
            self.assertEqual(j["misrep_audit"]["n_entries"], 1)
            self.assertEqual(j["misrep_audit"]["taxonomy"][0], "identifier_mismatch")
            with contextlib.redirect_stdout(io.StringIO()), \
                    contextlib.redirect_stderr(io.StringIO()):
                vr.main_with_args(["--refs", rp, "--offline",
                                   "--out", os.path.join(d, "n.md"),
                                   "--json-out", os.path.join(d, "n.json")])
            self.assertFalse(os.path.exists(os.path.join(d, "n.MISREP.md")))
            self.assertNotIn("misrep_audit",
                             json.load(open(os.path.join(d, "n.json"), encoding="utf-8")))

    def test_bundle_corpus_and_archive_guard(self):
        import zipfile
        with tempfile.TemporaryDirectory() as d:
            rp = os.path.join(d, "refs.json")
            json.dump([{"title": "A Reasonable Paper Title", "doi": "10.1000/abc"}],
                      open(rp, "w", encoding="utf-8"))
            out = os.path.join(d, "r.md")
            with contextlib.redirect_stdout(io.StringIO()), \
                    contextlib.redirect_stderr(io.StringIO()):
                rc = vr.main_with_args(["--refs", rp, "--offline", "--misrep-audit",
                                        "--bundle", "--out", out])
            self.assertEqual(rc, 0)
            with zipfile.ZipFile(os.path.join(d, "r.bundle.zip")) as zf:
                self.assertIn("r.MISREP.md", zf.namelist())
            err = io.StringIO()
            with contextlib.redirect_stdout(io.StringIO()), \
                    contextlib.redirect_stderr(err):
                rc = vr.main_with_args(["--refs", rp, "--offline", "--misrep-audit",
                                        "--archive-db", os.path.join(d, "r.MISREP.md"),
                                        "--out", out])
            self.assertEqual(rc, 2)
            self.assertIn("misrep", err.getvalue())
            cdir = os.path.join(d, "corpus")
            os.makedirs(cdir)
            open(os.path.join(cdir, "a.json"), "w", encoding="utf-8").write(
                json.dumps([{"title": "A Reasonable Paper Title", "doi": "10.1000/abc"}]))
            err = io.StringIO()
            with contextlib.redirect_stdout(io.StringIO()), \
                    contextlib.redirect_stderr(err):
                rc = vr.main_with_args(["--corpus", cdir, "--offline",
                                        "--misrep-audit", "--out", os.path.join(d, "c.md")])
            self.assertEqual(rc, 0)
            self.assertIn("--misrep-audit 在语料库模式不转发", err.getvalue())

    def test_skill_budget_and_version(self):
        en = open(os.path.join(SK, "SKILL.md"), encoding="utf-8").read()
        zh = open(os.path.join(SK, "SKILL_ZH.md"), encoding="utf-8").read()
        self.assertIn("--misrep-audit", en)
        self.assertIn("--misrep-audit", zh)
        self.assertEqual(len(en.splitlines()), 242)
        self.assertEqual(len(zh.splitlines()), 222)
        seg = zh[zh.index("#### 机械层"):zh.index("#### 语义层")]
        rows = [l for l in seg.splitlines()
                if l.startswith("| ") and "---" not in l and "能力" not in l]
        self.assertGreaterEqual(len(rows), 21)
        import hashlib
        from pathlib import Path
        for f in ("ch_cli.py", "ch_graph.py"):
            self.assertLess(os.path.getsize(os.path.join(SK, "scripts", f)), 122_894, f)
            a = hashlib.sha256(Path(SK, "scripts", f).read_bytes()).hexdigest()
            b = hashlib.sha256(Path(SK, "mcp", f).read_bytes()).hexdigest()
            self.assertEqual(a, b, f)
        self.assertEqual(vr.VERSION, "11.0.0")


class F120_AuditFixes(unittest.TestCase):
    def test_real_note_templates(self):
        cases = [
            ({"verdict": "invalid",
              "note": "DOI 元数据标题相似度仅 0.30 → DOI 指向的不是这篇论文"},
             "title_misrepresented"),
            ({"verdict": "partial",
              "note": "；期刊名不符（声称 J1 / DOI 登记 J2）"},
             "venue_misrepresented"),
            ({"verdict": "invalid", "note": "DOI 在 DOI.org 不存在"},
             "unresolvable_source"),
            ({"verdict": "unreachable", "note": "HTTP 404"},
             "recoverable_gap"),
            ({"verdict": "verified", "needs_human_check": True,
              "note": "建议人工复核"}, "recoverable_gap"),
        ]
        for kw, want in cases:
            e = vr.misrep_audit([_r(1, **kw)])["entries"][0]
            self.assertEqual(e["primary"], want, (kw, e))
        # invalid + 标题冲突不得双标 unresolvable_source
        e = vr.misrep_audit([_r(1, verdict="invalid",
                                note="DOI 元数据标题相似度仅 0.30 → DOI 指向的不是这篇论文")
                             ])["entries"][0]
        self.assertNotIn("unresolvable_source", e["categories"])

    def test_semantic_support_field(self):
        e = vr.misrep_audit([_r(1, semantic_audit={
            "claim": "c", "support": "not_in_source", "quote": "q"})])["entries"][0]
        self.assertIn("semantic_unsupported", e["categories"])
        self.assertTrue(e["needs_semantic_review"])
        self.assertTrue(any("semantic_support:not_in_source" in x for x in e["evidence"]))

    def test_backslash_pipe_escape_and_top_evidence(self):
        e = vr.misrep_audit([_r(1, title="a\\|b", error_codes=["timeout"],
                                locator_audit={"mismatch": 1})])["entries"][0]
        md = vr.render_misrep_md({"n_entries": 1, "n_correct": 0, "n_flagged": 1,
                                  "n_semantic_review": 0, "category_counts": {},
                                  "entries": [e]})
        self.assertIn("a\\\\\\|b", md)
        self.assertIn("locator_audit", " ".join(e["evidence"]))
        self.assertIn("error_codes", " ".join(e["evidence"]))


if __name__ == "__main__":
    unittest.main(verbosity=2)
