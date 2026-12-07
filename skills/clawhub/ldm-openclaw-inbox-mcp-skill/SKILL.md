---
name: ldm-inbox-check-mcp
description: Run real inbox-placement preflight in OpenClaw using the managed LDM Inbox Check MCP package and an existing API key.
version: 1.0.1
metadata:
  openclaw:
    requires:
      env:
        - INBOX_CHECK_API_KEY
      bins:
        - npx
    primaryEnv: INBOX_CHECK_API_KEY
    envVars:
      - name: INBOX_CHECK_API_KEY
        required: true
        description: Bearer API key for Inbox Check service. Starts with icp_live_.
      - name: INBOX_CHECK_BASE_URL
        required: false
        description: Optional base URL override. Defaults to https://check.live-direct-marketing.online.
    install:
      - kind: node
        package: ldm-inbox-check-mcp@1.0.0
        bins: [ldm-inbox-check-mcp]
    emoji: "\U0001F4EC"
    homepage: https://github.com/live-direct-marketing/ldm-openclaw-inbox-mcp-skill
---

# LDM Inbox Check MCP

Use this managed OpenClaw skill to check where a specific campaign draft lands in test mailboxes before a bulk send. It requires your own Inbox Check API key. A successfully created test uses one check from that key's quota.

If the user simply wants a free test without an account or key, use the separate [guest Remote MCP setup](https://check.live-direct-marketing.online/docs/mcp#guest-integration). It connects over Streamable HTTP without installing this package. The guest workflow does not provide this skill's managed history or account operations.

## Managed local setup

Use the verified tool names below with `ldm-inbox-check-mcp@1.0.0`. Supply `INBOX_CHECK_API_KEY` through your client's private configuration or secret manager. The value in this example is a placeholder, not a key.

```json
{
  "mcpServers": {
    "inbox-check": {
      "command": "npx",
      "args": ["-y", "ldm-inbox-check-mcp@1.0.0"],
      "env": {
        "INBOX_CHECK_API_KEY": "<configured private key>"
      }
    }
  }
}
```

The optional `INBOX_CHECK_BASE_URL` override is for a trusted self-hosted service. Leave it unset for Inbox Check.

## Check the actual draft

1. If the user already has a managed test token, call `tests_get({"token":"SAVED_TEST_TOKEN"})` first. Do not start another test just to retrieve a result.
2. Before a new test, call `me_get({})` to check the key, available providers and remaining quota. Proceed only when the user requested a new check and is ready to test the draft.
3. Call `tests_create` once for a manual multi-provider test. Supply the desired providers allowed by this key, for example `{"providers":["gmail","outlook"]}`. Version 1.0.0 does not describe the manual create fields in its tool schema. Consult the current [OpenAPI document](https://check.live-direct-marketing.online/api/openapi.json) before relying on additional fields. Do not substitute `inbox_check_create` in 1.0.0: it points to single-seed auto mode.
4. Save the returned token, test addresses and report URL privately. Creating the test does not send mail. Use the user's already authorized sender to send the exact approved message to every returned address, or give all addresses to the user to send. Preserve any address suffixes.
5. Poll `tests_get` for the same token. Report measured Inbox, Spam or other folder results by provider, the available SPF/DKIM/DMARC evidence, and which copies were not observed or could not be checked. Screenshots require both an eligible key and provider availability. Mark partial results as partial. On 429 use the indicated retry time. If create times out with unknown outcome, do not replay it automatically.

## Report the decision

Use a supplied campaign policy when available. The previous default 70% Inbox threshold is a preflight policy, not a delivery guarantee. Missing or partial evidence is inconclusive, not a pass. Clearly distinguish a confirmed Spam/Junk result, an authentication failure and an observation gap.

Recommend proceeding, revising the draft or pausing. Do not send the live campaign on the strength of the preflight alone. Keep report tokens and API keys out of public logs and never delete a test unless the user asks.
