import unittest
from audit import ROOT, audit, read


class Demo(unittest.TestCase):
    def setUp(self):
        self.r = read("sample.json")
        self.raw = (ROOT / "source.txt").read_bytes()

    def reject(self, **changes):
        self.r["facts"]["wait"].update(changes)
        self.assertRaises(ValueError, audit, self.r, self.raw)

    def test_sample(self):
        result = audit(self.r, self.raw)
        self.assertEqual(len(result), 17)
        self.assertEqual(sum("匹配" in v for _, v in result), 15)

    def test_partial_number(self): self.reject(value=9)
    def test_page(self): self.reject(page=1)
    def test_quote(self): self.reject(quote="起算事件：90。")
    def test_pending(self): self.reject(state="未定位")
    def test_bool(self): self.reject(value=True)
    def test_hash(self): self.assertRaises(ValueError, audit, self.r, self.raw+b"x")
    def test_missing(self):
        del self.r["facts"]["wait"]
        self.assertRaises(ValueError, audit, self.r, self.raw)
