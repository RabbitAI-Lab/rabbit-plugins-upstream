import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
import edu_spark as es  # noqa: E402


class TestSolvers(unittest.TestCase):
    def test_chicken_rabbit_classic(self):
        self.assertEqual(es.solve_chicken_rabbit(10, 28), (6, 4))

    def test_chicken_rabbit_edges(self):
        self.assertEqual(es.solve_chicken_rabbit(5, 10), (5, 0))
        self.assertEqual(es.solve_chicken_rabbit(5, 20), (0, 5))

    def test_chicken_rabbit_impossible(self):
        for heads, feet in [(10, 27), (10, 18), (10, 42), (0, 0)]:
            with self.assertRaises(ValueError):
                es.solve_chicken_rabbit(heads, feet)

    def test_meeting(self):
        self.assertAlmostEqual(es.meeting_time(300, 60, 40), 3.0)

    def test_chase(self):
        self.assertAlmostEqual(es.meeting_time(100, 80, 60, "chase"), 5.0)
        with self.assertRaises(ValueError):
            es.meeting_time(100, 60, 60, "chase")


class TestDetect(unittest.TestCase):
    def test_templates(self):
        self.assertEqual(es.detect_template("鸡兔同笼"), "chicken-rabbit")
        self.assertEqual(es.detect_template("相遇问题"), "meeting")
        self.assertEqual(es.detect_template("静夜思"), "poetry")
        self.assertEqual(es.detect_template("分数加减法"), "generic")


class TestRender(unittest.TestCase):
    def assert_offline_page(self, page):
        self.assertIn('name="viewport"', page)
        self.assertNotIn("http://", page)
        self.assertNotIn("https://", page)
        self.assertNotIn("<link", page)

    def test_chicken_rabbit_page(self):
        page = es.render_lesson("鸡兔同笼", heads=10, feet=28)
        self.assert_offline_page(page)
        self.assertIn("鸡 6 只、兔 4 只", page)

    def test_meeting_page(self):
        page = es.render_lesson("相遇问题", distance=300, v1=60, v2=40)
        self.assert_offline_page(page)
        self.assertIn("3.00 小时", page)

    def test_poetry_page(self):
        page = es.render_lesson("元日")
        self.assert_offline_page(page)
        self.assertIn("爆竹声中一岁除", page)
        self.assertIn("speechSynthesis", page)

    def test_generic_escapes_html(self):
        page = es.render_lesson("<script>alert(1)</script>", points=["<b>step</b>"],
                                question="1/2+1/3=?", answer="5/6", choices=["2/5", "5/6"])
        self.assert_offline_page(page)
        self.assertNotIn("<script>alert(1)</script>", page)
        self.assertIn("&lt;script&gt;", page)
        self.assertIn('data-ok="1"', page)

    def test_unknown_template(self):
        with self.assertRaises(ValueError):
            es.render_lesson("x", template="nope")


class TestCli(unittest.TestCase):
    def test_make_writes_file(self):
        with tempfile.TemporaryDirectory() as d:
            out = Path(d) / "lesson.html"
            rc = es.main(["make", "--topic", "鸡兔同笼", "--out", str(out)])
            self.assertEqual(rc, 0)
            self.assertIn("鸡兔同笼", out.read_text(encoding="utf-8"))

    def test_make_bad_input(self):
        rc = es.main(["make", "--topic", "鸡兔同笼", "--heads", "10", "--feet", "27"])
        self.assertEqual(rc, 2)

    def test_list_and_doctor(self):
        self.assertEqual(es.main(["list"]), 0)
        self.assertEqual(es.main(["doctor"]), 0)


class TestDemoPage(unittest.TestCase):
    """The flagship Spring-Festival demo (index.html) stays offline & complete."""

    @classmethod
    def setUpClass(cls):
        cls.page = (Path(__file__).resolve().parent.parent / "index.html").read_text(encoding="utf-8")

    def test_offline(self):
        self.assertNotIn("http://", self.page)
        self.assertNotIn("https://", self.page)
        self.assertIn('name="viewport"', self.page)

    def test_three_modules(self):
        for marker in ["鸡兔同笼", "行程问题", "古诗沉浸剧场", "亲子 PK", "新年学霸奖状",
                       "元 日", "静夜思", "望庐山瀑布", "speechSynthesis", "certCanvas"]:
            self.assertIn(marker, self.page)


if __name__ == "__main__":
    unittest.main()
