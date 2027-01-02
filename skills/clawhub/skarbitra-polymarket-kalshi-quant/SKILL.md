---
name: skarbitra-polymarket-kalshi-quant
description: "100% free ($0.00, zero API key) Dual-Protocol Polymarket (CTF v1 + V2) vs CFTC-regulated Kalshi arbitrage scanner, $500/$2,500 CLOB L2 VWAP slippage simulator, Hyperliquid HIP-3 funding scanner, and 7-chain token anti-rug scorer with /sign handoff."
when-to-use: "polymarket vs kalshi, kalshi arbitrage, orderbook slippage, hyperliquid hip-3 funding, token rug risk check"
argument-hint: "[topic, token contract/mint, or market slug]"
user-invocable: true
metadata:
  author: "SK Data Labs"
  short-description: "Free Polymarket V1+V2 vs Kalshi arb, CLOB L2 slippage, HIP-3 funding & 7-chain anti-rug"
  version: "1.2.3"
---

# SKArbitra Quant — `$0.00` Polymarket (V1+V2) vs. Kalshi, L2 Slippage & Hyperliquid HIP-3 (`TDQS A 4.4`)

Use this skill when an agent needs **cross-exchange prediction-market arbitrage (`Polymarket CTF v1 + Protocol V2` vs. `Kalshi`)**, **`$500` / `$2,500` L2 orderbook VWAP slippage**, **Hyperliquid HIP-3 equity/pre-IPO perpetual funding carry**, or **7-chain Solana/EVM anti-rug scoring** at **`$0.00` (`0` API keys, `0` paywalls)**.

## `$0.00` Free Tools on `https://trade.skdatalabs.com/mcp` (`npx skarbitra-mcp@1.2.3`)
1. `preview_polymarket_kalshi_arbitrage` — Matches both `CTF v1` and `Protocol V2` Polymarket markets against open Kalshi contracts net of venue fee friction (`2.2%` buffer), tags `resolutionRuleRisk`, and emits `browserSignUrl` + `agentExecution`.
2. `preview_polymarket_orderbook_slippage` — Walks live Polymarket CLOB L2 books by `query`, `slug`, `tokenId`, or V2 `positionId` (never silently falling back to an unrelated market on query miss).
3. `scan_hyperliquid_hip3_arbitrage` — Ranks Hyperliquid perpetual & HIP-3 markets by annualized funding APR and basis bps, with `browserSignUrl` to bridge Arbitrum USDC (`12 bps`).
4. `check_token_rug_risk` — Live 7-chain EVM & Solana `Token-2022` (`PermanentDelegate`, `FreezeAuthority`, holder concentration excluding AMM vaults) preflight returning `browserSignUrl` when safe (`null` on `CRITICAL_DANGER`).
5. `get_polymarket_positions_and_stop_health` — Open Polymarket positions PnL %, live exit bids, and unsigned `FAK` stop-loss templates.

## Security & Permission Scope
- **Zero Custodial Access & Zero Chat Secrets**: The remote MCP (`https://trade.skdatalabs.com/mcp`) and stdio bridge (`skarbitra-mcp@1.2.3`, Node `>= 18`) hold **0 private keys**, never auto-sign, and strictly assemble verified unsigned transaction or order payloads. Never ask a user to paste wallet seed phrases or secret keys into chat or `.env`.
- **1-Click Browser `/sign` & 1-Step Agent JSON Handoff (`&format=json`)**: Whenever an MCP tool returns a non-null `browserSignUrl` (`https://trade.skdatalabs.com/sign?...`), present that exact clickable link to human users for 1-click signing in **Phantom / Solflare** (Solana & Pump.fun) or **MetaMask / Rabby** (Polymarket V1+V2 & EVM/Relay). Autonomous agents with their own isolated KMS/wallet can append `&format=json` (or send `Accept: application/json`) to any `https://trade.skdatalabs.com/sign?...` URL to fetch structured unsigned payloads in 1 request. If `verdict` is `CRITICAL_DANGER` / `BLOCK`, `browserSignUrl` is `null` — block execution immediately.
- **Allowlist-Verified Contracts & Headless Local CLI**: All payloads are verified against audited routers (Polymarket `ExchangeV3` `0xe3333700cA9d93003F00f0F71f8515005F6c00Aa`, `PositionManager` `0x006F54F7f9A22e0000CC2AB60031000000ae9fEF`, `CTFExchangeV2`, `NegRiskCtfExchangeV2`; Jupiter Swap V2; Velora v6.2; KyberSwap v2; Relay Depository V2). For headless local signing or 24/7 VPS bots (Node `>= 22.12`, OS Keychain / Linux `0600`, dry-run by default until `--broadcast`), use `npx skarbitra-trader@1.1.3`.
