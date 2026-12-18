#!/usr/bin/env python3
"""Offline demo: duplicate/consistency screen for vendor bank detail changes."""
import json, collections
ids = ["x-27", "y-3", "x-27", "z-18"]
dupes = [k for k, v in collections.Counter(ids).items() if v > 1]
print(json.dumps({"instrument": "arc-transact-vendor-bank-change-checker", "ceiling": "SCREENED",
  "duplicates": dupes, "verdict": "REVIEW" if dupes else "SCREENED",
  "note": "the same thing counted twice is a finding"}, indent=2))
