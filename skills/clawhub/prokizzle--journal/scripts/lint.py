#!/usr/bin/env python3
# SPDX-License-Identifier: MIT-0
"""Check a journal wiki. Reads files, changes nothing.

Finds broken links, pages missing from the index, claims with no evidence, and
quotes that don't appear in the source they cite.
"""
import argparse
import re
import sys
from pathlib import Path

LINK = re.compile(r"\[\[([^\]|#]+)(?:#[^\]|]*)?(?:\|[^\]]*)?\]\]")
CLAIM = re.compile(r"^- \[(stated|confirmed)\] ")
OTHER_LABEL = re.compile(r"^- \[(?!stated\]|confirmed\]|\[)[^\]]*\] ")
EVIDENCE = re.compile(r'^\s+- ["“](.+)["”]\s*\(\[\[([^\]|#]+)[^\]]*\]\]\)\s*$')
TYPES = {"person", "theme", "pattern", "decision"}


def normal(text):
    text = text.replace("’", "'").replace("‘", "'").replace("“", '"').replace("”", '"')
    return " ".join(text.split()).lower()


def resolve(root, target):
    target = target.strip()
    for name in (target, target + ".md"):
        path = (root / name).resolve()
        if path.is_file() and root in path.parents:
            return path
    return None


def lint(root):
    root = root.expanduser().resolve()
    wiki = root / "wiki"
    if not wiki.is_dir():
        return [f"{wiki} isn't a folder"]
    problems = []
    index = wiki / "index.md"
    indexed = set()
    if index.exists():
        indexed = {resolve(root, t) for t in LINK.findall(index.read_text(encoding="utf-8"))}
    else:
        problems.append("wiki/index.md is missing")

    for page in sorted(wiki.rglob("*.md")):
        name = page.relative_to(root).as_posix()
        lines = page.read_text(encoding="utf-8").splitlines()
        for n, line in enumerate(lines, 1):
            for target in LINK.findall(line):
                if not resolve(root, target):
                    problems.append(f"{name}:{n}: broken link to {target.strip()}")
        if page.parent == wiki and page.name in ("index.md", "log.md"):
            continue
        if page.resolve() not in indexed:
            problems.append(f"{name}: not in the index")
        kind = next((l.split(":", 1)[1].strip() for l in lines[:12] if l.startswith("type:")), None)
        if kind not in TYPES:
            problems.append(f"{name}: type should be one of {', '.join(sorted(TYPES))}")
        for n, line in enumerate(lines, 1):
            if OTHER_LABEL.match(line):
                problems.append(f"{name}:{n}: label should be [stated] or [confirmed]")
            if CLAIM.match(line):
                block = []
                for later in lines[n:]:
                    if later.strip() and not later[0].isspace():
                        break
                    block.append(later)
                if not any(EVIDENCE.match(b) for b in block):
                    problems.append(f"{name}:{n}: claim has no quote and source")
            match = EVIDENCE.match(line)
            if match:
                quote, target = match.groups()
                source = resolve(root, target)
                if source and root / "raw" not in source.parents:
                    problems.append(f"{name}:{n}: evidence must come from raw/")
                elif source and normal(quote) not in normal(source.read_text(encoding="utf-8")):
                    problems.append(f"{name}:{n}: quote isn't in {target.strip()}")
    return problems


def main(argv=None):
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("--root", required=True, type=Path, help="your journal folder")
    problems = lint(p.parse_args(argv).root)
    print("\n".join(problems) if problems else "No problems found.")
    return 1 if problems else 0


if __name__ == "__main__":
    sys.exit(main())
