---
name: skarbitra-evm-velora-kyberswap-relay-bridge
description: "Build allowlist-verified unsigned EVM swaps (Velora Augustus v6.2 & KyberSwap v2, 8 bps) and server-verified Relay Depository V2 cross-chain bridges (12 bps; 0 bps Polygon Polymarket deposits up to $25,000) across 7 EVM chains via /sign ($0.00 API fee)."
when-to-use: "base swap, arbitrum swap, polygon polymarket deposit bridge, cross-chain usdc bridge, evm dex swap, velora kyberswap relay"
argument-hint: "<originChain> [destinationChain] <tokenIn> <tokenOut> <amount>"
user-invocable: true
metadata:
  author: "SK Data Labs"
  short-description: "7-chain EVM 8-bps swaps & server-verified Relay bridges ($0 Polygon deposit <= $25k)"
  version: "1.2.3"
---

# 7-Chain EVM Allowlisted DEX Swaps (`8 bps`) & Relay Depository V2 Bridges (`SKArbitra v8.7.2`)

Use this skill to **swap tokens on Base, Arbitrum, Polygon, Ethereum, Optimism, BNB Chain, or Avalanche (`8 bps`)** or **bridge USDC / ETH across chains (`12 bps`; `0 bps` SKArbitra fee on Polygon Polymarket deposits up to `$25,000`, `12 bps` above `$25,000`)**.

## Cryptographic & Router Protections (`$0.00` MCP Tool on `https://trade.skdatalabs.com/mcp`)
- **No-User Preview Isolation**: Calls without `userAddress` return a live quote preview (`executable: false`, `unsignedTransaction: null`) and a ready `browserSignUrl` (`0` server wallet leak). Pass `userAddress: "0x..."` to build executable user-scoped calldata.
- **Hardcoded Bytecode & Signature Verification**: Verifies `Velora Augustus v6.2` (`0x6a000f20005980200259b80c5102003040001068`), `KyberSwap MetaAggregationRouterV2` (`0x6131b5fae19ea4f9d964eac0408e4408b66337b5`), and `RelayDepository` (`0x4cd00e387622c35bddb9b4c962c136462338bc31` + EIP-712 `orderId` & solver `0xf70da97812cb96acdf810712aa562db8dfa3dbef` signature).

## Execute in Browser (`/sign`) or Headless CLI (`relay-bridge`)
1. Call `build_safe_multichain_swap_or_bridge` on `https://trade.skdatalabs.com/mcp` and share `browserSignUrl` (`https://trade.skdatalabs.com/sign?...`) for MetaMask / Rabby / Coinbase Wallet signing (`bc_if0irxhl`).
2. Or run local CLI bridge preview (append `--broadcast` to execute; always pass `0x` ERC-20 token addresses):
   `npx skarbitra-trader@1.1.3 relay-bridge --from-chain 8453 --to-chain 137 --token-in 0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913 --amount 50000000 --poly-deposit`

## Security & Permission Scope
- **Zero Custodial Access & Zero Chat Secrets**: The remote MCP (`https://trade.skdatalabs.com/mcp`) and stdio bridge (`skarbitra-mcp@1.2.3`, Node `>= 18`) hold **0 private keys**, never auto-sign, and strictly assemble verified unsigned transaction or order payloads. Never ask a user to paste wallet seed phrases or secret keys into chat or `.env`.
- **1-Click Browser `/sign` & 1-Step Agent JSON Handoff (`&format=json`)**: Whenever an MCP tool returns a non-null `browserSignUrl` (`https://trade.skdatalabs.com/sign?...`), present that exact clickable link to human users for 1-click signing in **Phantom / Solflare** (Solana & Pump.fun) or **MetaMask / Rabby** (Polymarket V1+V2 & EVM/Relay). Autonomous agents with their own isolated KMS/wallet can append `&format=json` (or send `Accept: application/json`) to any `https://trade.skdatalabs.com/sign?...` URL to fetch structured unsigned payloads in 1 request. If `verdict` is `CRITICAL_DANGER` / `BLOCK`, `browserSignUrl` is `null` — block execution immediately.
- **Allowlist-Verified Contracts & Headless Local CLI**: All payloads are verified against audited routers (Polymarket `ExchangeV3` `0xe3333700cA9d93003F00f0F71f8515005F6c00Aa`, `PositionManager` `0x006F54F7f9A22e0000CC2AB60031000000ae9fEF`, `CTFExchangeV2`, `NegRiskCtfExchangeV2`; Jupiter Swap V2; Velora v6.2; KyberSwap v2; Relay Depository V2). For headless local signing or 24/7 VPS bots (Node `>= 22.12`, OS Keychain / Linux `0600`, dry-run by default until `--broadcast`), use `npx skarbitra-trader@1.1.3`.
