# SignalDig MCP execution

Plan submissions before collecting data. For example, a single term with Semrush, SERP and two trend windows uses four logical queries even when some share a batch. For a one-query ceiling honor the requested metric or window, list the rest as pending and withhold unsupported conclusions.

Use the connected name for `research_seo_signals`. Start with `{"action":"discover"}`. Check the client input schema as well as discovery. Record available scopes and restrictions without exposing credentials. If only free operations are available, return just supported evidence or explain how to connect for formal research. A free difficulty lookup cannot supply the required Semrush metrics.

## Select one protocol per submission

Use `scope.queries` when both client and discovery support the requested objects. Check `typed_scope_schema`, `formal_research[].typed_query` and `typed_only_research`. Use one market and language per batch, at most eight entries or the smaller advertised limit, a unique key per entry and one query object per key. Use optional parameters only when advertised.

```json
{"action":"submit","operation":"research","scope":{"market":"US","language":"en","queries":[
  {"key":"intent","serp":{"keyword":"RedNote analytics","domain":"signaldig.com","search_engine":"google"}},
  {"key":"recent","google_trends":{"keyword":"RedNote analytics","time_range":"past_30_days"}},
  {"key":"context","google_trends":{"keyword":"RedNote analytics","time_range":"past_90_days"}}
]}}
```

```json
{"action":"submit","operation":"research","scope":{"market":"US","language":"en","queries":[
  {"key":"metrics","semrush_keywords":{"keyword":"RedNote analytics"}}
]}}
```

For legacy-only connections use a nonempty `request` and `scope.data_scopes` with the required flat fields from discovery. Never mix protocols. Do not send typed-only sources or unsupported time filters through legacy. A natural-language request cannot guarantee a window.

```json
{"action":"submit","operation":"research","request":"Check US metrics for RedNote analytics","scope":{"market":"US","language":"en","keyword":"RedNote analytics","data_scopes":["semrush_keywords"]}}
```

```json
{"action":"submit","operation":"research","request":"Check available Google Trends history for RedNote analytics","scope":{"market":"US","language":"en","keyword":"RedNote analytics","data_scopes":["google_trends"]}}
```

## Read results without resubmitting

- Typed submissions return per-entry `queries`. Map key → accepted analysis ID → dataset → requested parameters. Handle each error separately. For legacy keep the submitted scope and returned ID. Use the returned dataset, including `serp_results`, `competitor_domains` and `backlinks`.
- A completed submit may skip polling. Otherwise honor the returned wait interval, poll the original ID and stop at terminal state or the user's deadline. Read usable partial datasets. If an accepted ID exists, do not resubmit to change protocols, recover a read error or simulate a poll. An ambiguous timeout warrants checking existing state before another submission.
- Examples below use placeholders. Prefer a single ID per read, particularly when two windows share a dataset. Continue only when the response indicates more data and supplies a cursor. Preserve the original ID set, order, tool, dataset and account. Stop at a repeated cursor. A short page alone does not establish completion.

```json
{"action":"get","analysis_id":"<returned-id>","view":"status"}
```
```json
{"action":"get","analysis_id":"<returned-id>","view":"results","dataset":"serp_results","page_size":10}
```
```json
{"action":"get","analysis_id":"<same-id>","view":"results","dataset":"serp_results","page_size":10,"result_cursor":"<returned-cursor>"}
```

- For unsupported typed input, fall back only for confirmed unaccepted entries with a supported equivalent. Correct verified input errors only. Follow `next_action`, `retryable` and `retry_after_seconds` when present. Read errors reuse the same ID. Do not change the market, switch providers or refresh automatically.
- Deduplicate identical scope, term, market, language, engine, target, filters and window. Preserve meaningful whitespace in autocomplete. Count batch entries separately when estimating work. Reserve validation capacity before expansion. Stop on budget exhaustion, sufficient evidence for the decision, or two expansion rounds without a new relevant task. Separate reading an existing snapshot from a new paid collection. Do not publish bearer-like handles, private IDs, cursors or secrets in public reports. Use local evidence labels plus reproducible public inputs.
