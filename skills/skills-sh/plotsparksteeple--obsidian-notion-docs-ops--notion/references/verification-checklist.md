# Notion — Pre-Release Verification Checklist

## 1. Configuration & Baseline Gates

- [ ] Every Notion API request sets an explicit `Notion-Version: 2022-06-28` header and loads `NOTION_API_KEY` from environment variables.
- [ ] Cursor pagination loops check both `has_more` and `next_cursor` while enforcing `page_size <= 100` and a hard `maxPages` ceiling.
- [ ] HTTP `429` responses honor `Retry-After` headers with clamped backoff and proactive `>= 350ms` inter-page pacing.
- [ ] Property extractors handle null/missing `title`, `status`, and `rich_text` arrays without throwing `TypeError`.
- [ ] Incremental sync queries filter by `last_edited_time` and propagate `archived` page flags to downstream stores.

## 2. Runtime & Reliability Verification

- [ ] Simulated HTTP `429` with `Retry-After: 2` pauses cleanly and completes pagination without dropping cursor state.
- [ ] Multi-page databases (> 100 rows) sync all pages deterministically and stop immediately when `has_more` becomes `false`.
- [ ] Pages with empty titles or cleared status pills deserialize safely to fallback values without aborting the batch.
