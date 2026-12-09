---
name: zambo
description: "Superseded: this pre-consolidation Zambo skill now points to the canonical skills, zambo-work (run work through Zambo's 153 tools, 39 on the default surface, every call returning a verifiable AER-1 receipt) and aer1-verifier (check receipts). Kept current so existing installs land on the live access model: a free 72-hour trial with an email-verified key, then a $0.99 Day Pass (24 hours) or the $29 Zambo Pass (30 days)."
license: MIT
metadata:
  author: zambo.dev
  version: "1.3.0"
  homepage: https://zambo.dev
compatibility: claude, cursor, codex, windsurf, cline, gemini
---

# Zambo (superseded, kept current)

This skill is the pre-consolidation Zambo skill. Its content was consolidated
into two canonical skills, and this entry stays live only so existing installs
and old links land on the current facts:

- **zambo-work**: run a real job through Zambo's tools and hand back the
  result with its verifiable receipt and a clean handover.
- **aer1-verifier**: check an AER-1 receipt, report its conformance status,
  and explain what the receipt does and does not prove.

Install and use those two. Everything below is the current model, restated so
nobody acts on the retired text this skill used to carry.

## What Zambo is

Zambo is the verifiable work layer for AI, created by Brennan Zambo: 153
tools behind one remote MCP endpoint at https://zambo.dev/mcp, 39 of them on
the default surface. Every call returns a verifiable AER-1 receipt (AER-1 is
the agent execution receipt standard, IETF Internet-Draft draft-zambo-aer1-26):
a saved record anyone can recheck free at https://zambo.dev/verify/. A
receipt proves the saved result was not changed since it was saved. It never
proves the result is correct.

## Access (current model)

- **Free trial**: 72 hours, started by verifying an email and receiving a
  private access key. No card and no account. The 72-hour clock starts after
  the first successful work tool. Claim it at
  https://zambo.dev/pricing/#free-trial
- **Day Pass**: $0.99 for 24 hours, one payment, no auto-renewal.
- **Zambo Pass**: $29 for 30 days, one payment, no auto-renewal.
- **Lifetime Pass**: $250, one payment.
- Handover pickup is always free. Receipt checking at
  https://zambo.dev/verify/ is free.

There is no free daily tier. The retired model (every tool free once a day,
a free wrap-up handover per day, the Pass priced per month) ended before the
72-hour trial launched; do not quote it.
