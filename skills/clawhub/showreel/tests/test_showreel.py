import sys
import tempfile
import unittest
import xml.etree.ElementTree as ET
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
import showreel  # noqa: E402


class TestShowreel(unittest.TestCase):
    def test_themes_complete(self):
        self.assertEqual(set(showreel.THEMES), {"neon", "cafe", "sakura", "studio"})
        for t in showreel.THEMES.values():
            for key in ("bg1", "bg2", "accent", "accent2", "text", "muted", "particle"):
                self.assertRegex(t[key], r"^#[0-9a-fA-F]{6}$")

    def test_hero_svg_valid_and_animated(self):
        svg = showreel.hero_svg("My Repo", "Does a cool thing", "neon")
        root = ET.fromstring(svg)
        self.assertTrue(root.tag.endswith("svg"))
        self.assertIn("<animate", svg)
        self.assertIn("My Repo", svg)

    def test_share_card_dimensions(self):
        svg = showreel.share_card_svg("Title", "Sub", "sakura")
        root = ET.fromstring(svg)
        self.assertEqual(root.get("width"), "1200")
        self.assertEqual(root.get("height"), "630")

    def test_svg_escapes_title(self):
        svg = showreel.hero_svg("<script>x</script>", "a & b", "cafe")
        self.assertNotIn("<script>", svg)
        ET.fromstring(svg)

    def test_make_generates_all_files(self):
        with tempfile.TemporaryDirectory() as d:
            files = showreel.make("Demo", "Sub title", "studio", d)
            self.assertEqual(files, ["caption.txt", "hero.svg", "reel.html", "share-card.svg"])
            for f in files:
                self.assertTrue((Path(d) / f).stat().st_size > 100)

    def test_reel_html_self_contained(self):
        html_doc = showreel.reel_html("T", "S", "neon")
        self.assertNotIn("http://", html_doc)
        self.assertNotIn("https://", html_doc)
        self.assertIn("captureStream", html_doc)
        self.assertIn("720", html_doc)

    def test_caption_bilingual_hashtags(self):
        c = showreel.caption("Repo", "Cool")
        self.assertIn("#Showreel", c)
        self.assertIn("一条命令", c)

    def test_parse_repo(self):
        with tempfile.TemporaryDirectory() as d:
            Path(d, "README.md").write_text(
                "# My Cool Skill\n\n![badge](x.svg)\n\nTurns repos into movie trailers, locally.\n\nMore.\n",
                encoding="utf-8")
            title, subtitle = showreel.parse_repo(d)
            self.assertEqual(title, "My Cool Skill")
            self.assertIn("movie trailers", subtitle)

    def test_parse_repo_missing_readme(self):
        with tempfile.TemporaryDirectory() as d:
            with self.assertRaises(SystemExit):
                showreel.parse_repo(d)

    def test_unknown_theme_rejected(self):
        with tempfile.TemporaryDirectory() as d:
            with self.assertRaises(SystemExit):
                showreel.make("T", "S", "nope", d)

    def test_demo_tokens(self):
        demo = (Path(__file__).parent.parent / "demo" / "index.html").read_text(encoding="utf-8")
        for token in ("FileReader", "captureStream", "beforeafter", "hero.svg", "中文"):
            self.assertIn(token, demo)
        self.assertNotIn("https://cdn", demo)


if __name__ == "__main__":
    unittest.main()
