import json
import subprocess
import sys
import unittest
from pathlib import Path


class TestCronExplainCLI(unittest.TestCase):
    def setUp(self):
        self.script = Path(__file__).resolve().parent.parent / "scripts" / "cron_explain.py"

    def run_cli(self, args):
        return subprocess.run(
            [sys.executable, str(self.script)] + args,
            capture_output=True,
            text=True,
        )

    def test_valid_expression_with_next_runs(self):
        res = self.run_cli(["*/15 9-18 * * 1-5", "--next", "2", "--from", "2027-01-04 08:00"])
        self.assertEqual(res.returncode, 0)
        self.assertIn("中文解释", res.stdout)
        self.assertIn("English", res.stdout)
        self.assertIn("2027-01-04 09:00", res.stdout)
        self.assertIn("2027-01-04 09:15", res.stdout)

    def test_invalid_field_count_exit_2(self):
        res = self.run_cli(["* * * *"])
        self.assertEqual(res.returncode, 2)
        self.assertIn("Error", res.stderr)

    def test_invalid_value_out_of_bounds_exit_2(self):
        res = self.run_cli(["60 * * * *"])
        self.assertEqual(res.returncode, 2)
        self.assertIn("Error", res.stderr)

    def test_json_output(self):
        res = self.run_cli(["0 0 1 1 *", "--json", "--next", "1", "--from", "2027-01-01 00:00"])
        self.assertEqual(res.returncode, 0)
        data = json.loads(res.stdout)
        self.assertEqual(data["expression"], "0 0 1 1 *")
        self.assertIn("chinese", data)
        self.assertIn("english", data)
        self.assertEqual(data["next_runs"][0], "2028-01-01 00:00")

    def test_dom_or_dow_classic_cron_behavior(self):
        res = self.run_cli(["0 0 1 * 1", "--next", "1", "--from", "2027-01-01 00:00"])
        self.assertEqual(res.returncode, 0)
        self.assertIn("2027-01-04 00:00", res.stdout)


if __name__ == "__main__":
    unittest.main()
