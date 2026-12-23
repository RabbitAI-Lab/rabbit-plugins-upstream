---
name: cross-session-memory
description: |
  Give an AI agent memory across sessions with plain files: remember a
  fact, decision, preference, task or outcome, recall it in a later
  session, resume with a short brief, supersede old values without
  losing history, forget on request, and expire stale records. No
  server, no vector database, no API key, no cloud cost. Use when an
  agent keeps starting from zero, repeats questions it already asked,
  or needs to pick up yesterday's task where it stopped.
license: MIT
metadata:
  version: "0.1.0"
---

# Cross-Session Memory

Agents forget everything when the session ends. This skill gives them a
memory that survives: one plain JSON store plus a human-readable mirror,
readable in a text editor and diffable in git. Version 0.1.0 — sample
build, measured in `MEASUREMENTS.md`.

## Run it

Stdlib Python only. No install, no key, no network call, nothing billed
by the tool itself.

```text
python3 scripts/memory.py --store .agent-memory/memory.json <command>
```

The store lives in the project it describes, so each project remembers
its own work and nothing leaks across projects unless you ask it to.

## The three jobs

**Remember on purpose.** Store only what a later session will need:
decisions, open tasks, preferences, outcomes, facts that change how
work is done. A transcript is not a memory — if it would not change a
future decision, do not store it.

**Resume with a brief.** Start every session with `brief`. It prints
open tasks, recent decisions, preferences, key facts and the last
session's episode, under a token budget (default ~800). Read it before
asking the user anything the brief already answers.

**Correct, never overwrite silently.** `supersede` replaces a value
and keeps the old one in history. `forget` removes it from recall and
keeps a tombstone. `expire` clears records past their TTL. Nothing is
deleted without a trace.

## Commands

```text
memory.py init                                   # create an empty store
memory.py remember <scope> <key> <text>          # --kind fact|decision|preference|task|outcome, --confidence 0-1, --ttl-days N, --source S
memory.py recall [--query Q] [--scope S] [--limit N] [--json]
memory.py brief [--scope S] [--max-tokens N]     # session-resume packet
memory.py forget <scope> <key>                   # tombstone, history kept
memory.py supersede <scope> <key> <new-text>     # old value kept in history
memory.py expire                                 # clear records past TTL
memory.py session-end <summary> [--scope S]     # log an episode summary
memory.py audit                                  # duplicates + leaked secrets
memory.py export [--output PATH]                 # human-readable MEMORY.md
memory.py status                                 # counts and store size
```

Scopes keep tenants apart: `recall --scope alpha` never returns `beta`
records. A duplicate active key is refused — use `supersede` instead.

## What never gets stored

Secrets. `remember` and `supersede` refuse text that looks like an API
key, a GitHub/Slack token, an AWS key, a private key, a bearer token,
or a `password = ...` assignment (exit 2, nothing written). `audit`
re-scans the whole store for the same patterns. If a secret ever reaches
the store some other way, `audit` fails and says which record holds it.

## Why files, not a memory server

Mem0 (69,564 stars, verified 2026-11-28), Letta (25,570) and
Zep/Graphiti (33,151) are serious tools — and all three need a server
or a managed service, a vector store or a graph, and a monthly bill
($19–$249/mo tiers). This skill is the opposite trade: keyword-ranked
recall over a file you can open, edit in any editor, and commit to
git. It cannot do semantic search and it never pretends to. For a
solo builder or a small team whose memory is a few hundred records,
the file wins on cost, on inspectability, and on the fact that the
memory is still readable when the service is not.

Known limits (v0.1.0): recall is keyword overlap, not embeddings;
brief token counts are estimated (chars / 4); the store is one file,
so two writers at the same instant can race — one writer at a time
is the rule. See `review-notes.md` for the full list.
