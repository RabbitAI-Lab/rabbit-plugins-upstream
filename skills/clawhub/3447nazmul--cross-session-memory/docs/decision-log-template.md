# Decision log template

One line per decision, newest first. This is the human-readable twin
of the `decision` records in the store — `export` generates the same
shape automatically.

```text
- 2026-11-11 | <scope>/<key> | <decision in one line> | source: <session or person>
```

A decision entry answers three questions: what was decided, when,
and where it came from. If any of the three is missing, the entry is
incomplete — find the source before storing it.
