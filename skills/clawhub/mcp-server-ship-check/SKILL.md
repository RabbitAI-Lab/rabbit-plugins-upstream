---
name: mcp-server-ship-check
description: Review MCP server release readiness using read-only evidence.
---

# MCP server ship check

Inspect authorized specifications, source and sanitized release evidence only. Do not invoke tools, publish packages, access credentials or make external calls. Mark unavailable evidence untested.

1. **Discovery and schemas.** Pass when tools/list can be inspected without an API key, exposes accurate names and descriptions, and does not leak secrets. Verify strict input schemas reject unknown fields and constrain types, sizes and required values; outputs and errors have documented shapes. Fail on hidden credential requirements for discovery or permissive unsafe inputs.
2. **Spend controls.** Pass when a shared daily ledger atomically reserves spend across processes before paid work, enforces a defined daily limit and day boundary, and reconciles failures and actual charges without double counting. Verify persistence, concurrency tests and behavior when the ledger is unavailable. Fail if per-process counters can race or failures bypass the cap. This check makes no paid calls.
3. **Packaging.** Pass when MCPB contents, manifest, declared runtime requirements and tool metadata match the reviewed release, and a clean installation and discovery have documented test results. Fail on missing dependencies, unexpected sensitive files or a mismatch between package and source revision.
4. **Registry and listing.** Pass when the Official Registry release plan identifies the namespace owner, uses the documented OIDC identity and trust configuration, and has evidence of a verified release where publication is claimed. Review Glama metadata for accurate capabilities, licensing, installation instructions and absence of secrets or unsupported claims. Fail on unverifiable ownership or misleading listing data. Do not claim certification.
5. **Decision.** Record revision, sanitized test results and unresolved issues. Pass only with evidence for every required item. Synthetic example: two processes each maintain their own daily counter. Fail because their combined spending can exceed the limit.
