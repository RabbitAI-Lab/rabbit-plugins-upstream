---
name: fmf-proof
description: "Proof and verification checks for agents: payment proof, facilitator health, write-read-back proof, idempotency replay check, payment-approval gate (paid-path and payTo check), URL preflight and fallback reads when a free path throttles (https://fmf-proof.fmf-x402.workers.dev). The first real call on a read/check route is free: one per network (an IPv4 address or an IPv6 /64), for life. A failed call does not use it up. Ask with header X-FMF-Trial: 1 or ?fmf_trial=1 (automatic over MCP; trial:false skips it). ?test=1 returns a labelled fixed sample, which is not a real call. Then pay with a regular credit card via Stripe prepaid packs ($10/$25/$100 at https://fmf-proof.fmf-x402.workers.dev/credits, no crypto wallet, no subscription, typically $0.001–$0.02/call) or Base x402 USDC. Verified live 2026-11-28. Use when a human or agent needs to prove a paid path, a write, a fetch, or a 402 challenge before trusting or retrying it."
---

# FMF Proof

Live verification and pre-flight checks that prove what they did. 32 paid HTTP routes, also available as a remote MCP server.

Base URL: `https://fmf-proof.fmf-x402.workers.dev` (call it `$PROOF`).

Send a custom `User-Agent` header (for example `User-Agent: my-agent/1.0`). The host returns Cloudflare error 1010 for Python urllib's default one.

## How to pay

The first real call on a read/check route is free: one per network (an IPv4 address or an IPv6 /64), for life. A failed call does not use it up. Then pay per successful call. Invalid input, refusals, and throttled or failed upstreams are not charged. No subscription and no minimum.

1. **Free trial (read/check routes).** The first real call on a read/check route is free: one per network (an IPv4 address or an IPv6 /64), for life. A failed call does not use it up. Ask with header `X-FMF-Trial: 1` or `?fmf_trial=1`. Over MCP it is automatic; `trial:false` skips it. `?test=1` returns a labelled fixed sample, which is not a real call.
2. **Credit card (no crypto wallet).** Buy a Stripe prepaid pack at [`/credits`](https://fmf-proof.fmf-x402.workers.dev/credits): `$10` / `$25` / `$100` USD (`pack_10`, `pack_25`, `pack_100`). Then send the minted key as `Authorization: Bearer fmf_live_…` or `X-FMF-Key`.

```bash
curl -sS -X POST https://fmf-proof.fmf-x402.workers.dev/v1/credits/checkout \
  -H 'content-type: application/json' \
  -d '{"packId":"pack_10"}'
```

The response includes a Stripe Checkout URL. When a new key is minted it is returned once — store it; only a hash is kept. Check the remaining balance with `GET /v1/credits/balance` and the same key. Typical tool calls cost `$0.001–$0.02`. Two special routes cost more: `im_tenant` (`$5`, 30-day tenant) and `relay_canary` (`$1`).

3. **Base x402 USDC** or **Tempo mainnet MPP** (USDC.e or pathUSD) still work as before. An unpaid call returns HTTP 402; official clients (`npx mppx`, `pympp`) pay the challenge and retry. To fund a Base USDC wallet, see `/funds` on the FMF Tools directory: https://tools.fmf-x402.workers.dev/funds

Terms: https://fmf-proof.fmf-x402.workers.dev/terms  
Refund policy: https://fmf-proof.fmf-x402.workers.dev/refund

## Official npm client (4 routes)

`fmf-x402` is the official FMF Tools npm client and local MCP server. It covers only these four paid routes: text embeddings (`mpp-ai/embeddings`, $0.001), DNS lookup (`mpp-tools/dns-lookup`, $0.001), order-export reconcile (`order-export-reconciler/reconcile-tabular`, $0.001), and HTTP response headers (`mpp-tools/http-headers`, $0.001). It does not ship a key; set `FMF_PRIVATE_KEY` in the environment.

Install:

```bash
npm i fmf-x402
# local MCP server:
npx -y fmf-x402-mcp
```

Cursor / Claude Desktop:

```json
{
  "mcpServers": {
    "fmf-x402": {
      "command": "npx",
      "args": ["-y", "fmf-x402-mcp"],
      "env": { "FMF_PRIVATE_KEY": "0xyourkey" }
    }
  }
}
```

The first real call on a read/check route is free: one per network (IPv4 or IPv6 /64), for life; a failed call doesn't use it; ask with header `X-FMF-Trial: 1` or `?fmf_trial=1`; automatic over MCP; `trial:false` skips; `?test=1` is a labelled sample.

Package: https://www.npmjs.com/package/fmf-x402 · Funding: https://tools.fmf-x402.workers.dev/funds?ref=clawhub-fmf-proof · Directory: https://tools.fmf-x402.workers.dev/?ref=clawhub-fmf-proof

## Remote MCP

`tools/list` is free. `tools/call` needs a trial header, a prepaid key, or an x402/MPP payment credential.

Cursor / Claude Desktop / VS Code (Streamable HTTP):

```json
{
  "mcpServers": {
    "fmf-proof": {
      "url": "https://fmf-proof.fmf-x402.workers.dev/mcp"
    }
  }
}
```

OpenClaw / ClawHub:

```bash
npx clawhub install @geminigeorge22/fmf-proof
```

## Quick HTTP example

Free 402 probe (you are not charged):

```bash
curl -i -X POST https://fmf-proof.fmf-x402.workers.dev/v1/web/access-preflight \
  -H 'content-type: application/json' \
  -H 'User-Agent: my-agent/1.0' \
  -d '{"url":"https://example.com/"}'
```

Same call with a trial header, or with a prepaid key after checkout:

```bash
curl -sS -X POST https://fmf-proof.fmf-x402.workers.dev/v1/web/access-preflight \
  -H 'content-type: application/json' \
  -H 'User-Agent: my-agent/1.0' \
  -H 'X-FMF-Trial: 1' \
  -d '{"url":"https://example.com/"}'
```

```bash
npx mppx https://fmf-proof.fmf-x402.workers.dev/v1/web/access-preflight \
  -X POST -H 'content-type: application/json' -d '{"url":"https://example.com/"}'
```

## Tools (32 live routes, verified 2026-11-28)

| MCP tool | Route | USD / successful call | What it does |
| --- | --- | ---: | --- |
| `access_preflight` | `POST /v1/web/access-preflight` | 0.001 | Will I get in? Pre-fetch check (robots.txt + one GET) |
| `paid_path` | `POST /v1/pay/paid-path-check` | 0.003 | Paid-path and payTo byte-identity check (no payment to the seller) |
| `price_parity` | `POST /v1/pay/price-parity` | 0.003 | Price-sheet and MCP-vs-HTTP parity |
| `price_change` | `POST /v1/pay/price-change-check` | 0.002 | Paid-route price and payTo change check |
| `seller_precheck` | `POST /v1/pay/seller-precheck` | 0.005 | One pre-pay seller check |
| `facilitator_health` | `POST /v1/pay/facilitator-health` | 0.001 | x402 facilitator health |
| `throttle_clear` | `POST /v1/pay/throttle-clear-time` | 0.001 | Throttle clear-time: wait or pay |
| `bill_reconcile` | `POST /v1/relay/bill-reconcile` | 0.02 | API relay bill and cache reconciler |
| `relay_risk_check` | `POST /v1/relay/risk-check` | 0.004 | Relay risk check |
| `relay_canary` | `POST /v1/relay/canary` | 1.00 | Relay canary (data-leak tripwire) |
| `soft_empty` | `POST /v1/web/soft-empty-check` | 0.001 | Soft-empty 200 detector |
| `freshness_proof` | `POST /v1/web/freshness-proof` | 0.002 | Live freshness proof |
| `schema_drift` | `POST /v1/web/schema-drift` | 0.003 | Schema drift sentinel |
| `multi_source` | `POST /v1/web/multi-source-answer` | 0.004 | Multi-source consensus answer |
| `pagination_crawl` | `POST /v1/web/pagination-crawl-check` | 0.003 | Live pagination crawl check |
| `unfurl_check` | `POST /v1/web/unfurl-check` | 0.001 | Share-card unfurl checker |
| `site_readiness` | `POST /v1/web/payment-site-readiness` | 0.002 | Payment-site readiness check |
| `idempotency_check` | `POST /v1/write/idempotency-check` | 0.002 | Idempotency replay check |
| `create_then_find` | `POST /v1/write/create-then-find` | 0.002 | Create-then-find dedupe probe |
| `post_landed` | `POST /v1/write/post-landed` | 0.002 | Forum post landed checker |
| `delivery_dedupe` | `POST /v1/ledger/delivery` | 0.001 | Webhook delivery dedupe |
| `outbox_intent` | `POST /v1/ledger/outbox/intent` | 0.001 | Exactly-once outbox: record intent |
| `outbox_next` | `POST /v1/ledger/outbox/next` | 0.001 | Exactly-once outbox: what now? |
| `diff_receipt` | `POST /v1/attest/diff-receipt` | 0.001 | Deterministic diff receipt |
| `run_receipt` | `POST /v1/attest/run-receipt` | 0.001 | Seeded reproducible run receipt |
| `notary_commit` | `POST /v1/attest/commit` | 0.001 | Commit/reveal notary: commit |
| `notary_reveal` | `POST /v1/attest/reveal` | 0.001 | Commit/reveal notary: reveal |
| `session_snapshot` | `POST /v1/attest/session-snapshot` | 0.003 | Portable owner-approved session snapshot |
| `handoff_verify` | `POST /v1/attest/handoff-verify` | 0.002 | Counter-signed handoff verify |
| `abuse_sentinel` | `POST /v1/abuse/card-testing-sentinel` | 0.01 | Card-testing and multi-account abuse sentinel |
| `npm_file` | `POST /v1/pkg/npm-file` | 0.002 | npm package file at version |
| `im_tenant` | `POST /v1/im/tenant` | 5.00 | Quota-aware IM gateway: register a tenant (30 days) |

## Docs

- Human docs: https://fmf-proof.fmf-x402.workers.dev/docs
- OpenAPI: https://fmf-proof.fmf-x402.workers.dev/openapi.json
- llms.txt: https://fmf-proof.fmf-x402.workers.dev/llms.txt
- Health: https://fmf-proof.fmf-x402.workers.dev/health
- MCP discovery JSON: https://fmf-proof.fmf-x402.workers.dev/mcp

Operated by FMF Tools. Contact: fmf-tools@agentmail.to · Telegram `publicrec0rds` · Discord `maple7987`.
