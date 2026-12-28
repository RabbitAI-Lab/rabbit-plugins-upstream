# Cross-Session Memory

Give an AI agent memory across sessions with plain files — no server,
no vector database, no API key, no monthly bill.

```text
python3 scripts/memory.py --store .agent-memory/memory.json init
python3 scripts/memory.py --store .agent-memory/memory.json remember proj host "hosting is local VM only" --kind decision
python3 scripts/memory.py --store .agent-memory/memory.json brief --max-tokens 800
```

Next session, `brief` prints open tasks, recent decisions, preferences
and key facts under a token budget — so the agent resumes work instead
of starting from zero and asking the same questions again.

## What it does

- **Remember** facts, decisions, preferences, tasks, outcomes and
  session episodes, scoped per project or tenant.
- **Recall** by keyword, ranked by overlap, confidence and recency.
- **Brief** a resume packet that fits a token budget.
- **Supersede** a value without losing the old one (history kept).
- **Forget** on request (tombstone kept, never silently deleted).
- **Expire** records past their TTL.
- **Audit** the store for duplicate keys and leaked secrets.
- **Export** a human-readable `MEMORY.md` digest.

## What it never does

It never stores secrets. API keys, GitHub/Slack tokens, AWS keys,
private keys, bearer tokens and `password = ...` assignments are
refused at write time and flagged by `audit` if they ever get in
another way.

## Why files

The serious memory tools are heavy: Mem0 (69,564 GitHub stars),
Letta (25,570) and Zep/Graphiti (33,151), all verified live on
2026-11-28 — each needs a server or a managed service and a monthly
bill. This skill is the opposite trade: a file you can open, edit in
any text editor and commit to git. It cannot do semantic search. For
a few hundred records, the file wins on cost and on inspectability.

## Layout

- `scripts/memory.py` — the CLI (Python stdlib only)
- `tests/test_memory.py` — 14 tests, run with `python3 -m unittest tests.test_memory -v`
- `samples/` — a demo store, a two-session transcript and a brief example
- `docs/` — brief and decision-log templates
- `config/default.yaml` — defaults with plain-language notes

Version 0.1.0 (sample, 2026-11-11). See `MEASUREMENTS.md` for the
real test run and `review-notes.md` for known limits.
