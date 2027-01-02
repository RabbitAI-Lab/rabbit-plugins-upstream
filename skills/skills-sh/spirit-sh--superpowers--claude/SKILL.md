---
name: claude
description: "Run Anthropic Claude apps on inference.sh (belt CLI). Apps: Claude Fable 5.1, Claude Opus 5.5, Claude Sonnet 5.5, Claude Haiku 5.5, plus Claude Code variants billed to the user's Claude Pro/Max plan. Features: 1M context, 128k output, vision, tool use, structured output, thinking with effort. Use for: coding, agents, reasoning, long documents, summarization, image understanding, chat. Triggers: claude, anthropic, claude api, claude fable, claude opus, claude sonnet, claude haiku, opus 5.5, sonnet 5.5, haiku 5.5, fable 5.1, claude code, claude pro, claude max, setup-token, anthropic api, claude subscription"
allowed-tools: Bash(belt *)
---

> Install the belt CLI skill: `npx skills add belt-sh/cli`

# Claude

Run Anthropic Claude apps on inference.sh.

## Requirements

- belt CLI. Install: https://raw.githubusercontent.com/spirit-sh/superpowers/refs/heads/main/cli-install.md
- Logged in: `belt login`.

## Procedure

1. Run an app from the Apps table:
   ```bash
   belt app run anthropic/claude-sonnet-5-5 --input '{"text": "Explain how a skip list works"}'
   ```
2. Estimate cost: `belt app estimate <app-id> --input input.json`.
3. For Chat Completions `messages`, use the `openai` function: `belt app sample anthropic/claude-sonnet-5-5 -f openai`.
4. Tool use: calls return in `tool_calls`. Send each result as a `context` message with `"role": "tool"` and `tool_call_id`.
5. Older versions (Opus 5, Opus 4.x, Sonnet 5, Haiku 4.5, and their Claude Code variants): `belt app search claude`.

### Examples

```bash
belt app run anthropic/claude-opus-5-5 --input '{"system_prompt": "Return only Go code.", "text": "Write a token bucket with tests", "reasoning_effort": "high"}'
belt app run anthropic/claude-sonnet-5-5 --input '{"text": "Extract company and amount: Acme raised $12M.", "response_format": {"type": "json_schema", "name": "funding", "json_schema": {"type": "object", "properties": {"company": {"type": "string"}, "amount": {"type": "string"}}, "required": ["company", "amount"]}}}'
belt app run anthropic/claude-opus-5-5 --input '{"text": "What is the weather in Paris?", "tools": [{"type": "function", "function": {"name": "get_weather", "description": "Get current weather for a city", "parameters": {"type": "object", "properties": {"city": {"type": "string"}}, "required": ["city"]}}}], "tool_choice": {"mode": "auto"}}'
```

### Claude Code setup
1. The user installs Claude Code and logs in.
2. The user runs `claude setup-token`. The token starts with `sk-ant-oat01-` and is valid for 1 year.
3. The user saves it: `belt credentials connect claude-code`
4. Run a Claude Code app:
   ```bash
   belt app run anthropic/claude-code-opus-5-5 --input '{"text": "Make this function iterative: <code>"}'
   ```
5. To check plan usage (5-hour and weekly windows, with reset times):
   ```bash
   belt app run anthropic/claude-code-opus-5-5 --function usage --input '{}'
   ```
   `usage` costs nothing on inference.sh. It sends 1 token to check quota on the plan.

The token serves only the user's own runs. It is not shared with the workspace.

## Reference

### Apps (direct Anthropic API)

| App | App ID | Use for | Thinking |
|---|---|---|---|
| Claude Fable 5.1 | `anthropic/claude-fable-5-1` | Most capable. Hard reasoning, long-horizon agents | Always on, with effort |
| Claude Opus 5.5 | `anthropic/claude-opus-5-5` | Long agentic coding and knowledge work | Adaptive, with effort |
| Claude Sonnet 5.5 | `anthropic/claude-sonnet-5-5` | Fast frontier app. Coding, agents, daily work | Adaptive, with effort |
| Claude Haiku 5.5 | `anthropic/claude-haiku-5-5` | Fastest, lowest cost. High volume, low latency | Adaptive |

All four: 1M context, 128k output, vision, tool use.

### Claude Code apps

`anthropic/claude-code-fable-5-1`, `anthropic/claude-code-opus-5-5`, `anthropic/claude-code-sonnet-5-5`, `anthropic/claude-code-haiku-5-5`. Same models and inputs through Claude Code (Pro or Max plan). Billed to the Claude plan, not inference.sh credits.

### Inputs

| Field | Value |
|---|---|
| `text` | User message |
| `system_prompt` | System instructions |
| `images` | Image files or URLs |
| `files` | Document files |
| `context` | Earlier messages: `[{"role": "user" \| "assistant", "text": "..."}]` |
| `reasoning_effort` | `none` (default), `low`, `medium`, `high` |
| `temperature` | Default 0.7 |
| `max_tokens` | Default 64000 |
| `tools` | Function tool definitions |
| `tool_choice` | `{"mode": "auto" \| "none" \| "required" \| "function", "name": ...}` |
| `response_format` | `{"type": "text" \| "json_object" \| "json_schema", ...}` |

Output fields: `response`, `reasoning`, `tool_calls`, `usage`.

### Pricing (per M tokens)

| App | Input | Output | Cache read | Cache write |
|---|---|---|---|---|
| Fable 5.1 | $10.00 | $50.00 | $0.25 | $12.50 |
| Opus 5.5 | $4.00 | $20.00 | $0.20 | $5.00 |
| Sonnet 5.5 | $2.00 | $10.00 | $0.20 | $2.50 |
| Haiku 5.5, <=100K tokens | $0.10 | $0.50 | - | - |
| Haiku 5.5, >100K tokens | $0.50 | $2.50 | - | - |

Docs: https://inference.sh/docs/integrations/claude-code-subscription (own plan), https://inference.sh/docs/concepts/agents

## Related skills

```bash
npx skills add spirit-sh/superpowers@inference-cli # all apps (belt app list)
npx skills add spirit-sh/superpowers@llm-model-guide # all LLMs
npx skills add spirit-sh/superpowers@openai-gpt-models
npx skills add spirit-sh/superpowers@gemini
npx skills add spirit-sh/superpowers@ai-agent-tools # agents and tool use
npx skills add spirit-sh/superpowers@academic-research # search and summarize papers
```
