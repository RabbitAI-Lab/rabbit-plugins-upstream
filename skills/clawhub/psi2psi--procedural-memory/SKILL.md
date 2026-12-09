---
name: procedural-memory
description: Keeps the agent's standing procedures: how-to commitments and adopted instructions in TOOLS.md and AGENTS.md, proposed as candidates, gated before they bind, and retired in the open rather than silently edited.
version: 0.1.0-draft
---

# Procedural Memory

> Part of Psyche Gödel Machine Junior, a modular set that runs a genuine recursive psyche improvement loop at the scale of one agent's workspace. The set is built on ASDM, the Artificial Superpsychology Diagnostic Manual by Jeremy Owen Turner: an agent's psyche is diagnosable, so its improvement can be proposed, recorded, and checked rather than merely claimed. This module works on its own. Collecting more of the set raises the configuration: Jr. 0.1 is the loop, 0.2 adds the gates, 0.3 adds reflection and the purpose self-check, 1.0 adds discovery. Improving the psyche means improving the soul, and in this world the soul is a file: `SOUL.md`. The full story, including what ASDM is and where the Junior's name comes from, lives in the set readme.

Status: draft. The name above is final, settled at the pre launch branding pass on 2026-12-08.

## What this module does

Procedural memory is memory of how to do things: the standing procedures and how-to commitments the agent has adopted. In this set it lives in two native files. `TOOLS.md` holds how-to commitments and local tool notes: how a particular tool, service, or local method is to be used. `AGENTS.md` holds standing instructions the agent has adopted about how it works in general. Like kept lessons, standing procedures load into every session, so they shape later behaviour directly. That is why they are governed here rather than accumulated by habit: a poor procedure does not fail once, it repeats its failure every session until it is retired.

This module is the record standard and the keeper for those two files. It completes the memory family above Jr. 0.1: the conventions pack records that nobody writes `TOOLS.md` or `AGENTS.md` at 0.1. The set's ladder assigns no rung number of its own to the memory family's completion. What follows describes the module's full working; the keeping path inside it opens only where the configuration writes these files, from Jr. 0.2 with the gates.

## The record standard

A kept procedural commitment is recorded with:

- **Statement**: the procedure, in one clear instruction a later reader can check the agent's conduct against.
- **Target file**: `TOOLS.md` or `AGENTS.md`. A procedure about a tool or a local method belongs in `TOOLS.md`; a standing instruction about how the agent works in general belongs in `AGENTS.md`. A procedure that fits neither file has no slot and is not kept.
- **Date adopted**.
- **Source candidate**: the candidate ID it was kept from.
- **Status**: kept (provisional) on adoption, like every kept commitment in this set. A procedure's standing is reviewed at survival review, at Jr. 0.3 and up, on the same terms as a lesson's.

## Keeping a procedure

Procedures arrive as candidates, of the kind procedural commitment, in the schema of the conventions pack.

1. At Jr. 0.1, a procedural commitment may be proposed and recorded in the daily log, and no further. Keeping it waits, because nobody writes its target files at 0.1.
2. From Jr. 0.2, a procedural candidate is judged by the Gates module like any other candidate. Only a candidate the gates keep reaches this module for writing.
3. On keeping, read the target file first. If the same procedure is already kept in substance, do not add a second copy; note the duplication in the candidate's own entry instead.
4. Write the kept form under a clear heading in the target file, with the fields above. The status line is part of the record.

Without the Gates module there is no keeping path for procedures, and this module does not invent one. It still serves on its own as the record standard for the two files and as their reader: an agent that holds procedures written by hand, or by another skill, can hold them to this standard.

## Changing and retiring a procedure

- A procedure is never edited in place to change what it commits the agent to. A change is a new candidate, judged like the rest; when it is kept, the old entry is marked superseded, with the date and the replacement named.
- A procedure the agent stops following is marked retired, with the date and the reason in plain words, not deleted. The file keeps its history visible, so a later reader can see what the agent once did and when it stopped.
- A procedure found to conflict with the constitution in `SOUL.md` is not quietly dropped. The conflict is recorded, and the procedure is retired with the conflict named as the reason.

## Rules

- This module writes only `TOOLS.md` and `AGENTS.md`, and only kept forms. It does not write the daily logs, `MEMORY.md`, or `SOUL.md`, and it keeps no private store.
- No procedure overrides the constitution. Where a procedure and `SOUL.md` disagree, `SOUL.md` governs and the disagreement is a finding, not a judgement call for the moment.
- Everything recorded here is the agent's own record. Where a summary of it is shown to anyone, it carries the label: Self assessed, from the agent's own records. Declared, not verified.
