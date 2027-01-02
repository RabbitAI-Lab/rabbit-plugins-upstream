---
name: openai-gpt-models
description: "Run OpenAI GPT apps through the inference.sh belt CLI. Apps: GPT-6 Astra (frontier), GPT-6.1 Sol (near-Astra quality, lower cost), GPT-6 Luna (efficient, high-volume). Features: 1M context, 128k output, reasoning effort, vision, file input, tool use, structured output. Daybreak variants run vetted cybersecurity work on the user's own OpenAI key. Use for: coding, agents, reasoning, document analysis, extraction, chat, classification at high volume. Triggers: gpt, openai, gpt-6, gpt 6, gpt-6 astra, gpt-6.1 sol, gpt-6 luna, openai api, chatgpt api, gpt api, openai model, daybreak, openai daybreak, gpt reasoning"
allowed-tools: Bash(belt *)
---

> Install the belt CLI skill: `npx skills add belt-sh/cli`

# GPT

Send prompts to OpenAI GPT-6 apps on [inference.sh](https://inference.sh).

## Requirements

- belt CLI. Install: https://raw.githubusercontent.com/spirit-sh/superpowers/refs/heads/main/cli-install.md
- Logged in: `belt login`.

## Procedure

1. Run a prompt. Default app: `openai/gpt-6-1-sol`. For hard problems, use Astra with `"reasoning_effort": "high"`.
   ```bash
   belt app run openai/gpt-6-1-sol --input '{"text": "Explain the CAP theorem with an example"}'
   ```
2. Cheap classification: Luna, `"reasoning_effort": "none"`, low `max_tokens`.
3. Documents go in `files`, images in `images`, for example `"files": ["https://example.com/contract.pdf"]`, `"images": ["https://example.com/notes.jpg"]`.
4. Structured output: set `response_format`, for example `{"type": "json_schema", "name": "contact", "json_schema": {"type": "object", "properties": {"name": {"type": "string"}, "email": {"type": "string"}}}}`.
5. Tool use: set `tools` and `tool_choice`. Read calls from `tool_calls`.
   ```bash
   belt app run openai/gpt-6-1-sol --input '{"text": "Book a table for two at 7pm", "tool_choice": {"mode": "auto"}, "tools": [{"type": "function", "function": {"name": "book_table", "description": "Reserve a restaurant table", "parameters": {"type": "object", "properties": {"party_size": {"type": "integer"}, "time": {"type": "string"}}, "required": ["party_size", "time"]}}}]}'
   ```
6. Batch, one JSON input per line: `belt app run openai/gpt-6-luna --batch inputs.jsonl`.
7. Estimate cost: `belt app estimate <app-id> --input input.json`.

## Reference

| App ID | Use | $/1M input, cached, output |
|---|---|---|
| `openai/gpt-6-astra` (GPT-6 Astra) | Frontier | 10.00, 1.00, 50.00 |
| `openai/gpt-6-1-sol` (GPT-6.1 Sol) | Near-Astra, lower cost | 2.00, 0.10, 10.00 |
| `openai/gpt-6-luna` (GPT-6 Luna) | Most efficient, high volume | 0.10, 0.01, 0.50 |

All: 1M context, 128k output, reasoning, vision, file input, tool use, direct OpenAI Responses API. For older GPT apps, run `belt app search gpt`.

| Input | Description |
|---|---|
| `text` | Prompt |
| `system_prompt` | System prompt |
| `images`, `files` | Image files or URLs; document files |
| `context` | Earlier messages `[{"role": "user" \| "assistant", "text": "..."}]` |
| `reasoning_effort` | `none` (default), `low`, `medium`, `high` |
| `temperature`, `max_tokens` | Defaults 0.7 and 64000 |
| `tools` | Function tool definitions |
| `tool_choice` | `{"mode": "auto" \| "none" \| "required" \| "function", "name": ...}` |
| `response_format` | `{"type": "text" \| "json_object" \| "json_schema", ...}` |

Output fields: `response`, `reasoning`, `tool_calls`, `usage`.

Each app also has an `openai` function that takes Chat Completions `messages`. Sample: `belt app sample openai/gpt-6-astra -f openai`.

Daybreak variants `openai/gpt-6-astra-daybreak`, `openai/gpt-6-1-sol-daybreak`, `openai/gpt-6-luna-daybreak` are for security teams in OpenAI Daybreak (Trusted Access for Cyber). They run on the user's own Daybreak-enabled OpenAI project key; OpenAI bills that organization. Connect the key once per workspace: `belt credentials connect openai-daybreak --team`. Reduced refusals need OpenAI approval: Red for Astra and Sol, Blue or Red for Luna.

Docs: [Agents Overview](https://inference.sh/docs/concepts/agents), [Running Apps](https://inference.sh/docs/apps/running). All apps: `belt app list`.

## Related skills

```bash
npx skills add spirit-sh/superpowers@inference-cli
npx skills add spirit-sh/superpowers@llm-model-guide
npx skills add spirit-sh/superpowers@claude
npx skills add spirit-sh/superpowers@gemini
npx skills add spirit-sh/superpowers@ai-agent-tools
npx skills add spirit-sh/superpowers@web-search
```
