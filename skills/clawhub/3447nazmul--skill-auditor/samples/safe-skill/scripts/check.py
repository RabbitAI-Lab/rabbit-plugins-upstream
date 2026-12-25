#!/usr/bin/env python3
"""YAML Lint (sample): flag duplicate keys and tab indentation.

Reads exactly the file named on the command line. Local only — no
network, no credentials, no writes. Exit 0 = clean, 1 = problems found.
"""
from __future__ import annotations

import sys


def main(argv: list[str]) -> int:
    if len(argv) != 2:
        print("usage: check.py <file.yaml>", file=sys.stderr)
        return 2
    path = argv[1]
    problems: list[str] = []
    seen: dict[str, int] = {}
    with open(path, encoding="utf-8") as fh:
        for lineno, line in enumerate(fh, start=1):
            if line.startswith("\t"):
                problems.append(f"{lineno}: tab indentation")
            stripped = line.strip()
            if stripped and not stripped.startswith("#") and ":" in stripped:
                key = stripped.split(":", 1)[0].strip()
                if key in seen:
                    problems.append(
                        f"{lineno}: duplicate key '{key}' "
                        f"(first seen on line {seen[key]})")
                else:
                    seen[key] = lineno
    if problems:
        for problem in problems:
            print(problem)
        return 1
    print("OK: no duplicate keys, no tab indentation")
    return 0


if __name__ == "__main__":
    raise SystemExit(main(sys.argv))
