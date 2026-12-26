# Worked example for signaldig.com

This is a planning example. No figures, rankings or product capabilities below represent live findings.

## Filled website configuration

| Input | Example |
|---|---|
| Target | [SignalDig](https://signaldig.com/) |
| Audience and task | Independent site owners and growth teams deciding which queries deserve a page |
| Goal | Help a visitor complete a first keyword evaluation through an existing or feasible asset |
| Scope | US, English, Google, report in the user's language |
| Competitors | None nominated, discover from observed ranking pages |
| Seeds | “RedNote analytics” and “SEO keyword research MCP” |
| Inventory leads | Homepage, tools, blog and documentation to check. No owner assumed |
| Bounds | One market, up to 12 candidates, three clusters and one brief within the agreed budget |
| Discussions | Off |

## Prompts

- Use $seo-keyword-research with [SignalDig](https://signaldig.com/) to decide which keyword clusters deserve a tool, guide or integration page for signaldig.com. Use US English. No nominated competitors or seeds. Discover both and return one brief.
- Use $seo-keyword-research to evaluate “RedNote analytics” for signaldig.com in US English. Check recent demand even if Semrush reports zero. Skip competitor discovery.
- Use $seo-keyword-research to assess “TikHub alternatives” for signaldig.com. Check whether searchers want a replacement, a comparison or technical migration help. Verify product fit before recommending a page.

## Example typed discovery batch

Use only supported entries. The site lookup establishes a baseline. Do not treat the target as its own competitor.

```json
{"action":"submit","operation":"research","scope":{"market":"US","language":"en","queries":[
  {"key":"baseline","spyfu_organic_keywords":{"domain":"signaldig.com","limit":10}},
  {"key":"rivals","competitor_analysis":{"domain":"signaldig.com","keyword":"SEO keyword research MCP"}},
  {"key":"prefix","google_autocomplete":{"keyword":"RedNote analytics "}},
  {"key":"questions","google_related_searches":{"keyword":"RedNote analytics"}},
  {"key":"rising","google_trends_related":{"keyword":"RedNote analytics","time_range":"past_90_days"}}
]}}
```

For legacy-only connections first check `ranked_keywords` with target signaldig.com and the representative keyword. Run competitor analysis separately. Use related keywords and SERP for expansion and mark the four typed-only sources unavailable.

## Conditional decision record

| Candidate | Evidence to obtain | Decision if supported |
|---|---|---|
| RedNote analytics | Exact Semrush record, same-market Trends, mix of tools and guides, existing URLs | If visitors mainly want to analyze an account, test a tool only after confirming data availability. If both windows lack usable data, leave demand unresolved. |
| SEO keyword research MCP | Integration and documentation pages in the SERP, existing setup page | Update a verified page if it serves the same workflow. Keep setup instructions separate from product evaluation when intents differ. |
| TikHub alternatives | Comparison SERPs and verifiable overlap of supported user tasks | Retain the brand term. Defer comparison claims until equivalent capabilities are established. |

If Semrush reports 0 and the recent series is missing, write “Monthly estimate 0. Recent demand unresolved.” If the series contains a single spike, flag it for observation. Never infer sustained growth from that peak.
