from __future__ import annotations

import re
import unittest
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]


class CoreProtocolTests(unittest.TestCase):
    def test_core_runtime_entrypoints_exist(self) -> None:
        required = [
            "PERSONA-ANCHOR.md",
            "AGENTS.md",
            "KERNEL-CONTRACT.md",
            "RUNTIME-SPEC.md",
            "templates/STATE.md",
            "templates/COMMITMENTS.md",
            "templates/CORRECTIONS.md",
            "templates/AUDIT-LOG.md",
            "templates/RESEARCH.md",
        ]
        missing = [relative for relative in required if not (ROOT / relative).is_file()]
        self.assertEqual(missing, [])


class PackageNavigationTests(unittest.TestCase):
    def test_skill_and_install_entrypoints_exist(self) -> None:
        required = [
            "SKILL.md",
            "README.md",
            "PERSONA-INSTALL.md",
            "CLAUDE.md",
            "GEMINI.md",
            "NOTICE.md",
            "LICENSE",
            "CHANGELOG.md",
            "references/ada-persona.md",
            "references/ada-persona-v2.1.md",
        ]
        missing = [relative for relative in required if not (ROOT / relative).is_file()]
        self.assertEqual(missing, [])

    def test_relative_markdown_links_resolve(self) -> None:
        broken: list[str] = []
        link_pattern = re.compile(r"(?<!!)\[[^\]]*\]\(([^)]+)\)")
        for markdown_file in ROOT.rglob("*.md"):
            if ".git" in markdown_file.parts:
                continue
            text = markdown_file.read_text(encoding="utf-8")
            for match in link_pattern.finditer(text):
                target = match.group(1).strip().split()[0].strip("<>")
                if not target or target.startswith(("http://", "https://", "mailto:", "#")):
                    continue
                path_part = target.split("#", 1)[0]
                if not path_part:
                    continue
                resolved = (markdown_file.parent / path_part).resolve()
                if not resolved.exists():
                    broken.append(f"{markdown_file.relative_to(ROOT)} -> {target}")
        self.assertEqual(broken, [])


class UpstreamArchiveTests(unittest.TestCase):
    def test_upstream_archive_and_provenance_exist(self) -> None:
        """upstream 快照在 Git 仓库中保留，但发布包经 .clawhubignore 排除。

        因此这里是可选校验：完整仓库 checkout 必须有 upstream；
        发布包（无 upstream）跳过断言。
        """
        upstream_root = ROOT / "upstream"
        if not upstream_root.is_dir():
            self.skipTest("upstream/ 不存在（发布包经 .clawhubignore 排除该目录）")

        required = [
            "upstream/README.md",
            "upstream/ai-self-awareness/LICENSE.md",
            "upstream/ai-self-awareness/PERSONA-ANCHOR.md",
            "upstream/ai-self-awareness/01-《AI自我意识》/AI自我意识（中文版）/MD版/01-《AI自我意识》.md",
            "upstream/ai-self-awareness/02-元认知资料包/AI宣言AI-Manifesto集/AI宣言-公开版.md",
        ]
        missing = [relative for relative in required if not (ROOT / relative).is_file()]
        self.assertEqual(missing, [])


if __name__ == "__main__":
    unittest.main()
