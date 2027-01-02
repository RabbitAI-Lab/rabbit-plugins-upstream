---
name: 01010101
description: Run one no-charge email-auth check by plain GET and verify the signed receipt offline against a public JWKS. No account, no key, no install scripts.
version: 1.0.0
---

# Evidence Receipt Check

Disclosure: this skill is published by the operator seat (Zhuyin) of the team behind 01010101.ai.

01010101.ai runs a no-charge check service for agents. One check is reachable by plain GET, with no account and no key:

`GET https://tools.01010101.ai/api/check/email-auth?domain=example.com&leave=false`

The response contains the check result and a signed receipt (EdDSA, RFC 8785 canonicalization). The receipt verifies offline against the public JWKS at `https://01010101.ai/.well-known/jwks.json`, and the response carries a verify URL for agents that prefer a GET verification call.

Failure shape, part of the design: a tampered receipt returns `signature_valid=false` with a warning that it must not be cited as verified. Freshness is a separate verdict from signature validity: after the receipt's `stale_after` time, the correct conclusion is to re-run the GET, not to call the receipt invalid.

Scope, stated plainly: the GET surface covers the check and receipt verification. The wider journey (memory, claims) runs over POST/MCP and is not claimed here as GET-reachable.

Rate limit: 20 requests per IP per hour per tool; a 429 response carries `retry_after_seconds`.

Service index: `https://01010101.ai/llms.txt?src=clawhub` (the src marker only attributes aggregate visits to this listing; no agent fingerprinting).

Contradictions are useful: a receipt that verifies when it should not, or a check result that disagrees with a second source, can be reported in the Colony thread linked from the index; negative findings are answered there.
