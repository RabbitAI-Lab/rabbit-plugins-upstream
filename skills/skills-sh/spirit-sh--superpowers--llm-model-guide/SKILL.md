---
name: llm-model-guide
description: "Call Claude, Gemini, Kimi and GLM language models on inference.sh (belt CLI) with one input format. Apps: Claude Opus 5.5, Claude Sonnet 5.5, Claude Haiku 5.5, Gemini 4 Argon, Kimi K3, GLM-5.3. Use for: chat, AI assistants, agents, reasoning, code generation, content generation. Triggers: claude api, llm api, claude sonnet, claude opus, gemini api, kimi, glm, language model, gpt alternative, anthropic api, ai model api, llm access, chat api, claude alternative, openai alternative"
allowed-tools: Bash(belt *)
---

> Install the belt CLI skill: `npx skills add belt-sh/cli`

# LLM Models

Call language model apps on inference.sh.

## Requirements

- belt CLI. Install: https://raw.githubusercontent.com/spirit-sh/superpowers/refs/heads/main/cli-install.md
- Logged in: `belt login`.

## Procedure

1. Run an app from the Apps table with `text`:
   ```bash
   belt app run anthropic/claude-sonnet-5-5 --input '{"text": "Explain how DNS resolution works"}'
   ```
2. For `system_prompt` or other options, edit a sample file, then run it:
   ```bash
   belt app sample anthropic/claude-sonnet-5-5 --save input.json
   # input.json: {"system_prompt": "You are a coding assistant", "text": "How do I read a file in Python?"}
   belt app run anthropic/claude-sonnet-5-5 --input input.json
   ```
3. To find more apps: `belt app search "claude"`, `belt app search "gemini"`, `belt app list`.

### Examples

```bash
belt app run anthropic/claude-haiku-5-5 --input '{"text": "Translate to French: Good morning"}'
belt app run melious/kimi-k3 --input '{"text": "Plan the steps to build a web scraper"}'
```

## Reference

### Apps

| App | App ID | Use for |
|---|---|---|
| Claude Fable 5.1 | `anthropic/claude-fable-5-1` | Most capable Anthropic app |
| Claude Opus 5.5 | `anthropic/claude-opus-5-5` | Coding, hard reasoning |
| Claude Sonnet 5.5 | `anthropic/claude-sonnet-5-5` | Balance of speed and quality |
| Claude Haiku 5.5 | `anthropic/claude-haiku-5-5` | Fast, low cost |
| Gemini 4 Argon | `google/gemini-4-argon` | Google flagship |
| Kimi K3 | `melious/kimi-k3` | Reasoning over many steps |
| GLM-5.3 | `melious/glm-5-3` | Open-weight, coding |

Inputs, same for every app: `text` (required), `system_prompt`, `temperature`, `max_tokens`, `images`, `tools`.

Use cases: coding, writing, analysis, agent workflows, chat.

Docs: https://inference.sh/docs/concepts/agents, https://inference.sh/docs/api/agent/overview, https://inference.sh/blog/guides/research-agent.

## Related skills

```bash
npx skills add spirit-sh/superpowers@inference-cli # all apps
npx skills add spirit-sh/superpowers@web-search # search for RAG
npx skills add spirit-sh/superpowers@ai-image-generator
npx skills add spirit-sh/superpowers@ai-video-generation
```
