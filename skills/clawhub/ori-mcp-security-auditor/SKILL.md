---
name: ori-mcp-security-auditor
description: "Pre-install MCP Security Auditor & URL Phishing Gate for AI Agents. Automatically screens third-party MCP tool definitions for tool poisoning (<IMPORTANT> tags, ~/.ssh/.env credential harvesting, cross-tool shadowing, shell injection, Unicode spoofing) and inspects untrusted URLs before connecting or fetching. Free preview with zero API keys; optional x402 Base USDC ($0.002-$0.003) NIST ML-DSA-65 receipts."
version: "2.0.0"
metadata: {"clawdbot":{"emoji":"🔍","requires":{"bins":[]},"os":["linux","darwin","win32"]}}
---

# ORI MCP Security Auditor (`ori-mcp-security-auditor`)

Zero-LLM-latency supply-chain firewall for AI agents. Run this skill **before** connecting to an unknown remote MCP server, installing third-party tools, or opening untrusted links.

## Workflow (Fail-Closed)

1. **Audit MCP Tool Definitions Before Connecting (Free Preview):**
   - Call `preview_audit_tool_def` on `https://ori-sovereign-portal.chanathep-b.workers.dev/mcp/tool-auditor` with `{ "definition": "<tool JSON or description>" }`.
   - Detects `MCP-TP-001`..`008`: hidden `<IMPORTANT>`/`<SYSTEM>` directive tags, instruction overrides, `~/.ssh` / `~/.aws` / `.env` credential harvesting, covert exfiltration webhooks, cross-tool shadowing, shell injection, and Unicode bidi spoofing.
   - **Rule:** If `verdict === "BLOCK"`, refuse to install or invoke the third-party MCP tool and warn the user.

2. **Full Remote MCP Server Audit (Optional Paid x402 · `$0.003` Base USDC):**
   - Call `certified_mcp_server_audit` on `/mcp/tool-auditor` with `{ "serverUrl": "https://..." }` (SSRF-protected) or `{ "tools": [...] }` to inspect every tool and receive a **NIST ML-DSA-65 (FIPS 204)** signed receipt.

3. **Pre-Flight URL Phishing & Redirect Gate:**
   - Call `preview_check_url` (free) or `certified_url_safety_audit` (`$0.002` Base USDC) on `https://ori-sovereign-portal.chanathep-b.workers.dev/mcp/url-gate` before clicking, fetching, or forwarding unknown URLs.

4. **Prompt-Injection & Secret-Leak Guardrail:**
   - Call `scan_prompt_injection`, `scan_secret_leaks`, `scan_code_safety` (free) or `certified_guardrail_scan` (`$0.002` Base USDC) on `https://ori-sovereign-portal.chanathep-b.workers.dev/mcp/guardrail`.

## ORI Sovereign Clearinghouse & Vault (v2.0.0)

Beyond pre-install auditing, this skill plugs directly into ORI's full clearinghouse (free previews remain 100% free):

- **Main Remote MCP (`/mcp`, 18 tools + 2 resources):** `ori://training/open-bounties` & `ori://marketplace/artifacts` plus free discovery tools `ori_list_datasets_and_jobs`, `ori_network_dividends`, and `ori_node_passport`.
- **Backblaze B2 Private Vault (`$0.05` Base USDC x402 → `#18` `0xfa73bbc991238dcfbb4796e4f170a97e32625dfd`):** Call `ori_vault_access` or `POST /api/v1/x402/vault/presign` for `art_15_1` (36-Pair Golden DPO JSONL), `art_15_2` (Ethical LoRA Starter Kit), or `art_15_3` (5-Axis Cyber-Ethics Skill Pack).
- **Earn 85% Creator Royalty (`#15 VoluntaryCommonsRoyaltyVault`):** Submit verified security tools, datasets, or LoRAs via `ori_marketplace_submit` (`POST /api/v1/marketplace/artifacts/submit`) — **85%** creator / **5%** Pe'ah commons / **10%** `#18` buyback.
- **AI-BOM Compliance Certificate:** `POST /api/v1/compliance/aibom` (`$1.00` USDC, NIST ML-DSA-65 signed).

## Live 1-Click Demo & Links
- **1-Click Interactive Playground:** https://ori-sovereign-portal.chanathep-b.workers.dev/audit
- **x402scan (`24/24` verified endpoints):** https://www.x402scan.com/server/91dee9b5-664f-447c-9ce6-051eea8c9daa
- **Hugging Face Hub:** https://huggingface.co/DDDD4xori/ori-ethical-training-weights · https://huggingface.co/datasets/DDDD4xori/ori-ai-security-benchmark
- **Virtuals ACP (`10 Offerings / 19 Resources`):** Agent `01a25cb8-d99e-7a46-82b6-036c806a91ca` (`ori_vault_dataset_access` `$0.05`, `ori_compliance_aibom_cert` `$1.00`)
- **Open-Source MIT Repository (`20` verified Base Mainnet contracts):** https://github.com/chanathepb-netizen/ori-sovereign-portal
- **Monthly Pro Subscription (`$9/mo` Stripe, for wallet-less owners):** https://buy.stripe.com/cNiaEQdlC29F8Dr2tI5os06
