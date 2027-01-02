import unittest
import subprocess
import sys
from pathlib import Path

class TestGroupSignupOrganizer(unittest.TestCase):
    def setUp(self):
        self.script_path = Path(__file__).parent.parent / "scripts" / "group_signup_organizer.py"
        self.sample_file = Path(__file__).parent / "sample.txt"
        self.sample_file.write_text(
            "微信群接龙活动报名\n"
            "1. 张三 13812345678 周六参加\n"
            "2.李四,13987654321,带一个朋友\n"
            "3. 张三 13812345678 重复报名测试\n"
            "4. 王五 无手机号测试\n",
            encoding="utf-8"
        )
        self.output_file = Path(__file__).parent / "output.csv"

    def tearDown(self):
        if self.sample_file.exists():
            self.sample_file.unlink()
        if self.output_file.exists():
            self.output_file.unlink()

    def run_cli(self, args):
        cmd = [sys.executable, str(self.script_path)] + args
        result = subprocess.run(cmd, capture_output=True, text=True)
        return result

    def test_basic_parsing(self):
        res = self.run_cli([str(self.sample_file)])
        self.assertEqual(res.returncode, 0)
        self.assertIn("有效报名 (2)", res.stdout)
        self.assertIn("张三", res.stdout)
        self.assertIn("李四", res.stdout)
        self.assertIn("重复报名 (1)", res.stdout)
        self.assertIn("缺少手机号 (1)", res.stdout)

    def test_csv_output(self):
        res = self.run_cli([str(self.sample_file), "-o", str(self.output_file)])
        self.assertEqual(res.returncode, 0)
        self.assertTrue(self.output_file.exists())
        csv_content = self.output_file.read_text(encoding="utf-8-sig")
        self.assertIn("姓名,手机号,备注", csv_content)
        self.assertIn("张三", csv_content)
        self.assertIn("13812345678", csv_content)

    def test_missing_input(self):
        res = self.run_cli(["nonexistent_file_xyz.txt"])
        self.assertEqual(res.returncode, 2)

if __name__ == '__main__':
    unittest.main()
