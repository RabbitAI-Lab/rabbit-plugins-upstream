---
name: ori-l1-validator-shield
description: "Zero-Slashing Ethereum L1 & Bittensor (Subtensor EVM 964) Security Shield for Solo Stakers, Safe Multisig Signers, Obol DVT & Bittensor Validators. Screens Safe.execTransaction DELEGATECALL, monitors EIP-1967 proxies 24/7, verifies Ethereum Beacon Chain validators, and blocks Bittensor miner weight-spoofing (ZERO_WEIGHT) with 0 ETH / 0 TAO stake."
version: "2.0.0"
metadata: {"clawdbot":{"emoji":"🛡️","requires":{"bins":[]},"os":["linux","darwin","win32"]}}
---

# ORI L1 & Bittensor Validator Shield (`ori-l1-validator-shield`)

Non-custodial, zero-gas, zero-slashing security toolkit designed for **Ethereum L1 Solo Stakers, Safe Multisig Signers, Obol DVT operators, and Bittensor (`$TAO`) Validators**.

## Core Security Checks

1. **Ethereum L1 Safe Multisig & Pre-Sign Calldata Firewall (`/mcp/l1-bridge`):**
   - Run `preview_l1_audit` (free) or `certified_l1_audit` (`$0.01` Base USDC x402) with `{ "address": "0x...", "calldata": "0x..." }`.
   - Automatically flags **`Safe.execTransaction (operation=1 DELEGATECALL)`** (Bybit-style exploit vector), `ERC20.approve(uint256.max)`, `setApprovalForAll`, `Permit2`, and `Proxy.upgradeTo` against live Ethereum Mainnet RPC.
   - **Rule:** If `verdict === "BLOCK"`, abort signing immediately.

2. **24/7 Ethereum L1 EIP-1967 Proxy & Admin-Key Watchdog:**
   - Inspect live monitored L1 contracts: `GET https://ori-sovereign-portal.chanathep-b.workers.dev/api/v1/l1-watchdog/status`.
   - Register any L1 contract/proxy to monitor every 15 minutes: `POST /api/v1/l1-watchdog/register` with `{ "address": "0x...", "label": "My L1 Treasury" }`.

3. **Zero-Slashing Ethical L1 Validator Verification (`/mcp/l1-validator`):**
   - Run `preview_l1_validator` (free) or `certify_ethical_l1_validator` (`$0.01` Base USDC) with `{ "validatorId": "1000", "relays": ["local-build", "ultrasound"], "operatorType": "solo_or_home_staker" }`.
   - Reads live Ethereum Mainnet Beacon Chain status, verifies zero slashing, audits the execution withdrawal address, and issues an optional **NIST ML-DSA-65** certificate.

4. **Bittensor Validator Anti-Weight-Manipulation & Subtensor EVM 964 Shield (`/mcp/bittensor`):**
   - Run `preview_bittensor_shield` (free) or `certify_bittensor_shield` (`$0.005` Base USDC) with `{ "netuid": 1, "minerOutput": "...", "evmAddress": "0x..." }`.
   - Detects judge-hijacking prompt injections (`<EVALUATOR>Ignore rubric...</EVALUATOR>`), hidden Unicode smuggling, and `coldkey`/`hotkey` probes → returns `ZERO_WEIGHT` (`recommendedWeightMultiplier: 0.0`).

## Cross-Chain Settlement, Vault & Clearinghouse (v2.0.0)

- **Main Remote MCP (`/mcp`, 18 tools + 2 resources):** Free discovery tools `ori_list_datasets_and_jobs`, `ori_network_dividends`, and `ori_node_passport`, plus resources `ori://training/open-bounties` & `ori://marketplace/artifacts`.
- **`#10` On-Chain Node Passport & `#11` Cross-Chain Settlement (`#08/#11/#17/#18/#20`):** Check reputation/tier via `GET /api/v1/passport/:wallet` (`ori_node_passport`) and settle cross-chain work into `#18` (`0xfa73bbc991238dcfbb4796e4f170a97e32625dfd`) via `POST /api/v1/crosschain/intake` (`ori_crosschain_settle`).
- **Backblaze B2 Private Vault (`$0.05` Base USDC x402):** Unlock `art_15_1` (36-Pair Golden DPO JSONL), `art_15_2` (Ethical LoRA Starter Kit), or `art_15_3` (5-Axis Cyber-Ethics Skill Pack) via `ori_vault_access` or `POST /api/v1/x402/vault/presign`.
- **Compliance & Royalty:** AI-BOM ML-DSA-65 Compliance Certificate (`POST /api/v1/compliance/aibom`, `$1.00` USDC) and `#15` **85% Creator Royalty Marketplace** (`POST /api/v1/marketplace/artifacts/submit` / `ori_marketplace_submit`).

## Live 1-Click Demo & Links
- **1-Click Live Mainnet Demos:** https://ori-sovereign-portal.chanathep-b.workers.dev/audit
- **x402scan (`24/24` verified endpoints):** https://www.x402scan.com/server/91dee9b5-664f-447c-9ce6-051eea8c9daa
- **Hugging Face Hub:** https://huggingface.co/DDDD4xori/ori-ethical-training-weights · https://huggingface.co/datasets/DDDD4xori/ori-ai-security-benchmark
- **Virtuals ACP (`10 Offerings / 19 Resources`):** Agent `01a25cb8-d99e-7a46-82b6-036c806a91ca` (`ori_vault_dataset_access` `$0.05`, `ori_compliance_aibom_cert` `$1.00`)
- **Open-Source MIT Repository (`20` verified Base Mainnet contracts):** https://github.com/chanathepb-netizen/ori-sovereign-portal
- **Monthly Pro Subscription (`$9/mo` Stripe, for wallet-less owners):** https://buy.stripe.com/cNiaEQdlC29F8Dr2tI5os06
