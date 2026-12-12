# Site, competitor and keyword discovery

Use only scopes advertised by the connection. For the inputs below add market and language. Use the requested engine for SERP. Google-specific sources remain Google evidence even when the target SERP is Bing.

## Establish what already ranks

1. Start with user-provided page leads and confirmed business tasks. For a site study check `semrush_overview(domain)` for regional visibility and optionally `domain_rank_overview(domain, keyword)` for context. Keep dates and metric definitions separate. Domain aggregates do not identify a ranking URL. If link strength would change a close decision, use the advertised `backlink_analysis(target, keyword)` scope for the relevant page or domain. Keep link evidence separate from keyword difficulty.
2. Obtain a bounded sample of the site's own ranking queries using `spyfu_organic_keywords(domain)` when supported. Otherwise use `ranked_keywords(target, keyword)` with a representative seed. Use a bare domain or absolute URL as target, omit domain on that lookup. Record term, URL, position, observation date and market where returned. A missing sample leaves inventory unknown.
3. Check shortlisted terms using `serp(keyword, domain?, search_engine?)`. Treat positions 4–10 as possible improvement opportunities and 11–20 as candidates for a closer look. These are screening bands. A position alone cannot establish traffic potential.

## Find competing pages

Use nominated competitors first. If none were provided, use `competitor_analysis(domain, keyword)` → `competitor_domains` for a representative non-brand task. For a site without seeds, derive provisional tasks from its audience and observed rankings. Cross-check domains appearing across relevant organic SERPs. If discovery fails, use recurring SERP domains. Separate product rivals from publishers, forums, directories and tools competing for the same search. A single appearance is provisional. If the user skips competitors, omit competitor lookups and gap claims.

Query shortlisted competitors as for the target site. SpyFu supports a bounded slice, typically 20 by default and up to 50 where advertised. Use `newly_ranked` or `almost_there` only when supported. The returned `next_offset` requires a new submit within budget. A null offset ends collection. For a specific page prefer URL-level `ranked_keywords`. If coverage is poor, use observed SERP titles and URLs as leads. Never present inferred phrases as measured competitor rankings.

Compare like markets and dates. Label each opportunity shared, observed only for a competitor, observed only for the site, or unknown. Preserve the ranking URLs and evidence for both sides. Missing site evidence does not establish an actual gap.

## Expand by task

Generate candidate phrases from the seed and relevant competitor terms. Try task, platform, use case, audience, tool, free option, API, integration, automation, comparison, alternative and troubleshooting modifiers selectively. Separate generated hypotheses from observed queries.

| Question | Query | Interpretation |
|---|---|---|
| Which adjacent terms recur? | `related_keywords(keyword)` | Candidate pool. Keep the original seed. |
| How do users finish a prefix? | `google_autocomplete(keyword, cp?)` | Preserve a trailing space and distinguish navigation from queries. Relevance is a suggestion score. |
| What follow-up searches and questions appear? | `google_related_searches(keyword)` | Keep suggestions, related searches, People Also Ask and source links distinct. |
| What is recurring or emerging? | `google_trends_related(keyword, time_range?)` | Top is relative interest. Rising is growth or Breakout. Verify shortlisted terms with their own timeline. |
| Which domains or pages rank? | SpyFu or ranked keywords as above | Ranking evidence, never a substitute for the site's own data or Semrush metrics. |

The four typed-only sources are SpyFu, autocomplete, Google related searches and Trends related. If unavailable use related keywords and SERP for leads, ranked keywords for competitor samples, and ordinary Trends for available timelines. Mark missing Top/Rising, completions or questions explicitly.

## Classify brand intent before filtering

Preserve original spelling. Group own-brand navigation separately. Usually defer rival login or support navigation. Retain relevant platform names, ecosystem queries, alternatives, comparisons and migration tasks. A platform or vendor name may describe the object being researched. For ambiguous names inspect SERP meanings before merging. Keep excluded terms and reasons visible. Never infer product support from a query or a competitor's capability.
