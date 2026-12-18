#!/usr/bin/env python3
"""Offline demo: security-audit evidence screen on illustrative material."""
import json
grants = [
    {"scope": "repo:read", "owner": "ops-lead", "expires_days": 30},
    {"scope": "admin:*", "owner": None, "expires_days": None},
    {"scope": "billing:read", "owner": "finance", "expires_days": 90},
]
findings = [g["scope"] for g in grants if not g["owner"] or g["expires_days"] is None]
print(json.dumps({"instrument": "arc-security-audit-checker", "ceiling": "SCREENED",
  "grants_examined": len(grants), "ownerless_or_unbounded": findings,
  "verdict": "REVIEW" if findings else "SCREENED",
  "note": "illustrative material; claimed never blended with verified"}, indent=2))
