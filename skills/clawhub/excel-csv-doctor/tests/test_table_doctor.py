import csv
import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "scripts"))
import table_doctor as td


class TestNormalize(unittest.TestCase):
    def test_amount_thousand_and_currency(self):
        self.assertEqual(td.normalize_cell("¥1,299.00"), "1299")
        self.assertEqual(td.normalize_cell("￥16.90"), "16.9")
        self.assertEqual(td.normalize_cell(" $2,000 "), "2000")

    def test_date_unify(self):
        self.assertEqual(td.normalize_cell("2026/1/5"), "2026-01-05")
        self.assertEqual(td.normalize_cell("2026年1月7日"), "2026-01-07")
        self.assertEqual(td.normalize_cell("2026.1.8"), "2026-01-08")
        self.assertEqual(td.normalize_cell("20260109"), "2026-01-09")

    def test_trim_and_plain_text_untouched(self):
        self.assertEqual(td.normalize_cell(" 入门课程 "), "入门课程")
        self.assertEqual(td.normalize_cell("A001"), "A001")


class TestClean(unittest.TestCase):
    def test_dedupe_and_blank(self):
        data = [["a", "1"], ["", ""], ["a", "1"], ["b", "2"]]
        cleaned, stats = td.clean_rows(data)
        self.assertEqual(cleaned, [["a", "1"], ["b", "2"]])
        self.assertEqual(stats["blank_removed"], 1)
        self.assertEqual(stats["duplicates_removed"], 1)


class TestAnalyze(unittest.TestCase):
    def test_types_empty_and_inconsistency(self):
        header = ["日期", "金额", "备注"]
        data = [["2026/1/5", "¥1,299.00", "x"],
                ["2026-01-06", "899", ""],
                ["2026年1月7日", "￥16.90", "y"]]
        result = td.analyze(header, data)
        cols = {c["name"]: c for c in result["columns"]}
        self.assertEqual(cols["日期"]["type"], "date")
        self.assertGreater(len(cols["日期"]["date_formats"]), 1)
        self.assertEqual(cols["金额"]["type"], "amount")
        self.assertGreater(len(cols["金额"]["amount_styles"]), 1)
        self.assertAlmostEqual(cols["备注"]["empty_rate"], 1 / 3)

    def test_duplicate_and_blank_counts(self):
        result = td.analyze(["a"], [["1"], ["1"], [""]])
        self.assertEqual(result["duplicate_rows"], 1)
        self.assertEqual(result["blank_rows"], 1)


class TestIO(unittest.TestCase):
    def test_gbk_and_semicolon_detection(self):
        with tempfile.TemporaryDirectory() as d:
            p = Path(d) / "gbk.csv"
            p.write_bytes("姓名;金额\n张三;￥100\n".encode("gbk"))
            header, data, meta = td.read_table(p)
            self.assertEqual(header, ["姓名", "金额"])
            self.assertEqual(data[0][0], "张三")
            self.assertEqual(meta["delimiter"], ";")

    def test_tsv_detection(self):
        with tempfile.TemporaryDirectory() as d:
            p = Path(d) / "t.tsv"
            p.write_text("a\tb\n1\t2\n", encoding="utf-8")
            header, data, meta = td.read_table(p)
            self.assertEqual(meta["delimiter"], "\t")
            self.assertEqual(data, [["1", "2"]])

    def test_xlsx_rejected_honestly(self):
        with tempfile.TemporaryDirectory() as d:
            p = Path(d) / "x.xlsx"
            p.write_bytes(b"not a real xlsx")
            with self.assertRaises(SystemExit):
                td.read_table(p)

    def test_html_escape_no_external(self):
        header = ["产品"]
        data = [["<script>alert(1)</script>"]]
        meta = {"encoding": "utf-8-sig", "delimiter": ",", "bytes": 10}
        html_out = td.render_html(Path("x.csv"), header, data, meta,
                                  td.analyze(header, data))
        self.assertIn("&lt;script&gt;", html_out)
        self.assertNotIn("<script>alert", html_out)
        self.assertNotIn("http://", html_out)
        self.assertNotIn("https://", html_out)

    def test_clean_cli_does_not_overwrite_input(self):
        with tempfile.TemporaryDirectory() as d:
            p = Path(d) / "in.csv"
            p.write_text('a,b\n x ,"¥1,000"\n', encoding="utf-8")
            original = p.read_text(encoding="utf-8")
            self.assertEqual(td.main(["clean", str(p)]), 0)
            self.assertEqual(p.read_text(encoding="utf-8"), original)
            out = Path(d) / "in.cleaned.csv"
            rows = list(csv.reader(out.open(encoding="utf-8-sig")))
            self.assertEqual(rows[1], ["x", "1000"])
            # Second run without --overwrite must refuse.
            with self.assertRaises(SystemExit):
                td.main(["clean", str(p)])


if __name__ == "__main__":
    unittest.main()
