#!/usr/bin/env python3
"""Offline demo: duplicate/consistency screen for duplicate charge patterns."""
import json, collections
ids = ["x-26", "y-18", "x-26", "z-13"]
dupes = [k for k, v in collections.Counter(ids).items() if v > 1]
print(json.dumps({"instrument": "double-charge-detector", "ceiling": "SCREENED",
  "duplicates": dupes, "verdict": "REVIEW" if dupes else "SCREENED",
  "note": "the same thing counted twice is a finding"}, indent=2))
