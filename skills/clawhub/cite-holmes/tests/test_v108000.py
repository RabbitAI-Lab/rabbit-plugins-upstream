#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""v10.8.0 防篡改审计日志链锁（F118 --audit-log / --audit-log-check）。"""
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


def _quiet(args):
    buf, err = io.StringIO(), io.StringIO()
    with contextlib.redirect_stdout(buf), contextlib.redirect_stderr(err):
        rc = vr.main_with_args(args)
    return rc, buf.getvalue(), err.getvalue()


class F118_Chain(unittest.TestCase):
    def test_append_and_check_chain(self):
        with tempfile.TemporaryDirectory() as d:
            p = os.path.join(d, "sub", "audit.jsonl")
            a = vr.audit_log_append(p, {"run": 1, "n": 2, "text": "中文"})
            b = vr.audit_log_append(p, {"run": 2, "n": 3})
            self.assertEqual((a["seq"], b["seq"]), (1, 2))
            self.assertNotEqual(a["sha256"], b["sha256"])
            chk = vr.audit_log_check(p)
            self.assertTrue(chk["ok"])
            self.assertEqual(chk["n_entries"], 2)
            self.assertEqual(chk["head_seq"], 2)
            self.assertEqual(chk["head_sha"], b["sha256"])
            lines = [json.loads(x) for x in open(p, encoding="utf-8")]
            self.assertEqual(lines[0]["prev"], "0" * 64)
            self.assertEqual(lines[1]["prev"], lines[0]["sha256"])
            self.assertEqual(set(lines[0]), {"seq", "prev", "entry", "sha256"})
            # 中文往返不丢
            self.assertEqual(lines[0]["entry"]["text"], "中文")

    def test_empty_and_missing(self):
        with tempfile.TemporaryDirectory() as d:
            p = os.path.join(d, "empty.jsonl")
            open(p, "w").close()
            chk = vr.audit_log_check(p)
            self.assertTrue(chk["ok"])
            self.assertEqual(chk["n_entries"], 0)
            miss = vr.audit_log_check(os.path.join(d, "none.jsonl"))
            self.assertFalse(miss["ok"])
            self.assertIn("不存在", miss["error"] or "")
            self.assertFalse(vr.audit_log_check("")["ok"])

    def test_tamper_detection_modes(self):
        with tempfile.TemporaryDirectory() as d:
            p = os.path.join(d, "audit.jsonl")
            for i in range(1, 4):
                vr.audit_log_append(p, {"i": i, "v": "x" * i})
            orig = open(p, encoding="utf-8").read().splitlines()
            # 1) 改 entry → sha256 不匹配
            q = os.path.join(d, "t1.jsonl")
            rec = json.loads(orig[1])
            rec["entry"]["i"] = 99
            open(q, "w", encoding="utf-8").write(
                orig[0] + "\n" + json.dumps(rec, ensure_ascii=False) + "\n" + orig[2] + "\n")
            c = vr.audit_log_check(q)
            self.assertFalse(c["ok"])
            self.assertEqual(c["first_bad"], 2)
            self.assertIn("sha256", c["error"] or "")
            # 2) 删除中间行 → prev 断链
            q = os.path.join(d, "t2.jsonl")
            open(q, "w", encoding="utf-8").write(orig[0] + "\n" + orig[2] + "\n")
            c = vr.audit_log_check(q)
            self.assertFalse(c["ok"])
            self.assertEqual(c["first_bad"], 2)
            self.assertIn("seq", c["error"] or "")
            # 3) 重排 → seq 不连续
            q = os.path.join(d, "t3.jsonl")
            open(q, "w", encoding="utf-8").write(orig[2] + "\n" + orig[0] + "\n" + orig[1] + "\n")
            c = vr.audit_log_check(q)
            self.assertFalse(c["ok"])
            self.assertEqual(c["first_bad"], 1)
            self.assertIn("seq", c["error"] or "")
            # 4) 非 JSON / 缺字段 / 坏 sha 格式
            q = os.path.join(d, "t4.jsonl")
            open(q, "w", encoding="utf-8").write("not json\n")
            self.assertIn("JSON", vr.audit_log_check(q)["error"] or "")
            q = os.path.join(d, "t5.jsonl")
            open(q, "w", encoding="utf-8").write(json.dumps({"seq": 1, "prev": "0" * 64,
                                                             "entry": {}}) + "\n")
            self.assertIn("字段集", vr.audit_log_check(q)["error"] or "")
            rec = json.loads(orig[0])
            rec["sha256"] = "zz"
            q = os.path.join(d, "t6.jsonl")
            open(q, "w", encoding="utf-8").write(json.dumps(rec, ensure_ascii=False) + "\n")
            c = vr.audit_log_check(q)
            self.assertFalse(c["ok"])

    def test_append_refuses_broken_chain_and_bad_entry(self):
        with tempfile.TemporaryDirectory() as d:
            p = os.path.join(d, "audit.jsonl")
            vr.audit_log_append(p, {"a": 1})
            raw = open(p, encoding="utf-8").read()
            bad = raw.replace('"a":1', '"a":2')
            open(p, "w", encoding="utf-8").write(bad)
            with self.assertRaises(ValueError):
                vr.audit_log_append(p, {"b": 2})
            self.assertEqual(open(p, encoding="utf-8").read(), bad)  # 未追加
            with self.assertRaises(ValueError):
                vr.audit_log_append("", {"a": 1})
            with self.assertRaises(ValueError):
                vr.audit_log_append(p, ["not", "dict"])
            q = os.path.join(d, "q.jsonl")
            with self.assertRaises(ValueError):
                vr.audit_log_append(q, {"bad": object()})
            self.assertFalse(os.path.exists(q))

    def test_render_and_malformed(self):
        with tempfile.TemporaryDirectory() as d:
            p = os.path.join(d, "audit.jsonl")
            vr.audit_log_append(p, {"x": 1})
            md = vr.render_audit_log_md(vr.audit_log_check(p))
            self.assertIn("# 审计日志链校验报告（F118）", md)
            self.assertIn("PASS", md)
            md2 = vr.render_audit_log_md({"ok": False, "first_bad": 2,
                                          "error": "<script>|x", "n_entries": 1,
                                          "head_seq": 1, "head_sha": "a" * 64,
                                          "log": "<b>|f"})
            self.assertIn("FAIL", md2)
            self.assertNotIn("<script>", md2)
            self.assertIn("&lt;script&gt;", md2)
            self.assertIn("\\|", md2)
            self.assertIsInstance(vr.render_audit_log_md(None), str)


class F118_CLI(unittest.TestCase):
    def test_cli_append_and_check(self):
        with tempfile.TemporaryDirectory() as d:
            rp = os.path.join(d, "refs.json")
            json.dump([{"title": "Paper One Long Title", "doi": "10.1000/a"},
                       {"title": "Paper Two Long Title", "doi": "10.1000/b"}],
                      open(rp, "w", encoding="utf-8"))
            log = os.path.join(d, "audit.jsonl")
            out, jp = os.path.join(d, "r.md"), os.path.join(d, "r.json")
            rc, so, se = _quiet(["--refs", rp, "--offline", "--audit-log", log,
                                 "--out", out, "--json-out", jp])
            self.assertEqual(rc, 0, se)
            self.assertIn("[audit-log] 已追加 #1", so)
            rc2, so2, _ = _quiet(["--refs", rp, "--offline", "--audit-log", log,
                                  "--out", out])
            self.assertEqual(rc2, 0)
            self.assertIn("已追加 #2", so2)
            chk = vr.audit_log_check(log)
            self.assertTrue(chk["ok"])
            self.assertEqual(chk["n_entries"], 2)
            lines = [json.loads(x) for x in open(log, encoding="utf-8")]
            e = lines[1]["entry"]
            self.assertEqual(e["n_results"], 2)
            self.assertEqual(e["version"], vr.VERSION)
            self.assertIn("verdict_counts", e)
            self.assertTrue(e["results_digest"])
            # check CLI：报告+JSON
            sop, sjp = os.path.join(d, "chk.md"), os.path.join(d, "chk.json")
            rc3, so3, se3 = _quiet(["--audit-log-check", log, "--out", sop,
                                    "--json-out", sjp])
            self.assertEqual(rc3, 0, se3)
            self.assertIn("校验 PASS", so3)
            self.assertIn("F118", open(sop, encoding="utf-8").read())
            j = json.load(open(sjp, encoding="utf-8"))
            self.assertEqual(j["version"], vr.VERSION)
            self.assertTrue(j["audit_log_check"]["ok"])
            # 坏链 → rc2
            bad = os.path.join(d, "bad.jsonl")
            open(bad, "w", encoding="utf-8").write(
                open(log, encoding="utf-8").read().replace('"n_results":2', '"n_results":9', 1))
            rc4, so4, se4 = _quiet(["--audit-log-check", bad, "--out", sop])
            self.assertEqual(rc4, 2)
            self.assertIn("FAIL", se4)
            # 追加到坏链拒绝且不改文件
            before = open(bad, encoding="utf-8").read()
            rc5, _, se5 = _quiet(["--refs", rp, "--offline", "--audit-log", bad,
                                  "--out", out])
            self.assertEqual(rc5, 2)
            self.assertIn("拒绝追加", se5)
            self.assertEqual(open(bad, encoding="utf-8").read(), before)

    def test_cli_guards_conflicts_notices(self):
        with tempfile.TemporaryDirectory() as d:
            rp = os.path.join(d, "refs.json")
            json.dump([{"title": "Paper One Long Title", "doi": "10.1000/a"}],
                      open(rp, "w", encoding="utf-8"))
            out, jp = os.path.join(d, "r.md"), os.path.join(d, "r.json")
            log = os.path.join(d, "audit.jsonl")
            for extra, label in (
                (["--audit-log", rp, "--out", out], "refs"),
                (["--audit-log", out, "--out", out], "out"),
                (["--audit-log", jp, "--out", out], "json-out"),
                (["--audit-log", os.path.join(d, "r.bundle.zip"), "--bundle",
                  "--out", out], "bundle"),
                (["--audit-log", os.path.join(d, "r.BIB_AUDIT.md"),
                  "--bibliography-audit", "--out", out], "bibliography-audit"),
            ):
                rc, _, se = _quiet(["--refs", rp, "--offline", "--out", out] + extra)
                self.assertEqual(rc, 2, (label, se))
                self.assertIn(label, se)
            os.makedirs(os.path.join(d, "subdir"))
            rc, _, se = _quiet(["--refs", rp, "--offline", "--audit-log",
                                os.path.join(d, "subdir"), "--out", out])
            self.assertEqual(rc, 2)
            self.assertIn("目录", se)
            rc, _, se = _quiet(["--refs", rp, "--offline", "--audit-log", log,
                                "--audit-log-check", log, "--out", out])
            self.assertEqual(rc, 2)
            self.assertIn("互斥", se)
            # check 输出撞日志/彼此
            for args in (
                ["--audit-log-check", log, "--out", log],
                ["--audit-log-check", log, "--out", out, "--json-out", log],
                ["--audit-log-check", log, "--out", out, "--json-out", out],
                ["--audit-log-check", os.path.join(d, "none.jsonl"), "--out", out],
            ):
                rc, _, _ = _quiet(args)
                self.assertEqual(rc, 2, args)
            # corpus / stream 不转发提示
            cdir = os.path.join(d, "corpus")
            os.makedirs(cdir)
            open(os.path.join(cdir, "a.json"), "w", encoding="utf-8").write(
                json.dumps([{"title": "Paper One Long Title", "doi": "10.1000/a"}]))
            err = io.StringIO()
            with contextlib.redirect_stdout(io.StringIO()), \
                    contextlib.redirect_stderr(err):
                rc = vr.main_with_args(["--corpus", cdir, "--offline",
                                        "--audit-log", log,
                                        "--out", os.path.join(d, "c.md")])
            self.assertEqual(rc, 0)
            self.assertIn("--audit-log 在语料库模式不转发", err.getvalue())
            # 早退模式提示
            dbx = os.path.join(d, "never.jsonl")
            rc, _, se = _quiet(["--doctor", "--offline", "--audit-log", dbx])
            self.assertIn("[audit-log] --doctor 模式不追加/不校验审计日志", se)
            self.assertFalse(os.path.exists(dbx))

    def test_skill_and_budget(self):
        en = open(os.path.join(SK, "SKILL.md"), encoding="utf-8").read()
        zh = open(os.path.join(SK, "SKILL_ZH.md"), encoding="utf-8").read()
        self.assertIn("--audit-log", en)
        self.assertIn("--audit-log-check", en)
        self.assertIn("--audit-log", zh)
        self.assertIn("--audit-log-check", zh)
        try:
            sys.path.insert(0, HERE)
            import skill_budget
        except ImportError:
            skill_budget = None
        if skill_budget is not None:
            self.assertLessEqual(len(en.splitlines()), skill_budget.BUD["en"])
            self.assertLessEqual(len(zh.splitlines()), skill_budget.BUD["zh"])
        import hashlib
        from pathlib import Path
        for f in ("ch_graph.py", "ch_cli.py"):
            self.assertLess(os.path.getsize(os.path.join(SK, "scripts", f)),
                            122_894, f)
            a = hashlib.sha256(Path(SK, "scripts", f).read_bytes()).hexdigest()
            b = hashlib.sha256(Path(SK, "mcp", f).read_bytes()).hexdigest()
            self.assertEqual(a, b, f"{f} 双副本失同步")

    def test_version_pin(self):
        self.assertEqual(vr.VERSION, "11.0.0")


class F118_AuditFixes(unittest.TestCase):
    def test_line_separators_escaped_and_roundtrip(self):
        with tempfile.TemporaryDirectory() as d:
            p = os.path.join(d, "a.jsonl")
            text = "line\u2028sep\u2029para\u0085next 中文"
            vr.audit_log_append(p, {"txt": text})
            raw = open(p, "rb").read()
            self.assertNotIn("\u2028".encode("utf-8"), raw)
            self.assertNotIn("\u2029".encode("utf-8"), raw)
            self.assertNotIn("\u0085".encode("utf-8"), raw)
            chk = vr.audit_log_check(p)
            self.assertTrue(chk["ok"], chk)
            rec = json.loads(raw.decode("utf-8").splitlines()[0])
            self.assertEqual(rec["entry"]["txt"], text)

    def test_illegal_utf8_rejected(self):
        with tempfile.TemporaryDirectory() as d:
            p = os.path.join(d, "a.jsonl")
            bad = b'{"x":"\xff"}\n'
            open(p, "wb").write(bad)
            c = vr.audit_log_check(p)
            self.assertFalse(c["ok"])
            self.assertIn("UTF-8", c["error"] or "")
            with self.assertRaises(ValueError):
                vr.audit_log_append(p, {"a": 1})
            self.assertEqual(open(p, "rb").read(), bad)

    def test_nan_inf_dupkeys_deep_rejected(self):
        with tempfile.TemporaryDirectory() as d:
            p = os.path.join(d, "never.jsonl")
            for bad in ({"x": float("nan")}, {"x": float("inf")},
                        {"x": float("-inf")}):
                with self.assertRaises(ValueError):
                    vr.audit_log_append(p, bad)
            self.assertFalse(os.path.exists(p))
            deep = {}
            cur = deep
            for _ in range(2000):
                cur["x"] = {}
                cur = cur["x"]
            with self.assertRaises(ValueError):
                vr.audit_log_append(p, deep)
            self.assertFalse(os.path.exists(p))
            q = os.path.join(d, "nan.jsonl")
            open(q, "w", encoding="utf-8").write(
                '{"seq":1,"prev":"' + "0" * 64 + '","entry":{"x":NaN},"sha256":"'
                + "a" * 64 + '"}\n')
            self.assertFalse(vr.audit_log_check(q)["ok"])
            q2 = os.path.join(d, "dup.jsonl")
            open(q2, "w", encoding="utf-8").write(
                '{"seq":1,"prev":"' + "0" * 64 + '","entry":{"a":1,"a":2},'
                '"sha256":"' + "a" * 64 + '"}\n')
            c = vr.audit_log_check(q2)
            self.assertFalse(c["ok"])
            self.assertIn("重复键", c["error"] or "")

    def test_blank_lines_and_missing_newline(self):
        with tempfile.TemporaryDirectory() as d:
            p = os.path.join(d, "a.jsonl")
            vr.audit_log_append(p, {"i": 1})
            vr.audit_log_append(p, {"i": 2})
            orig = open(p, encoding="utf-8").read().splitlines()
            cases = [
                ("blank", orig[0] + "\n\n" + orig[1] + "\n", "空行"),
                ("ws", orig[0] + "\n   \n" + orig[1] + "\n", "空行"),
                ("noeol", orig[0] + "\n" + orig[1], "末尾缺少换行"),
            ]
            for name, content, err in cases:
                q = os.path.join(d, name + ".jsonl")
                open(q, "w", encoding="utf-8").write(content)
                c = vr.audit_log_check(q)
                self.assertFalse(c["ok"], name)
                self.assertIn(err, c["error"] or "", name)
            ws = os.path.join(d, "only_ws.jsonl")
            open(ws, "w", encoding="utf-8").write("  \n")
            self.assertFalse(vr.audit_log_check(ws)["ok"])
            empty = os.path.join(d, "empty.jsonl")
            open(empty, "w").close()
            self.assertTrue(vr.audit_log_check(empty)["ok"])

    def test_check_output_guards_hardlink_and_inputs(self):
        with tempfile.TemporaryDirectory() as d:
            log = os.path.join(d, "a.jsonl")
            vr.audit_log_append(log, {"i": 1})
            before = open(log, "rb").read()
            hl = os.path.join(d, "hl.md")
            os.link(log, hl)
            rc, _, se = _quiet(["--audit-log-check", log, "--out", hl])
            self.assertEqual(rc, 2)
            self.assertEqual(open(log, "rb").read(), before)
            x = os.path.join(d, "x.json")
            open(x, "w", encoding="utf-8").write('{"keep": 1}')
            rc, _, se = _quiet(["--audit-log-check", log, "--refs", x,
                                "--out", x])
            self.assertEqual(rc, 2)
            self.assertEqual(open(x, encoding="utf-8").read(), '{"keep": 1}')
            # 目录/缺失父目录/连字符/部分产物
            out = os.path.join(d, "o.md")
            rc, _, _ = _quiet(["--audit-log-check", log, "--out", out,
                               "--json-out", d])
            self.assertEqual(rc, 2)
            self.assertFalse(os.path.exists(out))
            rc, _, _ = _quiet(["--audit-log-check", log, "--out", out,
                               "--json-out", os.path.join(d, "nodir", "j.json")])
            self.assertEqual(rc, 2)
            self.assertFalse(os.path.exists(out))
            for args in (["--audit-log-check", log, "--out", "-"],
                         ["--audit-log-check", log, "--json-out", "-"],
                         ["--refs", x, "--offline", "--audit-log", "-",
                          "--out", out]):
                rc, _, _ = _quiet(args)
                self.assertEqual(rc, 2, args)

    def test_check_tex_warning_and_early_conflicts(self):
        with tempfile.TemporaryDirectory() as d:
            tp = os.path.join(d, "t.tex")
            open(tp, "w", encoding="utf-8").write("\\cite{a}\n")
            log2 = os.path.join(d, "l.jsonl")
            rc, _, se = _quiet(["--check-tex", tp, "--audit-log", log2,
                                "--out", os.path.join(d, "o.md")])
            self.assertEqual(rc, 0)
            self.assertIn("[audit-log] --check-tex 模式不追加/不校验审计日志", se)
            self.assertFalse(os.path.exists(log2))
            log = os.path.join(d, "a.jsonl")
            vr.audit_log_append(log, {"i": 1})
            for extra in (["--doctor"], ["--stream", tp], ["--text-triage", tp],
                          ["--next-round", tp], ["--corpus", d],
                          ["--plan", tp]):
                rc, _, se = _quiet(["--audit-log-check", log] + extra)
                self.assertEqual(rc, 2, (extra, se))
                self.assertIn("互斥", se)
            rc, _, se = _quiet(["--describe", "--audit-log-check", log])
            self.assertEqual(rc, 2)
            rc, _, se = _quiet(["--check-tex", tp, "--audit-log-check", log])
            self.assertEqual(rc, 2)

    def test_concurrent_append_serializes(self):
        import threading
        with tempfile.TemporaryDirectory() as d:
            p = os.path.join(d, "conc.jsonl")
            errs = []

            def w(i):
                try:
                    vr.audit_log_append(p, {"i": i})
                except Exception as e:
                    errs.append(e)

            ts = [threading.Thread(target=w, args=(i,)) for i in range(8)]
            for t in ts:
                t.start()
            for t in ts:
                t.join()
            self.assertEqual(errs, [])
            chk = vr.audit_log_check(p)
            self.assertTrue(chk["ok"], chk)
            self.assertEqual(chk["n_entries"], 8)
            seqs = [json.loads(x)["seq"] for x in open(p, encoding="utf-8")]
            self.assertEqual(seqs, list(range(1, 9)))


if __name__ == "__main__":
    unittest.main(verbosity=2)
