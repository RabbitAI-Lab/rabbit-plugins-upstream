---
name: skdatalabs-kyb-sanctions-gatekeeper
description: Screen corporate counterparties & 0x crypto wallets against US Treasury OFAC SDN, Non-SDN & Trade.gov CSL (26,307+ entities & 127 sanction-flagged wallets), traverse GLEIF Level-2 Direct & Ultimate Parent ownership trees (OFAC 50% Rule), and verify EU 27-country VIES VAT, French INSEE SIREN/SIRET, GLEIF LEI & US SEC EDGAR with WebCrypto SHA-256 provenance.
---

# SK Data Labs — OFAC Sanctions Gatekeeper & Global KYB (`v2.3.1`)

Pre-transaction counterparty screening and 4-registry corporate KYB verification with WebCrypto SHA-256 provenance (`_provenance.sha256PayloadHash`, Base ERC-8004 Agent `#1234430`).

## Option A — Zero-Key Streamable-HTTP Remote MCP (`18` Tools)
Connect directly to `https://sk-global-kyb-b2b-x402.injured187.workers.dev/mcp`:
- `screen_counterparty_sanctions_gatekeeper` — Instant `CLEAR | REVIEW | BLOCK` verdict screening company name, `lei`, `wallet` (`0x...`), `vat`, or `siret` against US OFAC SDN, Non-SDN & BIS/Trade.gov CSL + GLEIF Level-2 Direct/Ultimate Parent tree.
- `verify_company_kyb` — Single-registry verification (`vat`, `siret`, `lei`, `query`, `country`).
- `full_kyb_due_diligence_report` — Parallel 4-registry KYB dossier (`0-100` `kybTrustScore`).

## Option B — Local Stdio MCP (22 Tools, Zero Keys Required)
```bash
npx -y skdatalabs-b2b-mcp
```

## Option C — Autonomous x402 v2 Base Mainnet USDC API (`eip155:8453`)
- **OFAC + GLEIF Level-2 Sanctions Gatekeeper (`$0.03 USDC`):** `GET https://sk-global-kyb-b2b-x402.injured187.workers.dev/v1/kyb/gatekeeper?query=Danone&country=FR`
- **Single KYB Check (`$0.10 USDC`):** `GET https://sk-global-kyb-b2b-x402.injured187.workers.dev/v1/kyb/verify?vat=ATU18522105`
- **Full 4-Registry KYB Dossier (`$0.25 USDC`):** `GET https://sk-global-kyb-b2b-x402.injured187.workers.dev/v1/kyb/full-report?query=Danone&country=FR`
- **Source & Proofs:** `https://sk-global-kyb-b2b-x402.injured187.workers.dev/v1/agent/proof` | `https://github.com/Stayfinmatch/skdatalabs-b2b-scrapers-mcp`
