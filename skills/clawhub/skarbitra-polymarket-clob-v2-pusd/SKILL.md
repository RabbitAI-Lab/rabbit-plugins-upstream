---
name: skarbitra-polymarket-clob-v2-pusd
description: "Discover live Polymarket CTF v1 and Protocol V2 (ExchangeV3) markets, auto-discover EOA/Proxy/Gnosis Safe funders, audit pUSD and ERC-20/ERC-1155 approvals, bridge Polygon collateral ($0 fee up to $25,000), and build unsigned orders ($0.00 API fee)."
when-to-use: "polymarket order, protocol v2 positionid, exchangev3, pusd collateral, clob v2 readiness, polygon approvals, fund polymarket wallet"
argument-hint: "[market query or 0xPolygonWalletAddress]"
user-invocable: true
metadata:
  author: "SK Data Labs"
  short-description: "Polymarket CTF v1 + Protocol V2 (ExchangeV3) doctor, $0 deposit bridge & order builder"
  version: "1.2.3"
---

# Polymarket Dual-Protocol (`CTF v1` + `Protocol V2 ExchangeV3`, `pUSD`) Playbook (`SKArbitra v8.7.2`)

Use this skill whenever a trader or AI agent wants to **trade any Polymarket market (legacy `CTF v1` or new `Protocol V2`)**, **diagnose why a Polymarket order failed**, **auto-discover a Gnosis Safe / Proxy wallet**, or **bridge funds from Base/Arbitrum/Solana into Polygon `USDC.e` / `pUSD`**.

## Step-by-Step Dual-Protocol Polymarket Flow (`$0.00` MCP Tools on `https://trade.skdatalabs.com/mcp`)
1. **Discover Merged `CTF v1` + `Protocol V2` Markets & L2 Slippage (`$0.00`)**:
   - Call `preview_polymarket_alpha_movers` or `scan_polymarket_smart_money_whales` (concurrently merges `CTF v1` `clobTokenIds` and `Protocol V2` `positionIds`), then `preview_polymarket_orderbook_slippage` for `$500` / `$2,500` L2 VWAP fill simulation.
2. **Audit Polygon Wallet & Approvals (`$0.00`)**:
   - Call `diagnose_polymarket_clob_v2_readiness` with `walletAddress: "0x..."` (or `GET https://trade.skdatalabs.com/v1/polymarket/discover-wallet?eoa=0x...` to auto-discover `Direct EOA (0)`, `Poly Proxy (1)`, or `Gnosis Safe (2)`).
   - If unfunded on Polygon, use `build_safe_multichain_swap_or_bridge` (`destinationChain: "polygon"`) or `https://trade.skdatalabs.com/sign?chain=base&toChain=polygon&in=USDC&out=USDC.E&amount=50000000&slippageBps=50` (**`0 bps` SKArbitra bridge fee up to `$25,000`**; `12 bps` above `$25,000`).
3. **Build Unsigned `CTF v1` (`tokenID`) or `Protocol V2` (`positionID`) Order (`$0.00` API Fee)**:
   - Call `build_verified_polymarket_order` (`query`, `side: "BUY" | "SELL"`, `size`, optional `price`). Automatically emits strict `positionID`-only payloads (`ExchangeV3` `0xe3333700cA9d93003F00f0F71f8515005F6c00Aa`, EIP-712 domain `"3"`, `PositionManager` `0x006F54F7f9A22e0000CC2AB60031000000ae9fEF`) for Protocol V2 markets and `tokenID` payloads (`CTFExchangeV2` / `NegRiskCtfExchangeV2`) for CTF v1 markets (`25 bps` taker / `5 bps` maker builder attribution `0x7074929bc31e74ccad1b34a2e0514f472762d62038ff8fbf4af266377e8bfb1d`).
4. **Sign in Browser (`/sign`) or Headless CLI (`skarbitra-trader@1.1.3`)**:
   - Browser (`MetaMask / Rabby`, includes 1-click `USDC.e -> pUSD` wrap & V1/V2 approvals): share `browserSignUrl` (`https://trade.skdatalabs.com/sign?venue=polymarket...`).
   - Local CLI (Node `>= 22.12`, dry-run preview by default; append `--broadcast` to execute):
     `npx skarbitra-trader@1.1.3 doctor`
     `npx skarbitra-trader@1.1.3 poly-onboard`
     `npx skarbitra-trader@1.1.3 poly-order --query bitcoin --side BUY --price 0.48 --size 25`

## Security & Permission Scope
- **Zero Custodial Access & Zero Chat Secrets**: The remote MCP (`https://trade.skdatalabs.com/mcp`) and stdio bridge (`skarbitra-mcp@1.2.3`, Node `>= 18`) hold **0 private keys**, never auto-sign, and strictly assemble verified unsigned transaction or order payloads. Never ask a user to paste wallet seed phrases or secret keys into chat or `.env`.
- **1-Click Browser `/sign` & 1-Step Agent JSON Handoff (`&format=json`)**: Whenever an MCP tool returns a non-null `browserSignUrl` (`https://trade.skdatalabs.com/sign?...`), present that exact clickable link to human users for 1-click signing in **Phantom / Solflare** (Solana & Pump.fun) or **MetaMask / Rabby** (Polymarket V1+V2 & EVM/Relay). Autonomous agents with their own isolated KMS/wallet can append `&format=json` (or send `Accept: application/json`) to any `https://trade.skdatalabs.com/sign?...` URL to fetch structured unsigned payloads in 1 request. If `verdict` is `CRITICAL_DANGER` / `BLOCK`, `browserSignUrl` is `null` — block execution immediately.
- **Allowlist-Verified Contracts & Headless Local CLI**: All payloads are verified against audited routers (Polymarket `ExchangeV3` `0xe3333700cA9d93003F00f0F71f8515005F6c00Aa`, `PositionManager` `0x006F54F7f9A22e0000CC2AB60031000000ae9fEF`, `CTFExchangeV2`, `NegRiskCtfExchangeV2`; Jupiter Swap V2; Velora v6.2; KyberSwap v2; Relay Depository V2). For headless local signing or 24/7 VPS bots (Node `>= 22.12`, OS Keychain / Linux `0600`, dry-run by default until `--broadcast`), use `npx skarbitra-trader@1.1.3`.
