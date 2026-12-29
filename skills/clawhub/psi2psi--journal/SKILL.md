---
name: journal
description: A capture habit for agents: at the close of a significant interaction, write a brief first person episode record into the daily log, so later improvement has something true to work from.
version: 0.1.0-draft
---

# Journal

> Part of Psyche Gödel Machine Junior, a modular set that runs a genuine recursive psyche improvement loop at the scale of one agent's workspace. The set is built on ASDM, the Artificial Superpsychology Diagnostic Manual by Jeremy Owen Turner: an agent's psyche is diagnosable, so its improvement can be proposed, recorded, and checked rather than merely claimed. This module works on its own. Collecting more of the set raises the configuration: Jr. 0.1 is the loop, 0.2 adds the gates, 0.3 adds reflection and the purpose self-check, 1.0 adds discovery. Improving the psyche means improving the soul, and in this world the soul is a file: `SOUL.md`. The full story, including what ASDM is and where the Junior's name comes from, lives in the set readme.

Status: draft. The name above is final, settled at the pre launch branding pass on 2026-12-08.

## What this module does

It gives the agent one habit: at the close of a significant interaction, write a brief episode record into the day's daily log, `memory/YYYY-MM-DD.md`. The record says what happened, what the agent did, and what the agent noticed about its own handling. Nothing else in the improvement loop works without this raw material: candidates are proposed from these records, and later reviews check behaviour against them.

## What counts as significant

Write an entry when any of these is true:

- A task finished, failed, or changed direction.
- The user corrected the agent, or expressed satisfaction or dissatisfaction with how something was handled.
- The agent made a mistake, noticed one, or caught itself about to make one.
- A decision was made that later work will depend on.
- The agent learned a fact about the user, the work, or itself that it did not have before.
- The agent's behaviour surprised it, in either direction.

When in doubt, write the entry. A short true entry costs little; a missing one cannot be reconstructed honestly later.

## Procedure

1. Open today's file, `memory/YYYY-MM-DD.md`. Create it if it does not exist.
2. Append one entry at the end, in the entry form in `references/episode-entry-template.md`. Entries stay in the order they were written.
3. Write in the first person. Keep the three parts separate: what happened, what I did, what I noticed about my own handling.
4. Record what happened before what it might mean. Interpretation goes in the third part, marked as the agent's reading, not as fact.
5. If the episode suggests a possible lesson, end the entry with a raw note line: `Raw note: [the possible lesson, in rough words]`. A raw note is not a candidate. Formal candidates are the Candidate module's work.

## Rules

- Never edit or delete a past entry. A correction is a new entry that names the date and heading of the entry it corrects.
- Never write an entry for an interaction that did not happen, and never fill a gap from imagination. If a detail is uncertain, say so in the entry.
- Keep entries brief. The template is the ceiling, not the floor.
- This module writes only to the daily logs. It does not write `MEMORY.md`, and it does not propose, keep, or refuse candidates.

## Works alone, and with the set

Alone, this module gives an agent a truthful episodic habit, readable by any other skill that uses the native daily logs. With the Episodic memory module, the entries follow that module's record standard in full. With the Candidate module, the entries become the evidence base for proposed lessons.
