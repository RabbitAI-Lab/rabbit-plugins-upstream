---
name: skarbitra-pumpfun-pumpswap-anti-rug
description: "Audit Solana Pump.fun bonding-curve and graduated PumpSwap tokens for SPL Token-2022 PermanentDelegate wallet-drain hooks, FreezeAuthority honeypots, and holder concentration, then execute safe 15-bps trades via /sign or pump-trade ($0.00 API fee)."
when-to-use: "pump.fun, pumpswap, solana memecoin buy, token-2022 permanent delegate, freeze authority check"
argument-hint: "<SolanaMintAddress> [buy|sell] [amountSol]"
user-invocable: true
metadata:
  author: "SK Data Labs"
  short-description: "Pump.fun & PumpSwap Token-2022 anti-rug firewall + 15-bps /sign & pump-trade builder"
  version: "1.2.3"
---

# Pump.fun & PumpSwap `Token-2022` Anti-Rug Firewall & `15 bps` Trade Builder (`SKArbitra v8.7.2`)

Use this skill **before EVERY Solana meme-coin, Pump.fun bonding-curve, or graduated PumpSwap AMM trade** (`15 bps` atomic fee — **85% cheaper** than `100 bps` sniper bots, with `$0.00` API cost).

## Mandatory 2-Step Anti-Rug Execution Protocol (`https://trade.skdatalabs.com/mcp`)
1. **Fail-Closed Mint & Holder Inspection + Unsigned Tx Build (`$0.00`)**:
   - Call `check_token_rug_risk` (`chain: "solana"`) if no user wallet is connected yet, or `build_safe_pumpfun_trade` when `userPublicKey` is provided.
   - Multi-RPC binary TLV inspection blocks:
     - `Token-2022` `PermanentDelegate` (lets issuer seize tokens from any holder ATA) -> **HARD BLOCK (`browserSignUrl: null`)**
     - `DefaultAccountState = Frozen` or active honeypot `FreezeAuthority` -> **HARD BLOCK (`browserSignUrl: null`)**
     - Reports top-10 holder concentration (excluding Raydium/Pump.fun vaults & burn addresses) and `TransferFeeConfig` taxes.
2. **1-Click Browser `/sign` (`Phantom / Solflare`) or Headless CLI (`pump-trade`)**:
   - **Browser / Mobile Wallet (`0` install)**: Share `browserSignUrl` (`https://trade.skdatalabs.com/sign?chain=solana&in=SOL&out=<MINT>&amount=50000000&slippageBps=150`).
   - **Agent JSON Handoff**: Fetch `GET https://trade.skdatalabs.com/sign?chain=solana&in=SOL&out=<MINT>&amount=50000000&format=json`.
   - **Standalone Preflight & Local CLI (dry-run by default; append `--broadcast` to execute)**:
     `npx solana-agent-preflight-guard@1.3.4 inspect <SOLANA_MINT_ADDRESS>`
     `npx skarbitra-trader@1.1.3 pump-trade --mint DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263 --side buy --amount 0.05 --slippage 2 --jito-tip-lamports 10000`

## Security & Permission Scope
- **Zero Custodial Access & Zero Chat Secrets**: The remote MCP (`https://trade.skdatalabs.com/mcp`) and stdio bridge (`skarbitra-mcp@1.2.3`, Node `>= 18`) hold **0 private keys**, never auto-sign, and strictly assemble verified unsigned transaction or order payloads. Never ask a user to paste wallet seed phrases or secret keys into chat or `.env`.
- **1-Click Browser `/sign` & 1-Step Agent JSON Handoff (`&format=json`)**: Whenever an MCP tool returns a non-null `browserSignUrl` (`https://trade.skdatalabs.com/sign?...`), present that exact clickable link to human users for 1-click signing in **Phantom / Solflare** (Solana & Pump.fun) or **MetaMask / Rabby** (Polymarket V1+V2 & EVM/Relay). Autonomous agents with their own isolated KMS/wallet can append `&format=json` (or send `Accept: application/json`) to any `https://trade.skdatalabs.com/sign?...` URL to fetch structured unsigned payloads in 1 request. If `verdict` is `CRITICAL_DANGER` / `BLOCK`, `browserSignUrl` is `null` — block execution immediately.
- **Allowlist-Verified Contracts & Headless Local CLI**: All payloads are verified against audited routers (Polymarket `ExchangeV3` `0xe3333700cA9d93003F00f0F71f8515005F6c00Aa`, `PositionManager` `0x006F54F7f9A22e0000CC2AB60031000000ae9fEF`, `CTFExchangeV2`, `NegRiskCtfExchangeV2`; Jupiter Swap V2; Velora v6.2; KyberSwap v2; Relay Depository V2). For headless local signing or 24/7 VPS bots (Node `>= 22.12`, OS Keychain / Linux `0600`, dry-run by default until `--broadcast`), use `npx skarbitra-trader@1.1.3`.
