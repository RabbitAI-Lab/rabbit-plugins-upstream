# Wiki format

## Pages

One page per person, theme, pattern or decision. Use plain lowercase filenames:
`wiki/themes/unfinished-work.md`.

```markdown
---
type: theme
updated: 2026-03-14
---

# Unfinished work

One or two sentences on what this page covers.

## Claims

- [stated] I start a new painting when the last one stops feeling good.
  - "I got bored and started the blue one" ([[raw/entries/2026-03-02]])
- [confirmed] Comparing my work with other people's comes first.
  - "saw hers and just lost interest in mine" ([[raw/entries/2026-03-09]])

## Earlier

- 2026-01-05 to 2026-03-02: I stop because I run out of time.
  - "never enough hours" ([[raw/entries/2026-01-05]])

## Related

- [[wiki/people/sam|Sam]]
```

- `type` is `person`, `theme`, `pattern` or `decision`.
- `[stated]` means they said it. `[confirmed]` means you suggested it and they
  clearly agreed. There is no label for your own guesses, because those don't go
  in the wiki.
- Under each claim, put at least one exact quote and a link to its source.
- Replaced claims move to **Earlier** with dates.

A decision page also records the options, what they chose, why, and later how it
turned out.

## Links

Write links from the journal folder, with a short name when the path is long:
`[[wiki/themes/unfinished-work|unfinished work]]`. If a page moves, update the
links to it.

## Index

`wiki/index.md` lists every page once, with a line about it:

```markdown
# Index

## Themes
- [[wiki/themes/unfinished-work|Unfinished work]]: why paintings stall
```

## Log

`wiki/log.md` is added to, never rewritten:

```markdown
## [2026-03-14] ingest | raw/entries/2026-03-09
Updated: unfinished-work. Skipped: errands.
```

## Entries

```markdown
---
date: 2026-03-09
---

# 2026-03-09

## 9:40 PM

Their words, exactly.
```

Mood and energy fields are fine if they want them. Ask; don't fill them in
yourself.

## Session quotes

```markdown
---
date: 2026-03-11
source: hermes
session: 20260311_ab12cd
---

- 8:15 PM: "I always say I'll call her after this one's done"
```
