#!/usr/bin/env python3
"""Offline demo: freshness screen for authentication changes."""
import json
records = [{"id": "r1", "age_days": 2}, {"id": "r2", "age_days": 60},
           {"id": "r3", "age_days": 5}]
stale = [r["id"] for r in records if r["age_days"] > 30]
print(json.dumps({"instrument": "arc-build-authentication-change-checker", "ceiling": "SCREENED",
  "stale": stale, "verdict": "REVIEW" if stale else "SCREENED",
  "note": "freshness judged against a stated window, not vibes"}, indent=2))
