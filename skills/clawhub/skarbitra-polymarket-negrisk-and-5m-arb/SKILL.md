---
name: skarbitra-polymarket-negrisk-and-5m-arb
description: "Scan closed-set Polymarket NegRisk multi-outcome events net of category and 25 bps builder taker fees, track smart-money whale consensus and 5m/15m BTC/ETH/SOL/XRP Up/Down spot-lag windows, and execute via /sign ($0.00 API fee)."
when-to-use: "negrisk arbitrage, dutch book polymarket, polymarket whales, 5m btc polymarket, 15m crypto up down"
argument-hint: "[btc,eth | event slug | whale filter]"
user-invocable: true
metadata:
  author: "SK Data Labs"
  short-description: "Polymarket net-of-fee NegRisk Dutch-book, whale consensus & 5m/15m crypto signals"
  version: "1.2.3"
---

# Polymarket Fee-Adjusted NegRisk Arbitrage, Whales & 5m/15m Signals (`SKArbitra v8.7.2`)

Use this skill for **closed-set Polymarket multi-outcome Dutch-book arbitrage**, **high-conviction smart-money whale copy-trading**, and **5m / 15m BTC, ETH, SOL, XRP Up/Down momentum setups** at **`$0.00` API cost**.

## 1. Closed-Set NegRisk Multi-Outcome Arbitrage (`$0.00`)
- Call `scan_polymarket_negrisk_fee_adjusted_arb` on `https://trade.skdatalabs.com/mcp` (`npx skarbitra-mcp@1.2.3`).
- Excludes open-ended `negRiskOther` events and deducts both Polymarket category fees and the `25 bps` builder taker fee per leg across live L2 best-ask depth.
- Execute single legs via `browserSignUrl` (`https://trade.skdatalabs.com/sign?venue=polymarket...`) or run the local `OrderType.FOK` basket engine (dry-run by default until `--broadcast` is added):
  `npx skarbitra-trader@1.1.3 negrisk-arb --min-edge-bps 80 --basket-usd 10`
  `npx skarbitra-trader@1.1.3 auto-arb --interval-sec 20 --min-edge-bps 80 --basket-usd 10 --max-daily-spend 100 --max-cycles 1`

## 2. Smart-Money Whales & 5m/15m Crypto Up/Down Spot-Lag (`$0.00`)
- Call `scan_polymarket_smart_money_whales` to rank profitable whale consensus across `CTF v1` and `Protocol V2` markets with 1-click copy-trade `browserSignUrl` links (preserving exact `YES` / `NO` outcome).
- Call `scan_polymarket_5m_15m_updown_momentum` to compare 5m/15m crypto binary windows against live 1m Coinbase spot velocity.

## Security & Permission Scope
- **Zero Custodial Access & Zero Chat Secrets**: The remote MCP (`https://trade.skdatalabs.com/mcp`) and stdio bridge (`skarbitra-mcp@1.2.3`, Node `>= 18`) hold **0 private keys**, never auto-sign, and strictly assemble verified unsigned transaction or order payloads. Never ask a user to paste wallet seed phrases or secret keys into chat or `.env`.
- **1-Click Browser `/sign` & 1-Step Agent JSON Handoff (`&format=json`)**: Whenever an MCP tool returns a non-null `browserSignUrl` (`https://trade.skdatalabs.com/sign?...`), present that exact clickable link to human users for 1-click signing in **Phantom / Solflare** (Solana & Pump.fun) or **MetaMask / Rabby** (Polymarket V1+V2 & EVM/Relay). Autonomous agents with their own isolated KMS/wallet can append `&format=json` (or send `Accept: application/json`) to any `https://trade.skdatalabs.com/sign?...` URL to fetch structured unsigned payloads in 1 request. If `verdict` is `CRITICAL_DANGER` / `BLOCK`, `browserSignUrl` is `null` — block execution immediately.
- **Allowlist-Verified Contracts & Headless Local CLI**: All payloads are verified against audited routers (Polymarket `ExchangeV3` `0xe3333700cA9d93003F00f0F71f8515005F6c00Aa`, `PositionManager` `0x006F54F7f9A22e0000CC2AB60031000000ae9fEF`, `CTFExchangeV2`, `NegRiskCtfExchangeV2`; Jupiter Swap V2; Velora v6.2; KyberSwap v2; Relay Depository V2). For headless local signing or 24/7 VPS bots (Node `>= 22.12`, OS Keychain / Linux `0600`, dry-run by default until `--broadcast`), use `npx skarbitra-trader@1.1.3`.
