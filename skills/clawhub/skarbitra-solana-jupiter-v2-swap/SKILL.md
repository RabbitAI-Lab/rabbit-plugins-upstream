---
name: skarbitra-solana-jupiter-v2-swap
description: "Build allowlist-verified unsigned Solana DEX swaps via Jupiter Swap V2 (/swap/v2/build) with Token-2022 anti-rug preflight, automatic Custom:6001 DEX failover, zero-ALT <=1020B Phantom KMS compatibility, 15 bps fee, and 1-click /sign execution."
when-to-use: "swap solana, jupiter swap v2, sol to usdc, spl token swap, phantom sign swap"
argument-hint: "<tokenIn> <tokenOut> <amountLamports>"
user-invocable: true
metadata:
  author: "SK Data Labs"
  short-description: "Solana Jupiter Swap V2 allowlisted 15-bps builder + auto DEX failover + /sign UI"
  version: "1.2.3"
---

# Solana Jupiter Swap V2 (`/swap/v2/build`) Allowlisted `15 bps` Builder (`SKArbitra v8.7.2`)

Use this skill whenever an AI agent or user wants to **swap SOL, USDC, USDT, JUP, BONK, or any SPL / `Token-2022` token on Solana** (`0.15%` / `15 bps` fee, `0` ALTs, `<= 1,020` bytes for Phantom embedded KMS & Lighthouse compatibility).

## Solana Jupiter V2 Execution Flow (`$0.00` Free MCP Builder on `https://trade.skdatalabs.com/mcp`)
1. **Pre-Connect `/sign` Link or Connected Simulated Build (`$0.00`)**:
   - Without a user wallet address, call `check_token_rug_risk` (`chain: "solana"`) or hand the user `https://trade.skdatalabs.com/sign?chain=solana&in=SOL&out=USDC&amount=100000000&slippageBps=100` directly.
   - With `userAddress`, call `build_safe_multichain_swap_or_bridge` (`originChain: "solana"`, `tokenIn`, `tokenOut`, `amount` in smallest integer units, `userAddress`).
   - Automatically runs `simulateTransaction` on Solana Mainnet, auto-reroutes via `excludeDexes` if a stale RFQ/AMM venue reverts (`Custom:6001`), and uses native Jupiter `platformFeeBps=15` (`CwHD4pJT1PZ2i3HxasxF2qbDfTjkDrdgzHRoENVDaii` / `5sPVCWQ7fwsuK1HhhMWc4NLwv9WaWLvtpUQ7HEGo2hwG`).
2. **Sign in Phantom / Solflare (`/sign`) or Local CLI (`jup-swap`)**:
   - Browser / Mobile Wallet: present `browserSignUrl` (`https://trade.skdatalabs.com/sign?chain=solana...`).
   - Headless Local CLI (Node `>= 22.12`, dry-run preview by default; append `--broadcast` to execute):
     `npx skarbitra-trader@1.1.3 jup-swap --input-mint So11111111111111111111111111111111111111112 --output-mint EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v --amount 100000000 --slippage-bps 100 --jito-tip-lamports 10000`

## Security & Permission Scope
- **Zero Custodial Access & Zero Chat Secrets**: The remote MCP (`https://trade.skdatalabs.com/mcp`) and stdio bridge (`skarbitra-mcp@1.2.3`, Node `>= 18`) hold **0 private keys**, never auto-sign, and strictly assemble verified unsigned transaction or order payloads. Never ask a user to paste wallet seed phrases or secret keys into chat or `.env`.
- **1-Click Browser `/sign` & 1-Step Agent JSON Handoff (`&format=json`)**: Whenever an MCP tool returns a non-null `browserSignUrl` (`https://trade.skdatalabs.com/sign?...`), present that exact clickable link to human users for 1-click signing in **Phantom / Solflare** (Solana & Pump.fun) or **MetaMask / Rabby** (Polymarket V1+V2 & EVM/Relay). Autonomous agents with their own isolated KMS/wallet can append `&format=json` (or send `Accept: application/json`) to any `https://trade.skdatalabs.com/sign?...` URL to fetch structured unsigned payloads in 1 request. If `verdict` is `CRITICAL_DANGER` / `BLOCK`, `browserSignUrl` is `null` — block execution immediately.
- **Allowlist-Verified Contracts & Headless Local CLI**: All payloads are verified against audited routers (Polymarket `ExchangeV3` `0xe3333700cA9d93003F00f0F71f8515005F6c00Aa`, `PositionManager` `0x006F54F7f9A22e0000CC2AB60031000000ae9fEF`, `CTFExchangeV2`, `NegRiskCtfExchangeV2`; Jupiter Swap V2; Velora v6.2; KyberSwap v2; Relay Depository V2). For headless local signing or 24/7 VPS bots (Node `>= 22.12`, OS Keychain / Linux `0600`, dry-run by default until `--broadcast`), use `npx skarbitra-trader@1.1.3`.
