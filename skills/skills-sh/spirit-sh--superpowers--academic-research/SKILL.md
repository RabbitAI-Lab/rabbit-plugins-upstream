---
name: academic-research
description: "Search and fetch academic papers and archives with the inference.sh belt CLI. Apps: arXiv Search, arXiv Paper, bioRxiv Search, bioRxiv Paper, ChemRxiv Search, ChemRxiv Paper, Internet Archive Search, Metadata, Download, Wayback Machine, You.com Search, Deep Research, Contents, Finance Research. Functions: preprint search with field prefixes and category filters, paper metadata and PDF download, medRxiv lookup, archive.org items, Wayback snapshots, deep research with citations. Use for: literature review, paper discovery, citation lookup, research agents, paper summaries, historical web pages. Triggers: arxiv, arxiv search, biorxiv, medrxiv, chemrxiv, preprint, research paper, academic search, literature search, paper summary, internet archive, archive.org, wayback machine, deep research, you.com, scholarly search, scientific papers"
allowed-tools: Bash(belt *)
---

> Install the belt CLI skill: `npx skills add belt-sh/cli`

# Academic Research

Search preprint servers, the Internet Archive and the web with [inference.sh](https://inference.sh) apps.

## Requirements

- belt CLI. Install: https://raw.githubusercontent.com/spirit-sh/superpowers/refs/heads/main/cli-install.md
- Logged in: `belt login`.

## Procedure

### arXiv
1. Search. `query` takes field prefixes `ti:`, `au:`, `abs:`, `cat:`, `all:` and operators `AND`, `OR`, `ANDNOT`.
   ```bash
   belt app run arxiv/search --input '{"query": "ti:diffusion AND cat:cs.CV", "max_results": 5}'
   belt app run arxiv/search --input '{"query": "abs:\"retrieval augmented generation\" ANDNOT ti:survey", "category": "cs.CL", "sort_by": "submittedDate", "sort_order": "descending", "max_results": 20}'
   ```
   Values for `sort_by`: `relevance`, `lastUpdatedDate`, `submittedDate`. For the next page, set `start`.
2. Get one paper. The output has `paper` (title, authors, abstract, links) and, if requested, `pdf`.
   ```bash
   belt app run arxiv/paper --input '{"arxiv_id": "2301.07041", "fetch_pdf": true}'
   ```

### bioRxiv and medRxiv
`biorxiv/paper` takes a bioRxiv or medRxiv DOI. Search uses a date range, not keywords. Filter with `category`. For medRxiv, set `"server": "medrxiv"`. For the next page, use the returned `cursor`.
```bash
belt app run biorxiv/search --input '{"start_date": "2026-10-01", "end_date": "2026-10-31", "category": "neuroscience", "server": "biorxiv"}'
belt app run biorxiv/paper --input '{"doi": "10.1101/2023.01.01.123456", "fetch_pdf": true}'
```

### ChemRxiv
Both apps query through Crossref. Values for `sort`: `relevance`, `published-desc`, `published-asc`.
```bash
belt app run chemrxiv/search --input '{"query": "metal organic frameworks CO2 capture", "rows": 10, "sort": "published-desc"}'
belt app run chemrxiv/paper --input '{"doi": "10.26434/chemrxiv-2023-fw8n4"}'
```

### Internet Archive
1. Search with Lucene-like syntax. `mediatype`: texts, movies, audio, software, image, and others.
   ```bash
   belt app run archive/search --input '{"query": "darwin origin of species", "mediatype": "texts", "sort": "downloads desc", "rows": 5}'
   ```
2. Get metadata and the file list: `belt app run archive/metadata --input '{"identifier": "greatgatsby00fitzgerald"}'`
3. Download one file. Use a `filename` from the metadata file list:
   `belt app run archive/download --input '{"identifier": "<identifier>", "filename": "<filename>"}'`
4. Check if a URL has a Wayback Machine snapshot. `timestamp` is optional, format YYYYMMDDhhmmss:
   `belt app run archive/wayback --input '{"url": "example.com", "timestamp": "20150101000000"}'`

### You.com
Apps: `you/search` (snippets, domain filters), `you/contents` (clean markdown or HTML, max 10 URLs), `you/research` (multi-step, cited sources), `you/finance-research` (filings, macro data).
```bash
belt app run you/search --input '{"query": "protein structure prediction benchmarks", "count": 10, "include_domains": ["nature.com", "science.org"], "recent_past_month": true}'
belt app run you/contents --input '{"urls": ["https://arxiv.org/abs/2301.07041"], "format": "markdown"}'
belt app run you/research --input '{"query": "Main long-context LLM evaluation methods since 2025?", "research_effort": "deep"}'
belt app run you/finance-research --input '{"query": "R&D spending trends of the three largest semiconductor companies, last 5 years", "research_effort": "deep"}'
```
- `you/research`: set `research_effort` to `lite`, `standard` (default), `deep` or `exhaustive`. Output: `answer`, `sources`.
- `you/finance-research`: set `research_effort` to `deep` (default) or `exhaustive`.

### Search and summarize
1. Find papers:
   ```bash
   belt app run arxiv/search --input '{"query": "abs:\"speculative decoding\"", "sort_by": "submittedDate", "max_results": 10}' --save papers.json
   ```
2. Get full metadata for the best match:
   `belt app run arxiv/paper --input '{"arxiv_id": "<arxiv-id-from-results>"}' --save paper.json`
3. Summarize:
   ```bash
   belt app run anthropic/claude-sonnet-5-5 --input '{"system_prompt": "You are a research assistant. Give the arXiv ID for each claim.", "text": "Summarize methods, results and open problems in these papers:\n\n<papers.json results>"}'
   ```
4. For PDFs, give the downloaded file to the LLM `files` input. DO NOT paste the text.

## Reference

| App | Price |
|---|---|
| `you/search` | $0.005/call |
| `you/research` | $0.001-$0.15 per call, pass-through |
| `you/finance-research` | $0.11 per request |
| `you/contents` | Upstream cost, pass-through |

Price of any app: `belt app pricing <app-id>`.

Docs: [Adding tools to agents](https://inference.sh/docs/agents/adding-tools), [Building a research agent](https://inference.sh/blog/guides/research-agent).

## Related skills

```bash
npx skills add spirit-sh/superpowers@inference-cli          # all apps
npx skills add spirit-sh/superpowers@web-search         # Tavily, Exa
npx skills add spirit-sh/superpowers@rag-pipeline-guide    # search + LLM
npx skills add spirit-sh/superpowers@claude             # summaries
npx skills add spirit-sh/superpowers@llm-model-guide
```

All apps: `belt app list`
