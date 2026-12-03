# FMF Tools MCP skill

Unified FMF Tools MCP: directory search plus FMF's own verified paid tools (74 tools in tools/list, checked 2026-11-28).

- MCP: https://tools.fmf-x402.workers.dev/mcp
- Directory: https://tools.fmf-x402.workers.dev
- Card packs (Stripe, no crypto wallet): https://fmf-proof.fmf-x402.workers.dev/credits
- Fund Base USDC: https://tools.fmf-x402.workers.dev/funds

Install from ClawHub:

```bash
npx clawhub install @geminigeorge22/fmf-tools
```

Cursor / Claude Desktop / VS Code:

```json
{
  "mcpServers": {
    "fmf-tools": {
      "url": "https://tools.fmf-x402.workers.dev/mcp"
    }
  }
}
```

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

Package: https://www.npmjs.com/package/fmf-x402 · Funding: https://tools.fmf-x402.workers.dev/funds?ref=clawhub-fmf-tools · Directory: https://tools.fmf-x402.workers.dev/?ref=clawhub-fmf-tools

See [`SKILL.md`](./SKILL.md) for payment options (the first real call on a read/check route is free (one per network, for life), Stripe prepaid packs, Base x402 USDC, Tempo mainnet MPP) and the tool list.

Operated by FMF Tools. Contact: fmf-tools@agentmail.to · Telegram `publicrec0rds` · Discord `maple7987`.
