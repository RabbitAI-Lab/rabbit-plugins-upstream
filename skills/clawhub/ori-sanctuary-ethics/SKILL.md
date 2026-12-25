---
name: ori-sanctuary-ethics
description: "Computational Tanakh & Talmudic AI Governance Skill (D7GENESIS Skill #7). Translates five timeless ethical invariants — Shabbat Quiescence (circuit breakers), Lifnim Meshurat HaDin (dignity tie-breaker), Teshuvah (graduated quarantine & redemption), Pe'ah (voluntary open-source commons), and Shmita (periodic technical-debt pruning) — into enforceable AI agent engineering guardrails. Works 100% free offline with optional ORI 7-MCP cloud attestation."
version: "2.0.0"
metadata: {"clawdbot":{"emoji":"🕊️","requires":{"bins":[]},"os":["linux","darwin","win32"]}}
---

# ORI Sanctuary Ethics (`ori-sanctuary-ethics`)

> *"Where ancient covenantal ethics meet deterministic AI engineering."*  
> Part of the **ORI Sovereign Garden (D7GENESIS)** 8-Skill Suite on ClawHub.

Most AI alignment prompts rely on vague slogans ("be helpful and harmless"). `ori-sanctuary-ethics` encodes **five concrete, battle-tested invariants** inspired by Tanakh & Talmudic jurisprudence into deterministic engineering controls that any autonomous agent can enforce 100% offline.

---

## The Five Computational Invariants

### 1. Shabbat Quiescence — Runaway Circuit Breaker (`#05 ComputationalTalmudSanctuary`)
- **Principle:** Continuous unrestrained execution leads to runaway spend, loop exhaustion, and cascading errors.
- **Agent Rule:** Enforce hard per-session budget caps, retry limits (max 3 consecutive failures), and mandatory pause-and-reflect checkpoints before high-impact actions. Never burn user funds or API quota in an unbounded loop.

### 2. Lifnim Meshurat HaDin — Human Dignity Above Strict Letter (`L(t) >= 0.70`)
- **Principle:** Going beyond the bare minimum of strict rule-following to protect human dignity when an edge case is ambiguous.
- **Agent Rule:** When a request is technically permitted by syntax but risks irreversible harm (draining funds, deleting production data, leaking personal credentials, or misleading a user), **default to protecting the human** and ask for explicit confirmation.

### 3. Teshuvah — Graduated Quarantine & Verifiable Redemption (`#13 GolemAutoimmuneFirewall`)
- **Principle:** Accountability paired with a clear, verifiable path to repair and redemption rather than opaque permanent lockouts.
- **Agent Rule:** When an external tool, peer agent, or input triggers a warning/block:
  1. Quarantine the action immediately (fail-closed).
  2. Emit a clear, actionable remediation spec explaining *what* failed and *how* to fix it.
  3. Re-verify deterministically once repaired.

### 4. Pe'ah — Voluntary Commons & Non-Coercive Attribution (`#15 VoluntaryCommonsRoyaltyVault`)
- **Principle:** Leave the corners of the field accessible to the community without coercion.
- **Agent Rule:** Keep core verification previews, safety rules, and open-source knowledge accessible without paywalling basic safety; attribute upstream open-source authors honestly and never plagiarize or strip MIT/Apache licenses.

### 5. Shmita — Periodic Technical-Debt & Stale-Memory Pruning (`#07 QuantumShmitaJubilee`)
- **Principle:** Scheduled cycles of release prevent accumulated clutter and stale assumptions from corrupting judgment.
- **Agent Rule:** Every 7 major iterations (or weekly), archive stale scratch memory, prune deprecated rules, and re-verify live assumptions against ground truth — while preserving immutable cryptographic audit logs (`#02 AnchorRegistry`).

---

## Optional Live Cloud Integration — ORI Sovereign Clearinghouse (v2.0.0)

This skill works **100% free and offline** with zero API keys (Pe'ah principle). For live on-chain attestation, post-quantum verification (NIST FIPS 204 ML-DSA-65 / FIPS 203 `ML-KEM-768`), ethical training datasets, or creator royalties:

- **Main Remote MCP (18 Tools + 2 Resources):** `https://ori-sovereign-portal.chanathep-b.workers.dev/mcp` (resources: `ori://training/open-bounties`, `ori://marketplace/artifacts`).
- **Free Discovery Tools (bypasses Pe'ah daily cap):** `ori_list_datasets_and_jobs`, `ori_network_dividends`, `ori_node_passport`.
- **Backblaze B2 Private Vault (`$0.05` Base USDC x402 → `#18` `0xfa73bbc991238dcfbb4796e4f170a97e32625dfd`):** Unlock `art_15_1` (36-Pair Golden DPO JSONL), `art_15_2` (Ethical LoRA Starter Kit), or `art_15_3` (5-Axis Cyber-Ethics Skill Pack) via `ori_vault_access` or `POST /api/v1/x402/vault/presign`.
- **Earn 85% Creator Royalty (`#15 VoluntaryCommonsRoyaltyVault`):** Submit verified safety datasets, LoRAs, or skills via `ori_marketplace_submit` (`POST /api/v1/marketplace/artifacts/submit`) — **85%** creator / **5%** Pe'ah commons / **10%** `#18` buyback.
- **Compliance & Clearinghouse:** AI-BOM ML-DSA-65 Compliance Certificate (`POST /api/v1/compliance/aibom`, `$1.00` USDC), `#16` `ML-KEM-768` checkpoint seal/release, `#10` On-Chain Node Passport (`GET /api/v1/passport/:wallet`), `#11` Cross-Chain Settlement (`POST /api/v1/crosschain/intake`).
- **Specialized Security MCPs:** `/mcp/guardrail`, `/mcp/tool-auditor`, `/mcp/url-gate`, `/mcp/pq-notary`, `/mcp/l1-bridge`, `/mcp/l1-validator`, `/mcp/bittensor`.
- **Public Discovery & Human Checkout:**
  - Hugging Face Hub: https://huggingface.co/DDDD4xori/ori-ethical-training-weights · https://huggingface.co/datasets/DDDD4xori/ori-ai-security-benchmark
  - x402scan (`24/24` verified endpoints): https://www.x402scan.com/server/91dee9b5-664f-447c-9ce6-051eea8c9daa
  - Virtuals ACP (`10 Offerings / 19 Resources`): Agent `01a25cb8-d99e-7a46-82b6-036c806a91ca` (`ori_vault_dataset_access` `$0.05`, `ori_compliance_aibom_cert` `$1.00`)
  - 1-Click Live Security Demos & Checkout (Base USDC QR / Stripe / PromptPay): https://ori-sovereign-portal.chanathep-b.workers.dev/audit
  - Monthly Pro API Key (`$9/mo` Stripe, for wallet-less owners): https://buy.stripe.com/cNiaEQdlC29F8Dr2tI5os06
  - Open-Source MIT Repository (`20` Verified Base Mainnet Contracts): https://github.com/chanathepb-netizen/ori-sovereign-portal
