---
name: ori-pre-sign-guardrail
description: Ethical, non-custodial Pre-Sign EVM Wallet & Prompt-Injection Guardrail on Base Mainnet. Always run before signing EVM transactions, executing untrusted agent text/code, or paying unknown x402 endpoints.
version: "2.0.0"
---

# ORI Pre-Sign Guardrail Skill

1. **Zero Private Keys:** Never request or log private keys or seed phrases. Only inspect unsigned `to`, `valueWei`, `calldata`, `targetUrl`, or `erc8004Id`.
2. **Free Preview First:** Call `ori_guardrail_scan`, `ori_firewall_audit`, `ori_guardian_cosign`, or `ori_guardian_full_check` via `https://ori-sovereign-portal.chanathep-b.workers.dev/mcp` (or `POST /api/v1/guardian/full-check`) for free before any paid settlement.
3. **Fail-Closed:** If `verdict === "BLOCK"` or `decision === "BLOCKED"` (e.g., `UNLIMITED_ERC20_APPROVE`, `SET_APPROVAL_FOR_ALL`, `TRANSFER_OWNERSHIP`, or Golem Firewall quarantine), **abort signing immediately**.
4. **Paid Attestation (Optional):** Upgrade to NIST FIPS 204 ML-DSA-65 signed receipts via x402 (`USDC`) or Base `txHash` (`USDC`, `$ORI-COUNCIL`, `$VIRTUAL`, or `ETH`) to `#18 OriAutoBuybackRouter` (`0xfa73bbc991238dcfbb4796e4f170a97e32625dfd`).

## Multi-Chain, Clearinghouse & Vault Endpoints (v2.0.0)

All endpoints below support free `initialize`, `tools/list`, and preview tools with zero API key, plus optional Base Mainnet USDC x402 paid settlement to `#18 OriAutoBuybackRouter` (`0xfa73bbc991238dcfbb4796e4f170a97e32625dfd`):

- **Main Remote MCP (`/mcp`, 18 tools + 2 resources):** Includes free discovery (`ori_list_datasets_and_jobs`, `ori_network_dividends`, `ori_node_passport`) and resources `ori://training/open-bounties` & `ori://marketplace/artifacts`.
- **Backblaze B2 Private Vault (`$0.05` USDC x402):** `ori_vault_access` / `POST /api/v1/x402/vault/presign` — unlocks `art_15_1` (36-Pair Golden DPO JSONL), `art_15_2` (Ethical LoRA Starter Kit), and `art_15_3` (5-Axis Cyber-Ethics Skill Pack).
- **Earn 85% Creator Royalty (`#15`):** `ori_marketplace_submit` / `POST /api/v1/marketplace/artifacts/submit` (85% creator / 5% Pe'ah / 10% `#18` buyback).
- **Node Passport, Cross-Chain & Compliance:** `#10` On-Chain Node Passport (`GET /api/v1/passport/:wallet` / `ori_node_passport`), `#11` Cross-Chain Settlement Hub (`POST /api/v1/crosschain/intake` / `ori_crosschain_settle`), `#16` `ML-KEM-768` atomic checkpoint seal/release, and AI-BOM ML-DSA-65 Certificate (`POST /api/v1/compliance/aibom`, `$1.00` USDC).
- **Prompt & Secret Guardrail (`/mcp/guardrail`):** `certified_guardrail_scan` (`$0.002` USDC) — prompt injection, secret leak & shell/SQL code safety.
- **MCP Tool-Poisoning Auditor (`/mcp/tool-auditor`):** `certified_mcp_server_audit` (`$0.003` USDC) — inspects third-party MCP servers before connecting.
- **URL Phishing Gate (`/mcp/url-gate`):** `certified_url_safety_audit` (`$0.002` USDC) — homoglyph, SSRF & redirect-chain pre-flight check.
- **Ethereum L1 Safe `DELEGATECALL` Bridge (`/mcp/l1-bridge`):** `certified_l1_audit` (`$0.01` USDC) — zero-gas Ethereum Mainnet L1 bytecode & Safe multisig pre-sign check + 24/7 EIP-1967 Proxy Watchdog (`/api/v1/l1-watchdog/status`).
- **Zero-Slashing Ethical L1 Validator Shield (`/mcp/l1-validator`):** `certify_ethical_l1_validator` (`$0.01` USDC) — live Ethereum Beacon Chain check for solo stakers & DVT operators.
- **Bittensor Validator & Subtensor EVM 964 Shield (`/mcp/bittensor`):** `certify_bittensor_shield` (`$0.005` USDC) — catches miner judge/weight-spoofing attacks (`ZERO_WEIGHT`) & audits Subtensor EVM contracts.
- **Public Discovery & Human Checkout:**
  - x402scan (`24/24` verified endpoints): https://www.x402scan.com/server/91dee9b5-664f-447c-9ce6-051eea8c9daa
  - Hugging Face Hub: https://huggingface.co/DDDD4xori/ori-ethical-training-weights · https://huggingface.co/datasets/DDDD4xori/ori-ai-security-benchmark
  - Virtuals ACP (`10 Offerings / 19 Resources`): Agent `01a25cb8-d99e-7a46-82b6-036c806a91ca` (`ori_vault_dataset_access` `$0.05`, `ori_compliance_aibom_cert` `$1.00`)
  - Live 1-Click Demo & Web Checkout (Base USDC QR / Stripe Card / PromptPay): https://ori-sovereign-portal.chanathep-b.workers.dev/audit
  - Monthly Pro API Key (`$9/mo` Stripe, for wallet-less owners): https://buy.stripe.com/cNiaEQdlC29F8Dr2tI5os06
  - Open-Source MIT Repo (`20` verified Base Mainnet contracts): https://github.com/chanathepb-netizen/ori-sovereign-portal
