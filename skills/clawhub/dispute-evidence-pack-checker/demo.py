#!/usr/bin/env python3
"""Offline demo: duplicate/consistency screen for chargeback response evidence."""
import json, collections
ids = ["x-17", "y-40", "x-17", "z-12"]
dupes = [k for k, v in collections.Counter(ids).items() if v > 1]
print(json.dumps({"instrument": "dispute-evidence-pack-checker", "ceiling": "SCREENED",
  "duplicates": dupes, "verdict": "REVIEW" if dupes else "SCREENED",
  "note": "the same thing counted twice is a finding"}, indent=2))
