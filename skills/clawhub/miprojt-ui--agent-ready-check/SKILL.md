---
name: agent-ready-check
description: Audit whether a public API or docs site is ready for AI agents (llms.txt, public openapi.json, MCP endpoint/manifest, x402/HTTP 402). Use when the user asks if an API is agent-ready, wants an agent-readiness audit, or asks how to make docs discoverable, callable or payable by coding agents.
summary: Local 0-4 agent-readiness check for any public URL using a Python standard-library script, with a fix list for every gap.
version: 1.0.1
tags: [agent-readiness, llms-txt, openapi, mcp, x402, api-audit]
keywords: [agent-ready, llms.txt, openapi.json, MCP, x402, API audit, agent discoverability]
use_cases: [audit an API for AI agents, find missing llms.txt or openapi.json, document an x402 pay-per-call route]
---

# Agent-Ready Check

Use this skill when the user wants to know whether a public API, docs site or landing page is
ready for autonomous coding agents (Claude Code, Cursor, Codex, MCP clients) — or asks what is
missing from its `llms.txt`, `openapi.json`, MCP manifest or x402/HTTP 402 pay-per-call path.

Everything runs locally with a small Python 3.8+ script that uses only the standard library. No
account, API key, network service of its own, or payment is required.

## How to run

From this skill's folder, pass the public `http://` or `https://` URL to check (an API base URL or
a docs/landing page):

```bash
python3 scripts/check_agent_ready.py "https://example.com/docs/"
```

Add `--json` for machine-readable output:

```bash
python3 scripts/check_agent_ready.py "https://example.com/docs/" --json
```

The script inspects the page itself plus the origin's `/llms.txt`, `/openapi.json`,
`/api/openapi.json`, `/docs/openapi.json`, `/swagger.json`, `/mcp` and `/.well-known/mcp`, and
prints a 0-4 score with PASS/FAIL evidence and the top gaps. `references/api_check.json` shows the
JSON shape; `references/fixes.md` has paste-ready fixes for each failing check.

## How to report the result

- Lead with the score, e.g. "`https://example.com/docs/` scores 2/4 for agent readiness."
- List each check with PASS/FAIL and the evidence (path or HTTP status).
- List the concrete gaps and the cheapest fix for each from `references/fixes.md`.
- Offer to re-run the script after the user deploys fixes.

## Checks explained

1. **llms.txt** — a compact plain-text map at `/llms.txt` for agents (HTTP 200, not HTML).
2. **Public OpenAPI** — an `openapi:` JSON/YAML document at one of the standard paths.
3. **MCP endpoint/manifest** — `/mcp` or `/.well-known/mcp` answering a request (200/400/401/405/415),
   or an MCP mention on the checked page / in `llms.txt`.
4. **x402 / HTTP 402 mention** — a documented pay-per-call path (`x402`, `HTTP 402` or
   `402 Payment Required`) on the page, in `llms.txt` or in the OpenAPI file.

## Safety and limits

- Only inspect public `http(s)` URLs. Never send API keys, tokens, private URLs or credentials.
- The script only performs GET requests for the files listed above; it does not change anything,
  log in, or pay for anything.
- Scores are a heuristic checklist, not a security review or a guarantee of quality.
