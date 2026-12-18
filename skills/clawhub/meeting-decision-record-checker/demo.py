#!/usr/bin/env python3
"""Offline demo: duplicate/consistency screen for meeting decision records."""
import json, collections
ids = ["x-27", "y-4", "x-27", "z-2"]
dupes = [k for k, v in collections.Counter(ids).items() if v > 1]
print(json.dumps({"instrument": "meeting-decision-record-checker", "ceiling": "SCREENED",
  "duplicates": dupes, "verdict": "REVIEW" if dupes else "SCREENED",
  "note": "the same thing counted twice is a finding"}, indent=2))
