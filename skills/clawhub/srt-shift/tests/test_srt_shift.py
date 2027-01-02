import unittest
import subprocess
import tempfile
import os

class TestSrtShift(unittest.TestCase):
    def setUp(self):
        self.sample_srt = """1\n00:01:00,000 --> 00:01:05,000\nHello World\n\n2\n00:02:10,500 --> 00:02:15,500\nTest Subtitle\n"""

    def test_positive_shift(self):
        with tempfile.NamedTemporaryFile(mode="w", delete=False, suffix=".srt", encoding="utf-8") as f:
            f.write(self.sample_srt)
            in_path = f.name
        
        out_fd, out_path = tempfile.mkstemp(suffix=".srt")
        os.close(out_fd)

        try:
            cmd = ["python3", "scripts/srt_shift.py", in_path, "--shift-ms", "1500", "-o", out_path]
            res = subprocess.run(cmd, capture_output=True, text=True)
            self.assertEqual(res.returncode, 0)

            with open(out_path, "r", encoding="utf-8") as f:
                content = f.read()

            self.assertIn("00:01:01,500 --> 00:01:06,500", content)
            self.assertIn("00:02:12,000 --> 00:02:17,000", content)
            self.assertIn("Hello World", content)
        finally:
            os.remove(in_path)
            os.remove(out_path)

    def test_negative_shift_and_clamp(self):
        with tempfile.NamedTemporaryFile(mode="w", delete=False, suffix=".srt", encoding="utf-8") as f:
            f.write("1\n00:00:00,500 --> 00:00:02,000\nEarly Sub\n")
            in_path = f.name

        try:
            cmd = ["python3", "scripts/srt_shift.py", in_path, "--shift-ms", "-1000"]
            res = subprocess.run(cmd, capture_output=True, text=True)
            self.assertEqual(res.returncode, 0)
            # 500ms - 1000ms should clamp to 00:00:00,000
            self.assertIn("00:00:00,000 --> 00:00:01,000", res.stdout)
        finally:
            os.remove(in_path)

    def test_missing_file_exit_code(self):
        cmd = ["python3", "scripts/srt_shift.py", "non_existent_file_9999.srt", "--shift-ms", "500"]
        res = subprocess.run(cmd, capture_output=True, text=True)
        self.assertEqual(res.returncode, 2)

if __name__ == "__main__":
    unittest.main()
