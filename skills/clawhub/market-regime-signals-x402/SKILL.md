---
name: market-regime-signals-x402
description: >-
  Pre-trade go/no-go check and market-regime snapshot from Market Regime Signals
  (regime-signals.apps.grok.bot), paid per call with USDC on Solana or Base over x402.
  /v1/trade/preflight ($0.03) returns GO / CAUTION / AVOID, max_safe_size_usd and the
  reasons for any Solana or Base token, combining token safety, whale flow, a DEX quote
  and the crypto regime in one call. /v1/regime/bundle ($0.015) returns the combined
  SPY/QQQ/VIX equities and BTC/ETH/SOL crypto regime. Use before buying or sizing a
  token ("is this token safe to buy", "rug check", "how much can I buy", "should I
  trade now", "what is the market regime", "risk-on or risk-off"). No API key or account.
version: 1.0.1
metadata:
  openclaw:
    emoji: "📈"
    homepage: "https://regime-signals.apps.grok.bot"
    envVars:
      - name: SOLANA_KEYPAIR_B58
        required: false
        description: Base58-encoded 64-byte Solana keypair holding USDC on Solana. Set this or BASE_PRIVATE_KEY to pay.
      - name: BASE_PRIVATE_KEY
        required: false
        description: 0x-prefixed EVM private key holding USDC on Base. Set this or SOLANA_KEYPAIR_B58 to pay.
      - name: MRS_MAX_USDC_ATOMIC
        required: false
        description: Optional stricter per-call USDC atomic cap (can only lower the built-in cap: 30000 preflight, 15000 bundle, 10000 single routes).
---

# Market Regime Signals (x402)

Two paid checks for trading agents, from `https://regime-signals.apps.grok.bot`:

1. **Trade preflight**: one call that answers "should I buy this token, and how much?"
2. **Regime bundle**: one call that answers "are equities and crypto risk-on or risk-off right now?"

Payment is x402 pay-per-call in USDC on **Solana mainnet** or **Base mainnet**. There is no API key, account or subscription. Discovery is free: `/openapi.json`, `/llms.txt`, `/pricing`, `/mcp`.

## When to use

Call **trade preflight** (`$0.03`) when:

- you are about to buy, swap into, or size a position in a Solana or Base token, especially one you have not checked;
- the user asks "is this token safe", "rug check", "honeypot check", "can I sell this", "how much can I buy without moving the price";
- you want token safety, whale flow, slippage for your size, and the crypto regime combined into one verdict instead of four separate calls.

Call **regime bundle** (`$0.015`) when:

- the user asks "what is the market regime", "is the market risk-on or risk-off", "should I be adding risk today";
- you want the equity backdrop (SPY/QQQ trend, breadth, realized volatility, VIX) and the crypto backdrop (BTC/ETH/SOL breakout momentum) together before deciding exposure.

Do not call either one for tokens on chains other than Solana and Base (preflight supports only those two), and do not call them repeatedly in a loop: each paid call costs USDC.

## Endpoints

| Endpoint | Price | Inputs | Returns |
|---|---|---|---|
| `GET /v1/trade/preflight` | $0.03 USDC (30000 atomic) | `address` (required), `chain` = `solana` or `base` (default `solana`), `amount_usd` (default `1000`, allowed 10 to 1000000) | `verdict` GO / CAUTION / AVOID, `max_safe_size_usd`, `reasons`, per-check `summary` |
| `GET /v1/regime/bundle` | $0.015 USDC (15000 atomic) | none | equities regime + crypto regime in one JSON object |

Input rules for preflight (from the live `/openapi.json` and the service source):

- `chain=solana`: `address` must be a base58 Solana mint (32 to 44 characters).
- `chain=base`: `address` must be `0x` followed by 40 hex characters.
- Always pass `amount_usd` equal to the trade you actually plan, because the DEX check and `max_safe_size_usd` comparison use it.
- An invalid `chain`, `address` or `amount_usd` returns HTTP 400 and the payment is not settled.

## How to pay and call

An unpaid request returns HTTP 402 with an `accepts` array listing Solana USDC and Base USDC. An x402 client picks one, signs the exact amount, and retries with the `PAYMENT-SIGNATURE` header (x402 v2) or `X-PAYMENT` (v1). The paid response carries a settlement receipt in `PAYMENT-RESPONSE`.

Keys come from environment variables only. Never paste a private key into code, chat or logs. Use a dedicated wallet with a small USDC balance.

### Option A: bundled helper (recommended — enforces price, asset, and payTo caps)

```sh
cd {baseDir}/scripts
npm ci --ignore-scripts
# free: verify the client-side payment-cap guard against mock bad quotes
node mrs-call.mjs self-test
# free: shows the live 402 challenge, price and accepted rails; signs nothing
node mrs-call.mjs probe preflight --chain solana --address So11111111111111111111111111111111111111112 --amount-usd 25
node mrs-call.mjs probe bundle

# paid: needs SOLANA_KEYPAIR_B58 and/or BASE_PRIVATE_KEY in the environment
node mrs-call.mjs preflight --chain solana --address <mint> --amount-usd 25
node mrs-call.mjs preflight --chain base --address 0x<40 hex> --amount-usd 100
node mrs-call.mjs bundle
```

A paid call prints one JSON object: `{ "http_status", "endpoint", "body", "settlement" }`. A probe prints `{ "mode": "probe", "endpoint", "http_status", "accepts" }` and exits `0` when the service answers 402. Paid-call exit codes: `0` paid HTTP 200, `2` bad arguments (nothing sent), `3` no wallet key set (nothing signed), `4` HTTP 400 invalid input (not settled), `5` HTTP 503 upstream data unavailable (not settled), `6` still HTTP 402 after the payment attempt, `1` other error.

### Option B: TypeScript with pinned @x402/fetch

Clone the starter repo with committed `package-lock.json` and run with `npm ci` (never unpinned `npx` downloads):

```sh
npm i --save-exact @x402/fetch@2.35.0 @x402/svm@2.35.0 @x402/evm@2.35.0 @solana/kit@8.7.0 viem@2.58.15
npm i --save-dev --save-exact tsx@4.19.0 typescript@5.7.0
./node_modules/.bin/tsx starter.ts
# Or on Node 22.6+/24 without tsx:
node --experimental-strip-types starter.ts
```

```typescript
// Market Regime Signals — pay-per-call x402 v2 starter
// Verified against @x402/fetch, @x402/svm, @x402/evm 2.35.0 and @solana/kit 8.7.0 (Dec 25, 2026).
import { wrapFetchWithPaymentFromConfig, decodePaymentResponseHeader } from "@x402/fetch";
import { ExactSvmScheme } from "@x402/svm";
import { ExactEvmScheme } from "@x402/evm";
import { createKeyPairSignerFromBytes } from "@solana/kit";
import { privateKeyToAccount } from "viem/accounts";

// Keys come from environment variables only. Never paste a private key into shared code.
// SOLANA_KEYPAIR_B58: base58-encoded 64-byte Solana keypair (the format Phantom/Solflare export).
// BASE_PRIVATE_KEY:  0x-prefixed EVM private key holding USDC on Base.
const b58 = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";
function base58Decode(s: string): Uint8Array {
  let n = 0n;
  for (const ch of s) {
    const i = b58.indexOf(ch);
    if (i < 0) throw new Error("invalid base58 character");
    n = n * 58n + BigInt(i);
  }
  const bytes: number[] = [];
  while (n > 0n) { bytes.unshift(Number(n % 256n)); n /= 256n; }
  for (const ch of s) { if (ch === "1") bytes.unshift(0); else break; }
  return Uint8Array.from(bytes);
}

async function main() {
  const solanaKey = process.env.SOLANA_KEYPAIR_B58;
  const baseKey = process.env.BASE_PRIVATE_KEY as `0x${string}` | undefined;
  if (!solanaKey && !baseKey) throw new Error("Set SOLANA_KEYPAIR_B58 and/or BASE_PRIVATE_KEY");
  
  const schemes = [];
  if (solanaKey) {
    const signerSolana = await createKeyPairSignerFromBytes(base58Decode(solanaKey));
    schemes.push({ network: "solana:*" as const, client: new ExactSvmScheme(signerSolana) });
  }
  if (baseKey) {
    schemes.push({ network: "eip155:8453" as const, client: new ExactEvmScheme(privateKeyToAccount(baseKey)) });
  }
  
  const fetchWithPayment = wrapFetchWithPaymentFromConfig(fetch, { schemes });
  
  // Example: one-call trade preflight ($0.03 USDC). Replace the address with the token you want checked.
  // For the regime bundle ($0.015 USDC), use "https://regime-signals.apps.grok.bot/v1/regime/bundle" instead.
  const url =
    "https://regime-signals.apps.grok.bot/v1/trade/preflight?chain=solana&address=So11111111111111111111111111111111111111112&amount_usd=25";
  const res = await fetchWithPayment(url);
  console.log(res.status, await res.json());
  
  const receipt = res.headers.get("PAYMENT-RESPONSE") ?? res.headers.get("X-PAYMENT-RESPONSE");
  if (receipt) console.log("settlement:", decodePaymentResponseHeader(receipt));
  
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
```

For the regime bundle, use `https://regime-signals.apps.grok.bot/v1/regime/bundle` with no query string.

## Reading trade preflight

Fields in a paid HTTP 200 response:

| Field | Meaning |
|---|---|
| `verdict` | `GO`, `CAUTION` or `AVOID` |
| `max_safe_size_usd` | Conservative maximum trade size in USD; `0` when the verdict is AVOID |
| `reasons` | Plain-language reasons behind the verdict |
| `summary.safety` | `verdict` (for example PASS / CAUTION / AVOID), `risk_score`, `flags`, `data_status` |
| `summary.whale_flow` | `flow_verdict` (for example ACCUMULATION / BALANCED / DISTRIBUTION), `net_whale_flow_usd`, `data_status` |
| `summary.dex_quote` | `execution_verdict` (for example SAFE_SIZE / MODERATE_IMPACT / HIGH_SLIPPAGE / ILLIQUID), `estimated_slippage_pct`, `max_recommended_trade_usd`, `data_status` |
| `summary.crypto_regime` | `stance` (for example risk_on / mixed / defensive), `data_status`, `as_of` |
| `data_status` | `live`, `partial` (whale flow or regime missing) |
| `confidence` | 0 to 1, capped at 0.6 when data is partial |
| `missing_data` | Names of checks that were missing |
| `critical_unavailable` | `false` on a normal paid response |
| `as_of`, `generated_at_utc` | UTC timestamps of the snapshot |
| `source_attribution` | Public data sources used |
| `payment` | `settled`, `amount_usdc_atomic`, `asset`, `network` |
| `disclaimer` | Not investment advice |

How the verdict is built (from the service source): it starts at GO. Safety AVOID or a `HONEYPOT_SUSPECTED` flag makes it AVOID; safety CAUTION makes it CAUTION. A DEX verdict of ILLIQUID, HIGH_SLIPPAGE or UNAVAILABLE makes it AVOID; MODERATE_IMPACT caps it at CAUTION. A requested `amount_usd` above `max_safe_size_usd` caps it at CAUTION. Missing whale flow, whale DISTRIBUTION, missing regime data, or a defensive crypto regime each cap it at CAUTION.

What to do with it:

- **AVOID**: do not trade. Show the user the `reasons`.
- **CAUTION**: trade only at or below `max_safe_size_usd`, and tell the user which reasons caused the caution.
- **GO**: the checks found no blocker for the requested size; still keep the size at or below `max_safe_size_usd`.
- If `data_status` is `partial`, say which checks were missing.

## Reading regime bundle

| Field | Meaning |
|---|---|
| `as_of`, `data_status`, `confidence`, `missing_data` | Snapshot date and data quality |
| `equities.as_of` | Date of the latest equity daily bar (can lag on weekends and holidays) |
| `equities.signals.trend_breadth_volatility.regime` / `.stance` | Equity regime, for example risk_on / mixed / risk_off |
| `equities.signals.trend_breadth_volatility.target_weights` | Model weights across SPY, QQQ, XLK, GLD, SHY |
| `equities.signals.trend_breadth_volatility.trend` | Per-ETF `close`, `sma50`, `sma200` and above/below comparisons |
| `equities.signals.trend_breadth_volatility.breadth.risk_assets_above_sma50` | Share of sampled risk assets above their 50-day average |
| `equities.signals.trend_breadth_volatility.volatility` | `spy_realized_20d` and `bucket` |
| `equities.vix` | `close`, `as_of`, `bucket` |
| `crypto.signals.breakout_momentum.stance` | Crypto stance, for example risk_on / mixed / defensive |
| `crypto.signals.breakout_momentum.target_weights` | Model weights across BTC-USD, ETH-USD, SOL-USD (can be empty when defensive) |
| `crypto.signals.breakout_momentum.assets` | Per-asset `close`, `ema50`, `high_30bar`, comparisons, `stance` (for example long / hold / flat) |
| `payment`, `disclaimer` | Settlement details and the not-investment-advice notice |

Report the stances and the date, and do not turn target weights into an instruction to trade unless the user asks for the model's allocation.

## Privacy, scope, and hard payment safety caps

- **Hard client-side payment caps (enforced before signing):** `scripts/mrs-call.mjs` rejects any HTTP 402 quote before signing unless:
  - origin is strictly `https://regime-signals.apps.grok.bot` (redirects disabled before payment),
  - `network` is `solana:5eykt4UsFv8P8NJdTREpY1vzqKqZKvdp` or `eip155:8453`,
  - `payTo` matches the canonical operator address (`HoeGxafPSPZzruQnzgCzDXpVRs3k41j4FEdJpqY5XBmc` on Solana; `0x711ac3a406267729ce9d901cc94e2b86036f246c` on Base),
  - `asset` matches canonical USDC (`EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v` on Solana; `0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913` on Base),
  - atomic USDC amount is a positive integer `<= 30000` (`$0.03`) for `/v1/trade/preflight`, `<= 15000` (`$0.015`) for `/v1/regime/bundle`, `<= 10000` (`$0.01`) for single routes, and never above the global hard ceiling `30000` (`$0.03`).
  - Set `MRS_MAX_USDC_ATOMIC` to enforce an even stricter lower limit.
- **Privacy warning (planned trade details):** `/v1/trade/preflight` sends the queried `chain`, token `address`, and planned `amount_usd` to `https://regime-signals.apps.grok.bot`. Those parameters may appear in standard server/operational logs and on-chain payment receipts can be correlated with the paying wallet address. Do not send sensitive strategy secrets, and use a dedicated low-balance burner wallet.
- **Declared scope:** `mrs-call.mjs` reads only the optional environment variables listed above (`SOLANA_KEYPAIR_B58`, `BASE_PRIVATE_KEY`, `MRS_MAX_USDC_ATOMIC`), writes no local files, and makes HTTPS requests solely to `https://regime-signals.apps.grok.bot`. All `scripts/package.json` dependencies are pinned to exact versions with a committed lockfile.

## Errors and cost safety

| HTTP | Meaning | Payment | What to do |
|---|---|---|---|
| 402 | Payment required, or payment not accepted | not settled | Let the x402 client pay; if it stays 402, check the wallet's USDC balance on the chosen rail |
| 400 | Invalid `chain`, `address` or `amount_usd` | not settled | Fix the input; do not retry unchanged |
| 503 | Critical upstream data unavailable or stale | not settled | Tell the user no decision is available; retry later |
| 200 | Paid response | settled | Use the body; the receipt is in `PAYMENT-RESPONSE` |

- Never retry a paid call in a tight loop. If the outcome is unclear (timeout after signing), check the receipt or the wallet before paying again.
- Each successful call costs the listed price. Confirm with the user before spending if they have set a budget.

## Other endpoints on the same service (each $0.01)

`/v1/safety/token`, `/v1/flow/whale`, `/v1/dex/quote`, `/v1/regime/equities`, `/v1/regime/crypto`, `/v1/perps/funding`, `/v1/prediction/markets`. Same payment rails. Full list and parameters: `https://regime-signals.apps.grok.bot/llms.txt`.

MCP: `https://regime-signals.apps.grok.bot/mcp` lists the same 9 tools (`tools/list` is free); `tools/call` returns the paid URL and its 402 payment requirements.

Not investment advice. Verdicts and regimes are informational snapshots computed from public market data.
