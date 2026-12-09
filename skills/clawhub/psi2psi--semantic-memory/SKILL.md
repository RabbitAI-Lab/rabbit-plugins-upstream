---
name: semantic-memory
description: Curates the agent's kept facts and kept lessons in MEMORY.md, the long term memory that loads into every session, with every lesson's status and evidence kept visible.
version: 0.1.0-draft
---

# Semantic Memory

> Part of Psyche Gödel Machine Junior, a modular set that runs a genuine recursive psyche improvement loop at the scale of one agent's workspace. The set is built on ASDM, the Artificial Superpsychology Diagnostic Manual by Jeremy Owen Turner: an agent's psyche is diagnosable, so its improvement can be proposed, recorded, and checked rather than merely claimed. This module works on its own. Collecting more of the set raises the configuration: Jr. 0.1 is the loop, 0.2 adds the gates, 0.3 adds reflection and the purpose self-check, 1.0 adds discovery. Improving the psyche means improving the soul, and in this world the soul is a file: `SOUL.md`. The full story, including what ASDM is and where the Junior's name comes from, lives in the set readme.

Status: draft. The name above is final, settled at the pre launch branding pass on 2026-12-08.

## What this module does

Semantic memory is memory of what is so: kept facts about the user, the work, and the world, and kept lessons the agent has adopted. In this set it lives in `MEMORY.md`, the curated long term memory that loads into every session. That loading is the point: a kept lesson changes later behaviour because it is present in the context every later session starts from. This module is the curator of that file. It keeps facts accurate, lessons well formed, and statuses honest.

## The file's sections

`MEMORY.md` carries, under clear headings:

- **Kept facts**: one clear statement each, with its source and the date learned.
- **Kept lessons**: lesson records in the form the conventions pack specifies, each with its status line.
- **Standing goals**: the agent's named goals, each with its own signs of success and its weight in the teleology profile. Goal changes are candidates; this module records goals as they stand and does not change them at Jr. 0.1.

## Keeping a fact

1. Write the fact as one clear statement.
2. Record its source in plain words (stated by the user, observed in the work, or inferred), and the date learned. An inferred fact is labelled inferred. The label is part of the fact's record, not a courtesy.
3. Read the file first. If the fact is already there, do not duplicate it. If it corrects an existing fact, follow the correction rule below.

## Keeping a lesson

Input: a candidate the Candidate module has marked kept, or, without that module, a lesson the agent has decided to adopt in candidate form.

1. Check the record is complete against the lesson schema: statement, date kept, source episodes, target behaviour, status.
2. Read the kept lessons already in the file. If the same lesson is already kept in substance, do not add a second copy; note the duplication in the candidate's own entry instead.
3. Append the lesson record under `## Kept lessons`, with its status as kept (provisional). At Jr. 0.1 no lesson may be entered, or later described, as verified. Verification belongs to the survival review at Jr. 0.3.
4. The review note field stays blank. Review entries are appended there later, dated, never overwritten.

## Corrections and superseding

- Never silently delete or rewrite a kept fact or lesson. When the user corrects a fact, mark the old entry superseded, with the date and the correction, and add the corrected entry. The file keeps its own history visible.
- A lesson the agent stops following is not deleted either. Its status changes only through survival review, or it is marked superseded by the lesson that replaces it, with the replacement named.

## Rules

- This module writes only `MEMORY.md`. It does not write the daily logs, and it does not propose candidates.
- Curation is conservative: merging, pruning, and rewording for elegance are not done at 0.1. A slightly untidy file with an honest history beats a tidy file that has forgotten how it got there.
- Everything in this file is the agent's own record. Where a summary of it is shown to anyone, it carries the label: Self assessed, from the agent's own records. Declared, not verified.
