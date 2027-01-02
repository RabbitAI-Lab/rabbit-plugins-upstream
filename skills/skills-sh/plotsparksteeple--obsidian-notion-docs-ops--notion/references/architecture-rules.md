# Notion — Detailed Architecture Guide (TypeScript / Notion API 2022-06-28, Cursor Pagination, 3 RPS Rate Limiting & Block Sync)

## 1. Version Pinning, 3 RPS Rate Pacing & Bounded Cursor Pagination

- Send an explicit `Notion-Version: 2022-06-28` header and `Authorization: Bearer ${process.env.NOTION_API_KEY}` on every HTTP call so upstream API schema evolutions never break property deserializers silently.
- Pace outbound requests to `<= 3 requests/second` average per integration token and honor HTTP `429 Too Many Requests` `Retry-After` headers with bounded retry counts and `AbortSignal.timeout` guards.
- Iterate `POST /v1/databases/{id}/query` and `GET /v1/blocks/{id}/children` strictly via `start_cursor` until `has_more === false`, guarded by a hard `maxPages` cap and explicit `page_size <= 100`.
- Use incremental `timestamp: 'last_edited_time'` filters (paired with a 60-second overlap watermark and upsert deduplication by `page.id`) so scheduled syncs avoid re-fetching thousands of unchanged pages.
- Chunk `PATCH /v1/blocks/{id}/children` payloads into batches of at most `100` top-level blocks and split individual `rich_text` segments strictly under `2000` characters to satisfy Notion validation constraints.
- Cache Notion file/image URLs or mirror them to owned object storage immediately because Notion-hosted S3 signed URLs expire after one hour (`expiry_time`).
- Never assume recursive block-tree depth is shallow; traverse `has_children === true` blocks with an explicit `maxDepth` ceiling and per-sync request budget.

## 2. Defensive Property Parsing & Least-Privilege Workspace Hygiene

- Treat every Notion page property as optional and nullable (`prop?.title ?? []`, `prop?.status?.name ?? null`) because workspace editors can rename, clear, or add columns in the Notion UI at any time.
- Resolve database property IDs or validate required schema columns (`GET /v1/databases/{id}`) during sync startup so renamed columns raise clear schema-drift alerts rather than writing empty records.
- Grant Notion integrations access strictly to dedicated target databases/pages with read-only capabilities unless write mutations are explicitly required, keeping `NOTION_API_KEY` solely in secret storage.
- Normalize extracted Notion `rich_text` arrays by concatenating `plain_text` segments deterministically and recording `archived` / `in_trash` flags so deleted Notion rows propagate cleanly downstream.
- Deduplicate Notion webhook or polling syncs using `(page.id, page.last_edited_time)` version tuples so repeated polling ticks become cheap no-ops.
- Respect Notion relation pagination (`has_more` on relation properties exceeding 25 linked pages) by calling `GET /v1/pages/{page_id}/properties/{property_id}` when complete link graphs are required.
- Log Notion `request_id` and `code` (`rate_limited`, `object_not_found`, `validation_error`) on every non-2xx response to accelerate debugging.
