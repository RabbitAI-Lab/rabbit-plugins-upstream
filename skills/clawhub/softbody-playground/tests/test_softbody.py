import copy
import json
import re
import subprocess
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))
import softbody  # noqa: E402


class PresetTests(unittest.TestCase):
    def test_bundled_presets_valid(self):
        presets = softbody.load_presets()
        self.assertEqual(sorted(presets),
                         ["antenna", "cloth", "hair", "jelly"])
        for name, data in presets.items():
            self.assertEqual(softbody.validate_preset(data), [], name)
            self.assertEqual(data["name"], name)

    def test_validate_rejects_bad_values(self):
        good = softbody.load_presets()["jelly"]
        cases = []
        bad = copy.deepcopy(good); bad["physics"]["stiffness"] = 2; cases.append(bad)
        bad = copy.deepcopy(good); bad["physics"]["damping"] = -0.1; cases.append(bad)
        bad = copy.deepcopy(good); bad["type"] = "unknown"; cases.append(bad)
        bad = copy.deepcopy(good); del bad["physics"]["gravity"]; cases.append(bad)
        bad = copy.deepcopy(good); bad["physics"]["segments"] = 2.5; cases.append(bad)
        bad = copy.deepcopy(good); bad["physics"]["hack"] = 1; cases.append(bad)
        for case in cases:
            self.assertTrue(softbody.validate_preset(case), case)

    def test_export_formats_have_required_keys(self):
        preset = softbody.load_presets()["hair"]
        unity = softbody.export_preset(preset, "unity")
        self.assertEqual(unity["engine"], "unity")
        self.assertIn("spring", unity["spring_joint"])
        self.assertIn("damper", unity["spring_joint"])
        godot = softbody.export_preset(preset, "godot")
        self.assertEqual(godot["node"], "SpringBoneSimulator3D")
        for key in ("stiffness", "damping", "gravity", "solver_iterations"):
            self.assertIn(key, godot)
        three = softbody.export_preset(preset, "threejs")
        self.assertEqual(three["solver"], "verlet")
        for key in ("stiffness", "damping", "gravity", "wind", "iterations"):
            self.assertIn(key, three["params"])

    def test_cli_list_and_export(self):
        out = subprocess.run([sys.executable, str(ROOT / "softbody.py"),
                              "preset", "list"], capture_output=True,
                             text=True, check=True).stdout
        for name in ("jelly", "cloth", "hair", "antenna"):
            self.assertIn(name, out)
        out = subprocess.run([sys.executable, str(ROOT / "softbody.py"),
                              "preset", "export", "--name", "cloth",
                              "--format", "godot"], capture_output=True,
                             text=True, check=True).stdout
        self.assertEqual(json.loads(out)["node"], "SoftBody3D")


class DemoTests(unittest.TestCase):
    def test_demo_self_contained(self):
        html = (ROOT / "demo" / "index.html").read_text(encoding="utf-8")
        self.assertIn("<canvas", html)
        for token in ("jelly", "cloth", "hair", "antenna",
                      "stiffness", "damping", "gravity", "wind"):
            self.assertIn(token, html)
        # No external resources: no CDN scripts/styles/images.
        self.assertIsNone(re.search(r'(src|href)\s*=\s*"https?://', html))
        self.assertNotIn("@import", html)

    def test_demo_visual_scenes_and_capture(self):
        html = (ROOT / "demo" / "index.html").read_text(encoding="utf-8")
        for scene in ("galaxy", "metaballs", "fireworks",
                      "magnetic", "kaleidoscope", "portrait"):
            self.assertIn(f'data-scene="{scene}"', html)
        for token in ("portrait-gender", "portrait-upload", "portrait-file",
                      "portrait-ambience", "drawPortrait", "initPortrait",
                      "portrait-female.webp", "portrait-male.webp",
                      "useCustomPhoto", "FileReader", "readAsDataURL",
                      "dragover", "drop", "AMBIENCES", "drawCover",
                      "真人光影", "Portrait Studio",
                      "screenshot", "record", "fullscreen",
                      "captureStream", "MediaRecorder", "toBlob",
                      "requestFullscreen", "pointerdown", "CAPS"):
            self.assertIn(token, html)

    def test_assets_exist_and_svg_animated(self):
        gif = ROOT / "assets" / "demo.svg"
        png = ROOT / "assets" / "preview.png"
        self.assertTrue(gif.is_file())
        self.assertTrue(png.is_file())
        data = gif.read_bytes()
        self.assertIn(b"<animate", data)  # animated SVG first-screen
        self.assertLess(len(data), 3 * 1024 * 1024)
        self.assertEqual(png.read_bytes()[:8], b"\x89PNG\r\n\x1a\n")
        self.assertTrue((ROOT / "scripts" / "make_assets.py").is_file())
        for readme in ("README.md", "README_CN.md"):
            self.assertIn("assets/demo.svg",
                          (ROOT / readme).read_text(encoding="utf-8"))



class PortraitAssetTests(unittest.TestCase):
    def test_portrait_webp_assets_tolerant(self):
        # Binary portraits are uploaded separately; if present they must
        # be valid WebP, if absent the demo must fall back gracefully.
        html = (ROOT / "demo" / "index.html").read_text(encoding="utf-8")
        self.assertIn("portrait-female.webp", html)
        self.assertIn("portrait-male.webp", html)
        for name in ("portrait-female.webp", "portrait-male.webp"):
            f = ROOT / "assets" / name
            if f.is_file():
                data = f.read_bytes()
                self.assertEqual(data[:4], b"RIFF", name)
                self.assertEqual(data[8:12], b"WEBP", name)


if __name__ == "__main__":
    unittest.main()
