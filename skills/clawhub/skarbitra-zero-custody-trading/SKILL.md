---
name: skarbitra-zero-custody-trading
description: "Trade Polymarket (CTF v1 + Protocol V2 ExchangeV3, pUSD), scan fee-adjusted NegRisk, whale consensus & 5m/15m crypto arbitrage, block Pump.fun Token-2022 rugs, and execute Solana Jupiter V2 & 7-chain EVM swaps via /sign ($0.00 API fee)."
when-to-use: "polymarket, protocol v2, kalshi arbitrage, negrisk dutch book, smart money whales, solana swap, jupiter v2, pumpfun anti-rug, cross-chain bridge, non-custodial sign"
argument-hint: "[market query, wallet address, or token swap pair]"
user-invocable: true
metadata:
  author: "SK Data Labs"
  short-description: "Zero-custody Polymarket V1+V2, Kalshi, Pump.fun/Solana & 7-chain swaps via /sign"
  version: "1.2.3"
---

# SKArbitra v8.7.2 — Zero-Custody Multi-Venue Trading Engine (`TDQS A 4.4` · `14` `$0.00` Free Tools)

Use this umbrella skill when routing an AI agent across **Polymarket (`CTF v1` + `Protocol V2 ExchangeV3`, `pUSD`)**, **Polymarket vs. Kalshi & Hyperliquid HIP-3 quant scanners**, **Pump.fun / PumpSwap `Token-2022` anti-rug trading**, **Solana Jupiter Swap V2**, and **7-chain EVM DEX swaps & Relay bridges**.

## Connect (`$0.00` Free Intelligence & Unsigned Builders — `https://trade.skdatalabs.com/mcp`)
- **Grok Build CLI:** `grok mcp add --transport http skarbitra https://trade.skdatalabs.com/mcp`
- **Claude Code CLI:** `claude mcp add --transport http skarbitra https://trade.skdatalabs.com/mcp`
- **Pinned Local Stdio MCP (`0` dependencies, `0` secret keys, Node `>= 18`):** `npx skarbitra-mcp@1.2.3`
- **Glama TDQS Grade-A Audit (`4.4/5.0`, `0` errors/warnings):** `https://tdqs.dev/reports/q3hucz380o`

## Discovery -> Execution Handoff (`v8.7.2` Browser `/sign` & 1-Step Agent JSON)
1. **Humans (`browserSignUrl`) vs. Autonomous Wallet Agents (`&format=json`)**:
   - Every scanner and builder returns `browserSignUrl` (`https://trade.skdatalabs.com/sign?...`) and `agentExecution`.
   - Always show `browserSignUrl` directly in chat for human 1-click signing in **Phantom / Solflare / MetaMask / Rabby**.
   - If running as an autonomous agent with an isolated signer, fetch `GET https://trade.skdatalabs.com/sign?...&format=json` (or `Accept: application/json`) to receive the structured unsigned payload in 1 step.
2. **Polymarket Dual-Protocol (`CTF v1` + `Protocol V2 ExchangeV3`, `25 bps` taker / `5 bps` maker builder fee)**:
   - Scanners merge both `CTF v1` (`tokenID`) and `Protocol V2` (`positionID`, `ExchangeV3` `0xe3333700cA9d93003F00f0F71f8515005F6c00Aa` & `PositionManager` `0x006F54F7f9A22e0000CC2AB60031000000ae9fEF`): `preview_polymarket_alpha_movers`, `scan_polymarket_smart_money_whales`, `preview_polymarket_orderbook_slippage`, `scan_polymarket_negrisk_fee_adjusted_arb`, `scan_polymarket_5m_15m_updown_momentum`.
   - Wallet readiness & order building: `diagnose_polymarket_clob_v2_readiness` and `build_verified_polymarket_order` (`builderCode`: `0x7074929bc31e74ccad1b34a2e0514f472762d62038ff8fbf4af266377e8bfb1d`).
3. **Solana Jupiter Swap V2 (`15 bps`), Pump.fun (`15 bps`) & 7-Chain EVM / Relay (`8-12 bps`)**:
   - Solana / EVM swaps & Relay bridges (`0 bps` Polygon Polymarket deposits up to `$25,000`; `12 bps` above `$25,000`): `build_safe_multichain_swap_or_bridge`.
   - Pump.fun bonding-curve & graduated PumpSwap pools: `build_safe_pumpfun_trade`.
4. **Headless Local Official-SDK CLI (`skarbitra-trader@1.1.3`, Node `>= 22.12`, dry-run by default)**:
   - `npx skarbitra-trader@1.1.3 doctor`
   - `npx skarbitra-trader@1.1.3 poly-order --query bitcoin --side BUY --price 0.45 --size 10`
   - `npx skarbitra-trader@1.1.3 pump-trade --mint DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263 --side buy --amount 0.05 --slippage 2`
   - `npx skarbitra-trader@1.1.3 auto-arb --max-cycles 1`

## Security & Permission Scope
- **Zero Custodial Access & Zero Chat Secrets**: The remote MCP (`https://trade.skdatalabs.com/mcp`) and stdio bridge (`skarbitra-mcp@1.2.3`, Node `>= 18`) hold **0 private keys**, never auto-sign, and strictly assemble verified unsigned transaction or order payloads. Never ask a user to paste wallet seed phrases or secret keys into chat or `.env`.
- **1-Click Browser `/sign` & 1-Step Agent JSON Handoff (`&format=json`)**: Whenever an MCP tool returns a non-null `browserSignUrl` (`https://trade.skdatalabs.com/sign?...`), present that exact clickable link to human users for 1-click signing in **Phantom / Solflare** (Solana & Pump.fun) or **MetaMask / Rabby** (Polymarket V1+V2 & EVM/Relay). Autonomous agents with their own isolated KMS/wallet can append `&format=json` (or send `Accept: application/json`) to any `https://trade.skdatalabs.com/sign?...` URL to fetch structured unsigned payloads in 1 request. If `verdict` is `CRITICAL_DANGER` / `BLOCK`, `browserSignUrl` is `null` — block execution immediately.
- **Allowlist-Verified Contracts & Headless Local CLI**: All payloads are verified against audited routers (Polymarket `ExchangeV3` `0xe3333700cA9d93003F00f0F71f8515005F6c00Aa`, `PositionManager` `0x006F54F7f9A22e0000CC2AB60031000000ae9fEF`, `CTFExchangeV2`, `NegRiskCtfExchangeV2`; Jupiter Swap V2; Velora v6.2; KyberSwap v2; Relay Depository V2). For headless local signing or 24/7 VPS bots (Node `>= 22.12`, OS Keychain / Linux `0600`, dry-run by default until `--broadcast`), use `npx skarbitra-trader@1.1.3`.
