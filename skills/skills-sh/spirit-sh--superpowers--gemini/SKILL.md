---
name: gemini
description: "Run Google Gemini chat apps (Vertex AI) on inference.sh with the belt CLI. Apps: Gemini 4 Argon (flagship), Gemini 3.8 Flash (most capable Flash), Gemini 3.5 Flash-Lite (fastest, lowest cost). Features: 1M-token context, thinking levels, vision, file input, tool use, structured output. Use for: coding, autonomous agents, long documents, finance, law, science, high-throughput pipelines, image understanding, chat. Triggers: gemini, google gemini, gemini api, gemini 4, gemini 4 argon, argon, gemini flash, gemini 3.8 flash, gemini flash lite, gemini 3.5 flash-lite, vertex ai, google llm, google ai model, gemini chat"
allowed-tools: Bash(belt *)
---

> Install the belt CLI skill: `npx skills add belt-sh/cli`

# Gemini

Run Google Gemini chat apps on inference.sh.

## Requirements

- belt CLI. Install: https://raw.githubusercontent.com/spirit-sh/superpowers/refs/heads/main/cli-install.md
- Logged in: `belt login`.

## Procedure

1. Run an app from the Apps table:
   ```bash
   belt app run google/gemini-3-8-flash --input '{"text": "Explain TLS chains"}'
   ```
2. Estimate cost before a large job: `belt app estimate <app-id> --input input.json`.
3. For many inputs (one JSON input per line): `belt app run google/gemini-3-5-flash-lite --batch inputs.jsonl`.
4. For Chat Completions `messages`, use the `openai` function: `belt app sample google/gemini-4-argon -f openai`.
5. Other Gemini apps (older chat versions, image apps, Gemini Omni video apps): `belt app search gemini`. `google/gemini-omni-1-2-flash` makes video. DO NOT use it for chat.

### Examples

```bash
belt app run google/gemini-4-argon --input '{"system_prompt": "Cite the clause per finding.", "text": "List clauses that favor the vendor", "files": ["https://example.com/agreement.pdf"], "reasoning_effort": "high"}'
belt app run google/gemini-3-5-flash-lite --input '{"text": "Translate to German: Hello", "reasoning_effort": "none", "max_tokens": 100}'
belt app run google/gemini-3-5-flash-lite --input '{"text": "Extract product and price: The Pixel case costs $29.", "response_format": {"type": "json_schema", "name": "product", "json_schema": {"type": "object", "properties": {"product": {"type": "string"}, "price": {"type": "number"}}, "required": ["product", "price"]}}}'
belt app run google/gemini-3-8-flash --input '{"text": "Find open issues labeled bug", "tools": [{"type": "function", "function": {"name": "search_issues", "description": "Search the issue tracker", "parameters": {"type": "object", "properties": {"label": {"type": "string"}}, "required": ["label"]}}}], "tool_choice": {"mode": "auto"}}'
```

## Reference

### Apps

| App | App ID | Use for | Input / output price |
|---|---|---|---|
| Gemini 4 Argon | `google/gemini-4-argon` | Flagship. Deep multi-step coding, finance, law, security, science | $2.00/M / $10.00/M |
| Gemini 3.8 Flash | `google/gemini-3-8-flash` | Most capable Flash. Long-horizon software engineering, autonomous agents, enterprise workflows | $1.50/M / $7.50/M |
| Gemini 3.5 Flash-Lite | `google/gemini-3-5-flash-lite` | Fastest, lowest-cost 3.5-class app, 350 output tokens/s. High-throughput agent workflows | $0.30/M / $2.50/M |

- All apps run on Vertex AI with vision and tool use.
- Argon and 3.8 Flash: 1M token context.
- Argon: thinking levels low to high.

### Inputs

| Field | Value |
|---|---|
| `text` | User message |
| `system_prompt` | System instructions |
| `images` | Image files or URLs |
| `files` | Document files |
| `context` | Earlier messages: `[{"role": "user" \| "assistant", "text": "..."}]` |
| `reasoning_effort` | `none` (default), `low`, `medium`, `high` |
| `temperature` | Default 1.0 |
| `top_k` | Default 40. `-1` disables it |
| `max_tokens` | Default 64000 |
| `tools` | Function tool definitions |
| `tool_choice` | `{"mode": "auto" \| "none" \| "required" \| "function", "name": ...}` |
| `response_format` | `{"type": "text" \| "json_object" \| "json_schema", ...}` |

Output fields: `response`, `reasoning`, `tool_calls`, `usage`.

Docs: https://inference.sh/docs/concepts/agents, https://inference.sh/docs/apps/running

## Related skills

```bash
npx skills add spirit-sh/superpowers@inference-cli # all apps; browse with: belt app list
npx skills add spirit-sh/superpowers@llm-model-guide # all LLMs
npx skills add spirit-sh/superpowers@claude
npx skills add spirit-sh/superpowers@openai-gpt-models
npx skills add spirit-sh/superpowers@ai-agent-tools # agents and tool use
npx skills add spirit-sh/superpowers@rag-pipeline-guide
```
