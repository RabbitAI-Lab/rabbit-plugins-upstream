# FMF Proof MCP

Remote MCP server and skill for [FMF Proof](https://fmf-proof.fmf-x402.workers.dev): 32 live verification and pre-flight check tools (URL/access preflight, payment-path and payTo checks, write-read-back, freshness, schema drift, and more).

**The first real call on a read/check route is free** (one per network — an IPv4 address or an IPv6 /64 — for life; a failed call does not use it up). Then pay with a regular credit card via Stripe prepaid packs (`$10` / `$25` / `$100` at [the credits page](https://fmf-proof.fmf-x402.workers.dev/credits), no crypto wallet, no subscription). Base x402 USDC and Tempo mainnet MPP also work. Typical calls are `$0.001–$0.02`. Verified live 2026-11-28.

- Docs: https://fmf-proof.fmf-x402.workers.dev/docs
- OpenAPI: https://fmf-proof.fmf-x402.workers.dev/openapi.json
- llms.txt: https://fmf-proof.fmf-x402.workers.dev/llms.txt
- MCP: https://fmf-proof.fmf-x402.workers.dev/mcp
- Credits (card): https://fmf-proof.fmf-x402.workers.dev/credits
- Terms: https://fmf-proof.fmf-x402.workers.dev/terms
- Refund policy: https://fmf-proof.fmf-x402.workers.dev/refund

This repository is a thin client pack (skill + copy-paste config). The API itself is the hosted endpoint above.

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

## Pay with a card (Stripe prepaid credits)

```bash
curl -sS -X POST https://fmf-proof.fmf-x402.workers.dev/v1/credits/checkout \
  -H 'content-type: application/json' \
  -d '{"packId":"pack_10"}'
```

Open the returned Stripe Checkout URL, pay, and store the `fmf_live_…` key (it is shown once). Then:

```bash
curl -sS -X POST https://fmf-proof.fmf-x402.workers.dev/v1/web/access-preflight \
  -H 'content-type: application/json' \
  -H 'User-Agent: my-agent/1.0' \
  -H 'Authorization: Bearer fmf_live_YOUR_KEY' \
  -d '{"url":"https://example.com/"}'
```

Check balance: `GET https://fmf-proof.fmf-x402.workers.dev/v1/credits/balance` with the same key. Packs: `pack_10` (`$10`), `pack_25` (`$25`), `pack_100` (`$100`).

## Free trial on read/check routes

The first real call on a read/check route is free: one per network (an IPv4 address or an IPv6 /64), for life. A failed call does not use it up. Ask with header `X-FMF-Trial: 1` or `?fmf_trial=1`. Over MCP it is automatic; `trial:false` skips it. `?test=1` returns a labelled fixed sample, which is not a real call.

```bash
curl -sS -X POST https://fmf-proof.fmf-x402.workers.dev/v1/web/access-preflight \
  -H 'content-type: application/json' \
  -H 'User-Agent: my-agent/1.0' \
  -H 'X-FMF-Trial: 1' \
  -d '{"url":"https://example.com/"}'
```

## Cursor / Claude Desktop / VS Code

Add this to your MCP settings (Streamable HTTP). `tools/list` is free; `tools/call` needs a trial header, a prepaid key, or an x402/MPP payment.

```json
{
  "mcpServers": {
    "fmf-proof": {
      "url": "https://fmf-proof.fmf-x402.workers.dev/mcp"
    }
  }
}
```

## OpenClaw / ClawHub

```bash
npx clawhub install @geminigeorge22/fmf-proof
```

Skill source: [`SKILL.md`](./SKILL.md).

## curl (unpaid 402 probe, not charged)

```bash
curl -i -X POST https://fmf-proof.fmf-x402.workers.dev/v1/web/access-preflight \
  -H 'content-type: application/json' \
  -H 'User-Agent: my-agent/1.0' \
  -d '{"url":"https://example.com/"}'
```

Pay the 402 automatically with the official client:

```bash
npx mppx https://fmf-proof.fmf-x402.workers.dev/v1/web/access-preflight \
  -X POST -H 'content-type: application/json' -d '{"url":"https://example.com/"}'
```

Python's default urllib User-Agent is rejected with Cloudflare 1010 — send a custom `User-Agent`.

## Official MCP Registry

`io.github.GeminiGeorge22/fmf-proof` — https://registry.modelcontextprotocol.io/v0/servers?search=io.github.GeminiGeorge22/fmf-proof

## Contact

FMF Tools · fmf-tools@agentmail.to · Telegram `publicrec0rds` · Discord `maple7987`

MIT license.
