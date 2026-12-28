# Fixes for each failing check

## 1. llms.txt (missing)

Publish a short plain-text file at `https://<your-domain>/llms.txt`:

```text
# Example API

> One sentence on what this API does and who it is for.

## Docs and machine-readable files
- OpenAPI 3.1: https://api.example.com/openapi.json
- MCP manifest: https://api.example.com/.well-known/mcp.json

## Core routes
- GET /v1/items — list items (JSON)
```

## 2. Public OpenAPI file (missing)

Expose a valid OpenAPI 3.1 document at `/openapi.json` (no auth) with at least one real path:

```json
{
  "openapi": "3.1.0",
  "info": { "title": "Example API", "version": "1.0.0" },
  "servers": [{ "url": "https://api.example.com" }],
  "paths": {
    "/v1/items": {
      "get": {
        "operationId": "listItems",
        "summary": "List items",
        "responses": { "200": { "description": "OK" } }
      }
    }
  }
}
```

## 3. MCP endpoint or manifest (missing)

Either serve a Streamable HTTP MCP endpoint at `/mcp`, or publish a small manifest at
`/.well-known/mcp` and mention it in `llms.txt`:

```json
{
  "name": "example-api",
  "description": "One sentence on what the tools do.",
  "transport": "streamable-http",
  "url": "https://api.example.com/mcp",
  "tools": [{ "name": "list_items", "description": "List items", "inputSchema": { "type": "object", "properties": {} } }]
}
```

## 4. x402 / HTTP 402 mention (missing)

For low-volume agent calls, document one route that answers HTTP 402 Payment Required with x402
terms (USDC on Base), for example `GET /x402/quote`, and mention it in `llms.txt`, `openapi.json`
and the API docs. No wallet keys or secrets belong in public docs.
