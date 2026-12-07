# LDM Inbox Check MCP Skill for OpenClaw

Use this OpenClaw skill to run a managed inbox-placement preflight on a real draft. Send the approved draft from your usual sender to the test addresses, then read the measured folder at each provider and available SPF, DKIM and DMARC results. The test only measures the copies the service can observe.

## Choose a connection

| What you need | Connection |
| --- | --- |
| A free test without an Inbox Check account or key | [Guest Remote MCP](https://check.live-direct-marketing.online/docs/mcp#guest-integration) over Streamable HTTP. No npm package is required. |
| This OpenClaw workflow with an existing key and managed quota | Local `stdio` package `ldm-inbox-check-mcp@1.0.0`. Each successfully created test uses one check from your key's quota. |

## Configure local stdio for this skill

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

Keep your real key in your client's private setup. Use `me_get` to check the key first, `tests_create` for a new manual test and `tests_get` to read the saved token. This setup does not send your campaign. See [SKILL.md](SKILL.md) for the full workflow and [Inbox Check API docs](https://check.live-direct-marketing.online/docs?lang=en) for the current request fields and limits.
