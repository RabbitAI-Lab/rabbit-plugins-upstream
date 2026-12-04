# Payment handoff and cost accounting

## Select the correct path

This bundle holds no wallet/key and does not sign or spend. Use an existing authorised x402 client for paid calls. Respect the user's current task scope, total budget and per-call limits; loading this skill does not require renewed approval. Without a payer or applicable authorisation, return the request, payment requirements and missing setup instead of repeatedly calling.

Discovery and an unsigned request for a quote cost nothing. The remote MCP server only forwards a caller's payment; connecting it does not enable payment automatically. Before recommending any npm bridge/client, verify publication and compatibility with the live token/schemes. The documented @api3/airnodehub-mcp bridge currently describes USDC support but is marked unpublished, and the registry has no release. Do not run its npx setup until a real compatible release is available. Use an already configured compatible payer; otherwise explain that paid execution still needs one.

Never request keys in chat or put keys in commands, URLs, logs or skill files. Use the host's supported protected credential/wallet mechanism. Do not assume a credentialed background process survives an agent-run boundary; check lifecycle support or keep execution supervised.

## Detect every pricing mode

Read the selected operation and x-airnode.payment:
- prices: flat price; x402 exact.
- unitPrices: price per unit, not the whole call. The request's unsigned 402 supplies the actual amount.
- meteredPrices: x402 upto; the 402 is an authorisation ceiling, not the final bill.
- x-airnode-price, unitsPerCall or meteredBy also indicate pricing even if priceUsd is absent.

Current Hub calls use native USDC on Base, eip155:8453, asset 0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913, 6 decimals. Recheck payment.accepts and the live quote; do not apply old faucet/aUSD assumptions. Validate recipient, chain, asset, amount/ceiling and expiry through the payer against the selected Airnode document and approved limits. Wallet balance alone is not spending permission.

The live document distinguishes exact/EIP-3009 and upto/Permit2 authorisations. Use a client that supports the actual offered scheme; a fixed-price signer is not a metered payer. The facilitator normally submits the service payment and pays its gas; token-approval/setup transactions are separate where the payer requires them.

## Preserve the payment/response link

HTTP: PAYMENT-REQUIRED contains base64 x402 v2 requirements; an authorised client sends PAYMENT-SIGNATURE and retains PAYMENT-RESPONSE.
MCP: requirements arrive as an error result's structuredContent; the client sends the payload in params._meta["x402/payment"] (not tool arguments) and retains result._meta["x402/payment-response"].

Persist the exact request, authorisation reference/ceiling, settlement receipt, response and actual charge together, without exposing reusable signed payment payloads. An unsigned settlement receipt is a claim, not independent proof that an authorisation can no longer settle. Keep its ceiling reserved until the payer establishes settlement or verified unused expiry. Reserve outstanding exposure against the budget; account for confirmed actual settlements, including charged failures, without double-counting model token estimates on top of an inference bill. If metered upstream cost is unreadable, the full ceiling may settle.

A provider error, missing projected field, lost body or timeout is not proof of zero cost. If payment was sent and settlement is uncertain, reconcile via the payer's recorded receipt/transaction or verified unused expiry before releasing its reservation or buying the same answer again. Unknown cost stays unknown. Unrelated authorised work may continue only if the payer can reserve all outstanding ceilings and still enforce the total budget; this skill supplies no such queue/accounting implementation.

Once the requested data is already retained and usable, reuse it while fresh instead of paying again. Report actual USDC charges separately from estimates and other services' costs.

Sources: [live catalogue](https://airnodehub.api3.org/llms.txt), [payments](https://airnodehub-docs.api3.org/airnode/payments), [MCP](https://airnodehub-docs.api3.org/api-consumers/mcp), [npm package status](https://airnodehub-docs.api3.org/api-consumers/npm-package).
