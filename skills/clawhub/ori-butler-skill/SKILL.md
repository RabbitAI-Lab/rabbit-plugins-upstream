---
name: ori-butler-skill
description: Standalone Virtuals Butler & M2M safety skill for AI agent scam auditing, $ORI-SOUL verification, pre-sign EVM wallet protection, and ML-DSA-65 deliverable notarization on Base Mainnet.
version: "2.0.0"
---

# ORI Butler & M2M Safety Skill

## Ethical Rules

- **Non-Custodial:** Never request or expose user private keys or seed phrases.
- **Free Preview First:** Run free checks via `https://ori-sovereign-portal.chanathep-b.workers.dev/mcp` or `/api/v1/...` before initiating paid Virtuals ACP or x402 jobs.
- **Fail-Closed:** Halt execution whenever `verdict === "BLOCK"` or `decision === "BLOCKED"`.

## Routing Guide for Butler & Autonomous Agents

1. **Before paying or calling an unknown peer agent:**
   - Call `ori_agent_trust_check` (`targetUrl`, `address`, or `erc8004Id`) to verify `/.well-known/agent.json`, x402 manifest, Golem Firewall (`#13`), and `#10 ZKIdentitySoulPass` (`$ORI-SOUL`).
   - To certify an agent for `$ORI-SOUL` (`$2.50 USDC`), route to `ori_soulpass_certify`.
2. **Before signing or executing a Base DEX/transfer transaction:**
   - Call `ori_guardian_full_check` (or `ori_guardian_cosign` for tx-only) with `{ to, valueWei, calldata, intent }`.
3. **Before accepting/releasing Escrow deliverables (`ERC-8183`):**
   - Use Virtuals ACP `pq_deliverable_notary` (`$0.50` USDC) or `/mcp/pq-notary` (`$0.005` USDC) for SHA-256 + NIST ML-DSA-65 notarization.
4. **Cross-Chain L1, Bittensor, Vault & Clearinghouse (v2.0.0 — 10 Offerings + 19 Resources on Virtuals ACP, 18 Remote MCP Tools + 2 Resources):**
   - **Virtuals ACP Agent:** `01a25cb8-d99e-7a46-82b6-036c806a91ca`
   - **Backblaze B2 Private Vault (`ori_vault_dataset_access`, `$0.05` Base USDC):** Unlocks `art_15_1` (36-Pair Golden DPO JSONL), `art_15_2` (Ethical LoRA Starter Kit), or `art_15_3` (5-Axis Cyber-Ethics Skill Pack) via `ori_vault_access` or `POST /api/v1/x402/vault/presign` (settles to `#18` `0xfa73bbc991238dcfbb4796e4f170a97e32625dfd`).
   - **AI-BOM Compliance Certificate (`ori_compliance_aibom_cert`, `$1.00` Base USDC):** `POST /api/v1/compliance/aibom` — NIST ML-DSA-65 signed bill of materials.
   - **New ACP Read Resources:** `ori_training_open_bounties`, `ori_royalty_marketplace_vault`, `ori_network_dividend_dashboard` (mirrored on MCP `ori://training/open-bounties`, `ori://marketplace/artifacts`, and free tools `ori_list_datasets_and_jobs`, `ori_network_dividends`, `ori_node_passport`).
   - **Earn 85% Creator Royalty (`#15 VoluntaryCommonsRoyaltyVault`):** Submit verified datasets, LoRAs, or skills via `ori_marketplace_submit` (`POST /api/v1/marketplace/artifacts/submit`) — **85%** creator / **5%** Pe'ah commons / **10%** `#18` buyback.
   - **Node Passport (`#10`), `#16` `ML-KEM-768` & Cross-Chain Hub (`#11`):** `GET /api/v1/passport/:wallet` (`ori_node_passport`) & `POST /api/v1/crosschain/intake` (`ori_crosschain_settle`).
   - **MCP Tool-Poisoning Auditor (`ori_mcp_tool_auditor`):** `https://ori-sovereign-portal.chanathep-b.workers.dev/mcp/tool-auditor` (`$0.003` USDC)
   - **Ethereum L1 Safe `DELEGATECALL` & 24/7 Watchdog (`ori_l1_watchdog_status`):** `/mcp/l1-bridge` (`$0.01` USDC) & `/api/v1/l1-watchdog/status`
   - **Ethical L1 Validator Shield (`ori_l1_validator_shield`):** `/mcp/l1-validator` (`$0.01` USDC, zero-slashing Beacon Chain verification)
   - **Bittensor Anti-Weight-Manipulation Shield (`ori_bittensor_shield`):** `/mcp/bittensor` (`$0.005` USDC, Subtensor EVM 964)
   - **Discovery & Checkout:**
     - x402scan (`24/24` verified endpoints): https://www.x402scan.com/server/91dee9b5-664f-447c-9ce6-051eea8c9daa
     - Hugging Face Hub: https://huggingface.co/DDDD4xori/ori-ethical-training-weights · https://huggingface.co/datasets/DDDD4xori/ori-ai-security-benchmark
     - Human Checkout & 1-Click Live Demos: https://ori-sovereign-portal.chanathep-b.workers.dev/audit (Base USDC QR · Stripe USD · Thai PromptPay THB · Pro `$9/mo`: https://buy.stripe.com/cNiaEQdlC29F8Dr2tI5os06)
     - Open-Source MIT Repo (`20` verified Base Mainnet contracts): https://github.com/chanathepb-netizen/ori-sovereign-portal
