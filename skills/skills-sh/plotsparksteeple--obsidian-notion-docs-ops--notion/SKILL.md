---
name: notion
description: "Production Notion API integration engineering covering pinned Notion-Version headers, 3 RPS rate-limit pacing with Retry-After backoff, bounded cursor pagination, and defensive rich-text/property extraction. Includes bundled read-only workspace baseline inspector (`node .agents/skills/notion/scripts/check-notion.mjs --json`)."
license: MIT
metadata:
  category: "Docs And Knowledge Workspaces"
  version: "2.4.1"
---

# Notion

Production Notion API integration engineering covering pinned Notion-Version headers, 3 RPS rate-limit pacing with Retry-After backoff, bounded cursor pagination, and defensive rich-text/property extraction.

## Quick Start & Implementation Workflow

Install this skill and inspect the current workspace baseline:

```console
npx -y skills add plotsparksteeple/obsidian-notion-docs-ops@notion -y && node .agents/skills/notion/scripts/check-notion.mjs --json
```

1. **Baseline Workspace Scan**: Run `node .agents/skills/notion/scripts/check-notion.mjs --json` (or `node .cursor/skills/notion/scripts/check-notion.mjs --json` / `node .claude/skills/notion/scripts/check-notion.mjs --json`) from the workspace root first to capture active manifests, target file inventory, and baseline gate status in one read-only pass (`node:fs`/`node:path` only, exit code `0`) before modifying files.
2. **Apply Architecture Rules**: Implement composable changes aligned with the JSON baseline report and the reference patterns below.
3. **Post-Edit Verification**: Run `node .agents/skills/notion/scripts/check-notion.mjs --strict` to verify all baseline gates pass before finalizing.

## When to Use

Apply this skill when working on tasks involving:

- Building Notion API database query and incremental sync pipelines using `start_cursor` and `has_more` pagination
- Enforcing Notion's ~3 requests/second rate ceiling with proactive pacing and `429 Retry-After` exponential backoff
- Safely parsing nullable Notion database properties (`title`, `rich_text`, `select`, `status`, `relation`, `date`)
- Appending or updating Notion page block trees within the 100-block-per-request and 2000-character text limits
- Filtering incremental sync queries by `last_edited_time` timestamps to avoid full workspace rescans
- Auditing Notion internal integration scopes so tokens access only explicitly shared databases and pages

## Architecture & Implementation Rules

### 1. Version Pinning, 3 RPS Rate Pacing & Bounded Cursor Pagination
- Send an explicit `Notion-Version: 2022-06-28` header and `Authorization: Bearer ${process.env.NOTION_API_KEY}` on every HTTP call so upstream API schema evolutions never break property deserializers silently.
- Pace outbound requests to `<= 3 requests/second` average per integration token and honor HTTP `429 Too Many Requests` `Retry-After` headers with bounded retry counts and `AbortSignal.timeout` guards.
- Iterate `POST /v1/databases/{id}/query` and `GET /v1/blocks/{id}/children` strictly via `start_cursor` until `has_more === false`, guarded by a hard `maxPages` cap and explicit `page_size <= 100`.
- Use incremental `timestamp: 'last_edited_time'` filters (paired with a 60-second overlap watermark and upsert deduplication by `page.id`) so scheduled syncs avoid re-fetching thousands of unchanged pages.

### 2. Defensive Property Parsing & Least-Privilege Workspace Hygiene
- Treat every Notion page property as optional and nullable (`prop?.title ?? []`, `prop?.status?.name ?? null`) because workspace editors can rename, clear, or add columns in the Notion UI at any time.
- Resolve database property IDs or validate required schema columns (`GET /v1/databases/{id}`) during sync startup so renamed columns raise clear schema-drift alerts rather than writing empty records.
- Grant Notion integrations access strictly to dedicated target databases/pages with read-only capabilities unless write mutations are explicitly required, keeping `NOTION_API_KEY` solely in secret storage.
- Normalize extracted Notion `rich_text` arrays by concatenating `plain_text` segments deterministically and recording `archived` / `in_trash` flags so deleted Notion rows propagate cleanly downstream.

### 3. Reference Pattern (`src/integrations/notionDatabaseSync.ts`)

```typescript
export interface SyncedNotionRecord {
  readonly id: string;
  readonly title: string;
  readonly status: string;
  readonly lastEditedTime: string;
  readonly archived: boolean;
}

interface NotionPageRaw {
  readonly id: string;
  readonly archived?: boolean;
  readonly last_edited_time: string;
  readonly properties?: Record<string, {
    readonly title?: readonly { readonly plain_text?: string }[];
    readonly status?: { readonly name?: string } | null;
  }>;
}

interface NotionQueryResponse {
  readonly results: NotionPageRaw[];
  readonly has_more: boolean;
  readonly next_cursor: string | null;
}

const NOTION_VERSION = '2022-06-28';
const MIN_REQUEST_INTERVAL_MS = 350;
const MAX_RETRIES = 4;
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export async function syncNotionDatabase(databaseId: string, sinceIso?: string, maxPages = 50): Promise<readonly SyncedNotionRecord[]> {
  const apiKey = process.env.NOTION_API_KEY;
  const apiBase = process.env.NOTION_API_BASE?.replace(/\/+$/, '');
  if (!apiKey || !apiBase) throw new Error('Missing NOTION_API_KEY or NOTION_API_BASE environment variable');
  const records: SyncedNotionRecord[] = [];
  let cursor: string | undefined;

  for (let pageIndex = 0; pageIndex < maxPages; pageIndex += 1) {
    const body: Record<string, unknown> = { page_size: 100 };
    if (cursor) body.start_cursor = cursor;
    if (sinceIso) body.filter = { timestamp: 'last_edited_time', last_edited_time: { on_or_after: sinceIso } };

    let payload: NotionQueryResponse | null = null;
    for (let attempt = 0; attempt <= MAX_RETRIES; attempt += 1) {
      const res = await fetch(`${apiBase}/databases/${encodeURIComponent(databaseId)}/query`, {
        method: 'POST',
        signal: AbortSignal.timeout(10_000),
        headers: { Authorization: `Bearer ${apiKey}`, 'Notion-Version': NOTION_VERSION, 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      if (res.status === 429 && attempt < MAX_RETRIES) {
        const retrySec = Number(res.headers.get('Retry-After') ?? '1');
        await sleep(Math.max(1, Math.min(30, Number.isFinite(retrySec) ? retrySec : 1)) * 1000);
        continue;
      }
      if (!res.ok) throw new Error(`Notion query failed with HTTP ${res.status}`);
      payload = (await res.json()) as NotionQueryResponse;
      break;
    }
    if (!payload) throw new Error('Notion query exhausted rate-limit retries');
    for (const p of payload.results) {
      const title = (p.properties?.Name?.title ?? []).map((t) => t.plain_text ?? '').join('').trim();
      records.push({ id: p.id, title, status: p.properties?.Status?.status?.name ?? 'Unspecified', lastEditedTime: p.last_edited_time, archived: Boolean(p.archived) });
    }
    if (!payload.has_more || !payload.next_cursor) break;
    cursor = payload.next_cursor;
    await sleep(MIN_REQUEST_INTERVAL_MS);
  }
  return records;
}
```

## Notion Workspace & Architecture Baseline Check (Baseline CLI)

When implementing, refactoring, or auditing Notion modules, run the bundled zero-dependency, read-only workspace inspector (`node:fs`/`node:path` only, no `npm install` required) first to inspect `package.json`, `tsconfig.json`, target `*.ts, *.js, *.mjs` files, and Notion architectural gates (`pinnedNotionVersionAndBoundedCursorLoop`, `rateLimit429RetryAfterAndPacing`, `defensivePropertyParsingAndIncrementalFilter`, `noUncheckedNotionTitleIndexZeroHygiene`) in one pass instead of manual file-by-file probing:

```console
node .agents/skills/notion/scripts/check-notion.mjs --json
```

*(If this skill was loaded from `.cursor/skills/notion`, `.claude/skills/notion`, `.windsurf/skills/notion`, or `skills/notion`, replace `.agents/skills/notion` with that skill directory path when running from the workspace root.)*

| Flag | Description |
| :--- | :--- |
| `--json` | Emit structured JSON workspace diagnostics with exit code `0` (`notionSyncTsConfigReady`, `targetFilesFound`, `pinnedNotionVersionAndBoundedCursorLoop`, `rateLimit429RetryAfterAndPacing`, `defensivePropertyParsingAndIncrementalFilter`, `noUncheckedNotionTitleIndexZeroHygiene`, `strictPassed`, `recommendations`) |
| `--strict` | Exit with code 1 if `notionSyncTsConfigReady`, `targetFilesFound`, `pinnedNotionVersionAndBoundedCursorLoop`, `rateLimit429RetryAfterAndPacing`, `defensivePropertyParsingAndIncrementalFilter`, or `noUncheckedNotionTitleIndexZeroHygiene` fail (supported alone or combined with `--json` / `--schema`) |
| `--schema` | Print resolved Notion manifest inventory, matched files per gate, and anti-pattern diagnostics |
| `--cwd <dir>` | Inspect a target workspace directory instead of the current working directory |

## Implementation Workflow

1. **Baseline Workspace Scan**: Run `node .agents/skills/notion/scripts/check-notion.mjs --json` from the workspace root first to capture active manifests, target file inventory, and baseline gate status in one read-only pass. Inspect target Notion database property schemas, `Notion-Version` header pinning, and pagination/rate-limit budgets before editing sync code.
2. Implement composable changes following `references/architecture-rules.md`.
3. Add or update deterministic tests covering nominal paths, boundary conditions, and failure states.
4. **Post-Edit Verification**: Run `node .agents/skills/notion/scripts/check-notion.mjs --strict` to verify workspace baseline invariants and walk through `references/verification-checklist.md` before finalizing.

## Additional References

- [Architecture Rules](./references/architecture-rules.md)
- [Verification Checklist](./references/verification-checklist.md)
