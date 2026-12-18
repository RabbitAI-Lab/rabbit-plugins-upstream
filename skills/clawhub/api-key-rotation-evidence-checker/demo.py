#!/usr/bin/env python3
"""Offline demo: duplicate/consistency screen for API key rotation records."""
import json, collections
ids = ["x-32", "y-14", "x-32", "z-27"]
dupes = [k for k, v in collections.Counter(ids).items() if v > 1]
print(json.dumps({"instrument": "api-key-rotation-evidence-checker", "ceiling": "SCREENED",
  "duplicates": dupes, "verdict": "REVIEW" if dupes else "SCREENED",
  "note": "the same thing counted twice is a finding"}, indent=2))
