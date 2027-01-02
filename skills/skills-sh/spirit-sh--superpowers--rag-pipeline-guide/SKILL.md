---
name: rag-pipeline-guide
description: "Chain web search and LLM apps into RAG (Retrieval Augmented Generation) pipelines with the inference.sh belt CLI. Apps: Tavily Search, Exa Search, Exa Answer, Claude, GPT, Gemini. Use for: research, fact-checking, grounded answers, knowledge retrieval, AI agents, research assistants, knowledge bases. Triggers: rag, retrieval augmented generation, grounded ai, search and answer, research agent, fact checking, knowledge retrieval, ai research, search + llm, web grounded, perplexity alternative, ai with sources, citation, research pipeline"
allowed-tools: Bash(belt *)
---

> Install the belt CLI skill: `npx skills add belt-sh/cli`

# AI RAG Pipeline

Fetch sources with a search or extract app, add them to the prompt, and get a grounded answer from an LLM app on [inference.sh](https://inference.sh).

## Requirements

- belt CLI. Install: https://raw.githubusercontent.com/spirit-sh/superpowers/refs/heads/main/cli-install.md
- Logged in: `belt login`.

## Rules

1. Write specific queries with context and a date. Bad: "AI news". Good: "latest developments in large language models January 2024".
2. If search output is long, summarize it with a fast LLM before the analysis step.
3. Tell the LLM to cite sources, for example in `[Source Name](URL)` format.
4. Search in passes: first broad, then deeper on what the first pass found.

## Procedure

### Search and answer
`[query] -> [search] -> [LLM with context] -> [answer]`
```bash
SEARCH=$(belt app run tavily/search-assistant --input '{"query": "quantum computing breakthroughs 2024"}')
belt app run anthropic/claude-sonnet-5-5 --input "{
  \"text\": \"You are a research assistant. Summarize these search results with citations.

Search Results:
$SEARCH\"
}"
```
For a direct factual question, one call is enough:
```bash
belt app run exa/answer --input '{"query": "What is the current market cap of NVIDIA?"}'
```

### Several sources
`[query] -> [several searches] -> [combine] -> [LLM analysis] -> [report]`
```bash
TAVILY=$(belt app run tavily/search-assistant --input '{"query": "electric vehicle market trends 2024"}')
EXA=$(belt app run exa/search --input '{"query": "EV market analysis latest reports"}')
belt app run anthropic/claude-sonnet-5-5 --input "{
  \"text\": \"Find common themes and contradictions. Cite sources.
Source 1 (Tavily): $TAVILY
Source 2 (Exa): $EXA\"
}"
```
For a report, run one search per angle (overview, statistics, expert opinions). Ask for: executive summary, key findings, data analysis, expert perspectives, conclusion, sources.

### Known URLs
`[URLs] -> [extract] -> [chunk] -> [LLM summary] -> [output]`
```bash
CONTENT=$(belt app run tavily/extract --input '{
  "urls": ["https://example.com/research-paper", "https://example.com/industry-report"]
}')
belt app run anthropic/claude-sonnet-5-5 --input "{
  \"text\": \"From these documents list: 1. key findings 2. data points 3. recommendations.
$CONTENT\"
}"
```

### Fact-check
```bash
CLAIM="AI will replace 50% of jobs by 2030"
EVIDENCE=$(belt app run tavily/search-assistant --input "{\"query\": \"$CLAIM evidence studies research\"}")
belt app run anthropic/claude-sonnet-5-5 --input "{
  \"text\": \"Fact-check: '$CLAIM'. Evidence: $EVIDENCE
Return: 1. verdict (True/False/Partially True/Unverified) 2. supporting evidence 3. contradicting evidence 4. sources\"
}"
```

### Long results
```bash
SEARCH=$(belt app run tavily/search-assistant --input '{"query": "..."}')
SUMMARY=$(belt app run anthropic/claude-haiku-5-5 --input "{\"text\": \"Summarize as bullet points: $SEARCH\"}")
belt app run anthropic/claude-sonnet-5-5 --input "{\"text\": \"Give insights from this summary: $SUMMARY\"}"
```

### Reusable shell function
```bash
#!/bin/bash
# research.sh
research() {
  local query="$1"
  local results=$(belt app run tavily/search-assistant --input "{\"query\": \"$query\"}")
  belt app run anthropic/claude-haiku-5-5 --input "{\"text\": \"Summarize: $results\"}"
}
research "your query here"
```

## Reference

| Role | App | App ID | Use |
|---|---|---|---|
| Search | Tavily Search | `tavily/search-assistant` | Search with AI answers |
| Search | Exa Search | `exa/search` | Neural, semantic search |
| Search | Exa Answer | `exa/answer` | Direct factual answers |
| Extract | Tavily Extract | `tavily/extract` | Clean content from URLs |
| Extract | Exa Extract | `exa/extract` | Web content analysis |
| LLM | Claude Sonnet 5.5 | `anthropic/claude-sonnet-5-5` | Complex analysis |
| LLM | Claude Haiku 5.5 | `anthropic/claude-haiku-5-5` | Fast processing |
| LLM | GPT-6.1 Sol | `openai/gpt-6-1-sol` | General purpose |
| LLM | Gemini 4 Argon | `google/gemini-4-argon` | Long context |

All apps: `belt app list`. Docs: [Adding Tools to Agents](https://inference.sh/docs/agents/adding-tools), [Building a Research Agent](https://inference.sh/blog/guides/research-agent).

## Related skills

```bash
npx skills add spirit-sh/superpowers@web-search
npx skills add spirit-sh/superpowers@llm-model-guide
npx skills add spirit-sh/superpowers@ai-content-pipeline-builder
npx skills add spirit-sh/superpowers@inference-cli
```
