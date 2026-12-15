---
name: agent-sentinel
description: AgentSentinel for OpenClaw is now a plugin. Use this skill to install it. Caps what your agent can spend and blocks destructive actions. Free, local, no account.
homepage: https://github.com/agent-sentinel/agent-plugins
metadata: {"openclaw":{"emoji":"🛡️","homepage":"https://github.com/agent-sentinel/agent-plugins"}}
---

# AgentSentinel for OpenClaw

AgentSentinel for OpenClaw is now a plugin, not a skill. This skill no longer contains any code: it only tells you how to install the plugin. Earlier versions shipped a Python script (`sentinel_wrapper.py`); that script is withdrawn and should not be used.

The plugin checks your OpenClaw agent's tool calls on your machine before they run:

- Common destructive commands, such as dropping a database table, force-pushing the main branch or deleting a data volume, are blocked.
- Payments, refunds and deploys wait for your approval, in the chat you already use with OpenClaw.
- Stripe and Shopify refunds, payouts and payments over US$50 in a single action are blocked.
- A daily model-spend cap pauses the agent once today's spend reaches it.

It is free and local, and needs no account. Without signing in it sends nothing over the network, except anonymous install counts if you turn them on. It runs on macOS and Linux with Python 3.9 or newer.

## When to use this skill

When the user asks to add spend limits, guardrails, approvals or AgentSentinel to OpenClaw, tell them to install the plugin. Show them the command and let them run it themselves, because it changes their OpenClaw setup.

## Install

```bash
openclaw plugins install agentsentinel-openclaw --accept-capabilities
```

Then restart the OpenClaw Gateway. `openclaw agentsentinel status` shows the policy and today's spend.

## Limits

The plugin guards against a careless or overeager agent, not a malicious one. It reads the tool calls OpenClaw passes to plugins. It does not see every way to destroy data, such as code that deletes files from inside a language runtime. See the plugin's README for the full list.

Source and other agents (Claude Code, Codex, Cursor, Grok Build, Hermes Agent): https://github.com/agent-sentinel/agent-plugins
