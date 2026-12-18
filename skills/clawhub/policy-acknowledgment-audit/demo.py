#!/usr/bin/env python3
"""Offline demo: claimed-vs-observed screen for policy acknowledgment coverage."""
import json
claims = [{"claim": "complete", "evidence": True},
          {"claim": "reviewed", "evidence": False}]
unsupported = [c["claim"] for c in claims if not c["evidence"]]
print(json.dumps({"instrument": "policy-acknowledgment-audit", "ceiling": "SCREENED",
  "unsupported_claims": unsupported,
  "verdict": "REVIEW" if unsupported else "SCREENED",
  "note": "claimed is never blended with verified"}, indent=2))
