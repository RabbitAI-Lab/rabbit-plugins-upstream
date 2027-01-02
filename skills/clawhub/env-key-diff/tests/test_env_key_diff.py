import unittest
import subprocess
import tempfile
import os
import sys
import json

class TestEnvKeyDiff(unittest.TestCase):
    def setUp(self):
        self.script_path = os.path.join(os.path.dirname(__file__), '../scripts/env_key_diff.py')
        self.python_exe = sys.executable

    def create_temp_env(self, content):
        temp = tempfile.NamedTemporaryFile(delete=False, mode='w', suffix='.env')
        temp.write(content)
        temp.close()
        return temp.name

    def test_identical_files(self):
        content = "KEY1=val1\nKEY2=val2\n# comment\n\nKEY3=val3"
        f1 = self.create_temp_env(content)
        f2 = self.create_temp_env(content)
        try:
            result = subprocess.run([self.python_exe, self.script_path, f1, f2], capture_output=True, text=True)
            self.assertEqual(result.returncode, 0)
            self.assertIn("Shared keys count: 3", result.stdout)
        finally:
            os.remove(f1)
            os.remove(f2)

    def test_different_files(self):
        f1 = self.create_temp_env("KEY1=val1\nKEY2=val2")
        f2 = self.create_temp_env("KEY1=val1\nKEY3=val3")
        try:
            result = subprocess.run([self.python_exe, self.script_path, f1, f2], capture_output=True, text=True)
            self.assertEqual(result.returncode, 1)
            self.assertIn("Keys only in", result.stdout)
            self.assertIn("KEY2", result.stdout)
            self.assertIn("KEY3", result.stdout)
        finally:
            os.remove(f1)
            os.remove(f2)

    def test_missing_file(self):
        f1 = self.create_temp_env("KEY1=val1")
        try:
            result = subprocess.run([self.python_exe, self.script_path, f1, "non_existent_file.env"], capture_output=True, text=True)
            self.assertEqual(result.returncode, 2)
        finally:
            os.remove(f1)

    def test_json_output(self):
        f1 = self.create_temp_env("A=1\nB=2")
        f2 = self.create_temp_env("A=1\nC=3")
        try:
            result = subprocess.run([self.python_exe, self.script_path, f1, f2, "--json"], capture_output=True, text=True)
            self.assertEqual(result.returncode, 1)
            data = json.loads(result.stdout)
            self.assertEqual(data["only_in_left"], ["B"])
            self.assertEqual(data["only_in_right"], ["C"])
            self.assertEqual(data["shared_count"], 1)
        finally:
            os.remove(f1)
            os.remove(f2)

if __name__ == "__main__":
    unittest.main()
