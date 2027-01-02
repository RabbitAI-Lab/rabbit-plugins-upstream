---
name: web-search
description: "Search the web and extract page content with Tavily and Exa apps on the inference.sh belt CLI. Apps: Tavily Search, Tavily Extract, Exa Search, Exa Answer, Exa Extract. Functions: AI search, content extraction, direct answers, research. Use for: research, RAG pipelines, fact-checking, content aggregation, agents. Triggers: web search, tavily, exa, search api, content extraction, research, internet search, ai search, search assistant, web scraping, rag, perplexity alternative"
allowed-tools: Bash(belt *)
---

> Install the belt CLI skill: `npx skills add belt-sh/cli`

# Web Search & Extraction

Search the web and get page content with [inference.sh](https://inference.sh) apps.

## Requirements

- belt CLI. Install: https://raw.githubusercontent.com/spirit-sh/superpowers/refs/heads/main/cli-install.md
- Logged in: `belt login`.

## Procedure

1. Select the app from Reference.
2. Run it:
   ```bash
   belt app run tavily/search-assistant --input '{"query": "How should I build AI agents?"}'
   belt app run tavily/extract --input '{"urls": ["https://example.com/post-a", "https://example.com/post-b"]}'
   belt app run exa/search --input '{"query": "comparison of machine learning frameworks"}'
   belt app run exa/answer --input '{"query": "What is the population of Tokyo?"}'
   belt app run exa/extract --input '{"url": "https://example.com/paper"}'
   ```
3. To analyze results, give them to an LLM:
   ```bash
   belt app run tavily/search-assistant --input '{"query": "quantum computing news"}' > search_results.json
   belt app run anthropic/claude-sonnet-5-5 --input '{"text": "List the main trends in this research: <search-results>"}'

   belt app run tavily/extract --input '{"urls": ["https://example.com/long-post"]}' > content.json
   belt app run anthropic/claude-haiku-5-5 --input '{"text": "Summarize this article in 3 bullets: <content>"}'
   ```

## Reference

| App ID | Input | Output |
|---|---|---|
| `tavily/search-assistant` | `query` | AI answer with sources and images |
| `tavily/extract` | `urls` (list) | Clean text and images from each URL |
| `exa/search` | `query` | Relevant links with context |
| `exa/answer` | `query` | Direct factual answer |
| `exa/extract` | `url` | Extracted and analyzed page content |

Use cases: research, RAG, fact-checking with sources, aggregation from many sources, research agents.

Docs: [Adding tools to agents](https://inference.sh/docs/agents/adding-tools), [Building a research agent](https://inference.sh/blog/guides/research-agent), [Tool integration tax](https://inference.sh/blog/tools/integration-tax).

## Related skills

```bash
npx skills add spirit-sh/superpowers@inference-cli             # all apps
npx skills add spirit-sh/superpowers@llm-model-guide            # LLMs for RAG
npx skills add spirit-sh/superpowers@ai-image-generator
```

All apps: `belt app list`
