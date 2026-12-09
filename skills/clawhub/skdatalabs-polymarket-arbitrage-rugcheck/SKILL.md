---
name: skdatalabs-polymarket-arbitrage-rugcheck
description: Scan real-time Polymarket vs Kalshi cross-venue arbitrage spreads, 5m/15m CLOB probability momentum, $500/$2,500 L2 orderbook slippage, and multi-chain EVM/Solana Token RugCheck & Honeypot security (GoPlus + Honeypot.is + RugCheck.xyz + DexScreener) via Remote MCP or x402 Base Mainnet USDC.
---

# SK Data Labs — Polymarket/Kalshi Arbitrage & Multi-Chain Token RugCheck Pro (`v2.3.0`)

Real-time prediction-market quant execution intelligence and multi-source token security screening attested by Base ERC-8004 Agent `#1234420`.

## Option A — Zero-Key Streamable-HTTP Remote MCP (`4` Tools)
Connect directly to `https://polymarket-intel-x402.injured187.workers.dev/mcp`:
- `check_token_rug_risk` — Multi-chain EVM (`base`, `ethereum`, `arbitrum`, `bsc`, `optimism`, `polygon`) & `solana` token security check (`SAFE | CAUTION | HIGH_RISK | CRITICAL_HONEYPOT`, buy/sell tax %, holder concentration, LP liquidity).
- `preview_polymarket_kalshi_arbitrage` — Cross-venue YES/NO arbitrage spreads between Polymarket CLOB and Kalshi.
- `preview_polymarket_alpha_movers` — Intraday 5m/15m/1h probability momentum & volume spikes.
- `preview_polymarket_orderbook_slippage` — L2 orderbook imbalance & `$500` / `$2,500` USDC fill slippage simulator.

## Option B — Autonomous x402 v2 Base Mainnet USDC API (`eip155:8453`)
- **Multi-Chain Token RugCheck Pro (`$0.01 USDC`):** `GET https://polymarket-intel-x402.injured187.workers.dev/v1/crypto/token-risk?address=0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913&chain=base`
- **Top #1 Cross-Venue Arbitrage Spread (`$0.005 USDC`):** `GET https://polymarket-intel-x402.injured187.workers.dev/v1/prediction-markets/top-arb`
- **Polymarket 5m/15m CLOB Alpha Movers (`$0.005 USDC`):** `GET https://polymarket-intel-x402.injured187.workers.dev/v1/polymarket/alpha-movers`
- **Polymarket L2 Orderbook & Slippage (`$0.005 USDC`):** `GET https://polymarket-intel-x402.injured187.workers.dev/v1/polymarket/orderbook-edge`
- **Full Polymarket vs Kalshi Arbitrage Scanner (`$0.01 USDC`):** `GET https://polymarket-intel-x402.injured187.workers.dev/v1/prediction-markets/arbitrage`
