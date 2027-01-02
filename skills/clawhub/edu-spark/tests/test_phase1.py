import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
import lesson_dsl as dsl  # noqa: E402
import pipeline  # noqa: E402


class TestSolvers8(unittest.TestCase):
    def test_all_templates(self):
        cases = [
            ("chicken-rabbit", {"heads": 12, "feet": 34}, {"chickens": 7, "rabbits": 5}),
            ("meeting", {"distance": 300, "v1": 60, "v2": 40}, {"hours": 3.0}),
            ("fraction-add", {"a": 1, "b": 2, "c": 1, "d": 3, "sign": 1}, {"text": "5/6"}),
            ("fraction-add", {"a": 5, "b": 6, "c": 1, "d": 3, "sign": -1}, {"text": "1/2"}),
            ("ratio-share", {"total": 90, "p1": 2, "p2": 1}, {"share1": 60.0, "share2": 30.0}),
            ("rectangle-area", {"length": 12, "width": 7}, {"area": 84, "perimeter": 38}),
            ("equation-balance", {"a": 3, "b": 5, "c": 20}, {"x": 5.0}),
            ("poetry", {"poem_index": 1}, {"title": "静夜思"}),
        ]
        for tpl, params, expected in cases:
            ans = dsl.solve(tpl, params)
            for k, v in expected.items():
                self.assertEqual(ans[k], v, f"{tpl}.{k}")


class TestValidate(unittest.TestCase):
    def test_make_lesson_valid_with_variants(self):
        for tpl, params in [
            ("chicken-rabbit", {"heads": 12, "feet": 34}),
            ("meeting", {"distance": 300, "v1": 60, "v2": 40}),
            ("fraction-add", {"a": 1, "b": 2, "c": 1, "d": 3, "sign": 1}),
            ("ratio-share", {"total": 90, "p1": 2, "p2": 1}),
            ("rectangle-area", {"length": 12, "width": 7}),
            ("equation-balance", {"a": 3, "b": 5, "c": 20}),
            ("poetry", {"poem_index": 0}),
            ("mental-pk", {"level": 2, "seconds": 60}),
        ]:
            lesson = dsl.make_lesson(tpl, params)
            self.assertEqual(dsl.validate_dsl(lesson), [], tpl)
            self.assertTrue(lesson["steps"], tpl)
            for v in lesson["variants"]:
                dsl.solve(tpl, v)  # variants must be solvable

    def test_wrong_answer_rejected(self):
        lesson = dsl.make_lesson("chicken-rabbit", {"heads": 12, "feet": 34})
        lesson["answer"] = {"chickens": 1, "rabbits": 11}
        self.assertTrue(any("mismatch" in e for e in dsl.validate_dsl(lesson)))

    def test_unknown_template_and_params_rejected(self):
        self.assertTrue(dsl.validate_dsl({"version": 1, "template": "evil", "params": {}}))
        bad = dsl.make_lesson("meeting", {"distance": 300, "v1": 60, "v2": 40})
        bad["params"]["script"] = "alert(1)"
        self.assertTrue(any("unexpected" in e for e in dsl.validate_dsl(bad)))

    def test_low_confidence_flags_parent_check(self):
        lesson = dsl.make_lesson("meeting", {"distance": 300, "v1": 60, "v2": 40},
                                 confidence=0.5)
        self.assertTrue(lesson["needs_parent_check"])


class TestTextParser(unittest.TestCase):
    def test_chinese_questions(self):
        cases = [
            ("笼子里鸡和兔一共12个头，34只脚，鸡兔各几只？", "chicken-rabbit"),
            ("两地相距300千米，红车60千米/时，蓝车40千米/时，相向而行", "meeting"),
            ("计算 1/2 + 1/3", "fraction-add"),
            ("长方形长12宽7，面积是多少？", "rectangle-area"),
            ("解方程 3x + 5 = 20", "equation-balance"),
            ("一共90颗糖，按比例 2:1 分", "ratio-share"),
            ("背诵《静夜思》", "poetry"),
        ]
        for text, tpl in cases:
            lesson = pipeline.lesson_from_text(text)
            self.assertEqual(lesson["template"], tpl, text)
            self.assertEqual(dsl.validate_dsl(lesson), [], text)

    def test_unknown_degrades_with_guidance(self):
        with self.assertRaises(pipeline.RecognitionError):
            pipeline.lesson_from_text("今天天气怎么样")


class FakeRecognizer:
    def __init__(self, result):
        self.result = result
        self.seen = None

    def recognize(self, image_bytes, mime):
        self.seen = (len(image_bytes), mime)
        return self.result


class TestPhotoPipeline(unittest.TestCase):
    def test_photo_to_lesson(self):
        fake = FakeRecognizer({"text": "鸡兔同笼12个头34只脚", "template": "chicken-rabbit",
                               "params": {"heads": 12, "feet": 34}, "confidence": 0.93,
                               "grade": 4})
        lesson = pipeline.lesson_from_photo(b"\xff\xd8fake-jpeg", "image/jpeg", fake)
        self.assertEqual(lesson["answer"], {"chickens": 7, "rabbits": 5})
        self.assertFalse(lesson["needs_parent_check"])

    def test_bad_params_fall_back_to_text(self):
        fake = FakeRecognizer({"text": "计算 1/2 + 1/3", "template": "fraction-add",
                               "params": {"a": "x"}, "confidence": 0.8})
        lesson = pipeline.lesson_from_photo(b"img", "image/png", fake)
        self.assertEqual(lesson["answer"]["text"], "5/6")

    def test_unreadable_photo_guidance(self):
        fake = FakeRecognizer({"text": "", "template": None, "params": {}, "confidence": 0.1})
        with self.assertRaises(pipeline.RecognitionError):
            pipeline.lesson_from_photo(b"img", "image/jpeg", fake)

    def test_gemini_requires_server_key(self):
        import os
        old = os.environ.pop("GEMINI_API_KEY", None)
        try:
            with self.assertRaises(pipeline.RecognitionError):
                pipeline.GeminiRecognizer(api_key="")
        finally:
            if old:
                os.environ["GEMINI_API_KEY"] = old


class TestLabPage(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.page = (Path(__file__).resolve().parent.parent / "lab.html").read_text(encoding="utf-8")

    def test_eight_templates_and_privacy(self):
        for tpl in dsl.TEMPLATE_SPECS:
            self.assertIn(tpl, self.page)
        self.assertIn("识完即删", self.page)
        self.assertIn('name="viewport"', self.page)
        self.assertNotIn("https://cdn", self.page)


if __name__ == "__main__":
    unittest.main()
