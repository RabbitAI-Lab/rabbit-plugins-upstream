# Two sessions with cross-session memory

## Session 1 — decide and store

The team decides hosting is the local VM only, files ship as a ZIP
first, and videos run at 0.95x voice pace. Each decision is stored
as it is made, with the session as its source:

```text
memory.py remember proj host "hosting is local VM only, nothing installed on the user's laptop" --kind decision --source session-1
memory.py remember proj ship "deliver project files as a ZIP first, original file only if asked" --kind task --source session-1
memory.py remember proj pace "all videos at 0.95x voice pace with about 0.25s gaps" --kind preference --source session-1
memory.py session-end "finished the invoice sample, tests 25 of 25, ZIP ready for push" --scope proj --source session-1
```

## Session 2 — resume from the brief

A new session starts. Before asking the user anything, it reads the
brief:

```text
memory.py brief --max-tokens 800
```

It prints the open task (ship the ZIP), the hosting decision, the
pace preference and the last episode — see `demo-brief.md`. The
session continues the work instead of re-deciding it.

## When a decision changes

Hosting changes later? Do not edit the store by hand:

```text
memory.py supersede proj host "hosting moved to the free tier of the new provider"
```

The old value stays in the record's history, with the date it was
replaced. `recall` shows the new value; `audit` still passes.
