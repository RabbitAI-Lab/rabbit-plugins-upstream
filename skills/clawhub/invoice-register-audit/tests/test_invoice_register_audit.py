import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SCRIPT = ROOT / "scripts" / "invoice_register_audit.py"


class TestInvoiceRegisterAudit(unittest.TestCase):
    def run_cli(self, path):
        return subprocess.run(
            [sys.executable, str(SCRIPT), str(path)],
            capture_output=True,
            text=True,
            encoding="utf-8",
        )

    def test_duplicates_missing_and_mismatch(self):
        with tempfile.TemporaryDirectory() as d:
            p = Path(d) / "sample.csv"
            p.write_text(
                "发票号码,开票方,金额,税额,价税合计\n"
                "A001,甲公司,100.00,13.00,113.00\n"
                "A001,甲公司,100.00,13.00,113.00\n"
                ",乙公司,50.00,6.50,56.50\n"
                "A002,丙公司,200.00,26.00,227.00\n",
                encoding="utf-8",
            )
            r = self.run_cli(p)
            self.assertEqual(r.returncode, 0)
            self.assertIn("重复发票:", r.stdout)
            self.assertIn("A001", r.stdout)
            self.assertIn("金额不一致:", r.stdout)
            self.assertIn("第5行", r.stdout)
            self.assertIn("发票汇总:", r.stdout)
            self.assertIn("（缺失）", r.stdout)
            self.assertIn("发票张数: 3", r.stdout)
            self.assertIn("金额合计: 350.00", r.stdout)
            self.assertIn("税额合计: 45.50", r.stdout)
            self.assertIn("价税合计合计: 396.50", r.stdout)

    def test_gb18030_fallback(self):
        with tempfile.TemporaryDirectory() as d:
            p = Path(d) / "gb.csv"
            content = (
                "发票号码,开票方,金额,税额,价税合计\n"
                "B001,丁公司,10.00,1.30,11.30\n"
            )
            p.write_bytes(content.encode("gb18030"))
            r = self.run_cli(p)
            self.assertEqual(r.returncode, 0)
            self.assertIn("B001", r.stdout)
            self.assertIn("发票张数: 1", r.stdout)

    def test_missing_file_exit_2(self):
        r = self.run_cli(Path("/no/such/file.csv"))
        self.assertEqual(r.returncode, 2)
        self.assertIn("错误", r.stderr)

    def test_missing_columns_exit_2(self):
        with tempfile.TemporaryDirectory() as d:
            p = Path(d) / "bad.csv"
            p.write_text("发票号码,开票方\nA001,甲公司\n", encoding="utf-8")
            r = self.run_cli(p)
            self.assertEqual(r.returncode, 2)
            self.assertIn("缺少必需列", r.stderr)


if __name__ == "__main__":
    unittest.main()
