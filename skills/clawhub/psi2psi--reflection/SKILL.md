---
name: reflection
description: The periodic review pass for a diagnosable agent: re-reads the journal and the daily logs, feeds new candidate material to the loop, and runs the survival review that decides whether a kept lesson actually changed behaviour.
version: 0.3.0-draft
---

# Reflection

> Part of Psyche Gödel Machine Junior, a modular set that runs a genuine recursive psyche improvement loop at the scale of one agent's workspace. The set is built on ASDM, the Artificial Superpsychology Diagnostic Manual by Jeremy Owen Turner: an agent's psyche is diagnosable, so its improvement can be proposed, recorded, and checked rather than merely claimed. This module works on its own. Collecting more of the set raises the configuration: Jr. 0.1 is the loop, 0.2 adds the gates, 0.3 adds reflection and the purpose self-check, 1.0 adds discovery. Improving the psyche means improving the soul, and in this world the soul is a file: `SOUL.md`. The full story, including what ASDM is and where the Junior's name comes from, lives in the set readme.

Status: draft. The name above is final, settled at the pre launch branding pass on 2026-12-08.

## What this module does

Reflection is the set's periodic review pass, arriving at Jr. 0.3. It has two jobs.

The first is pattern reading: re-read the journal and the daily logs since the last pass, and record what recurs: failures that repeat, corrections that return, successes worth repeating on purpose. Those observations are written into the daily log as episode material for the Candidate module. This module observes and records; it does not draft candidates itself.

The second job is the survival review, the set's behavioural check, and it is the reason this module exists. A lesson kept earlier in the loop enters as kept (provisional), and admission is not verification. The survival review is where the set finds out, from the agent's own record, whether a kept lesson actually changed later behaviour. Behaviour means the agent doing something differently later because of the lesson, evidenced in its own logs and journal, not the agent stating that it learned.

## The survival review

The review is periodic, not a gate. It blocks nothing at adoption; it governs the status a kept lesson carries afterwards. Measuring behaviour change is the priority inside the review, ahead of every other question the review asks.

For each kept lesson due for review:

1. Re-read the daily logs from the date the lesson was kept to today, in full for the topics the lesson touches.
2. Count three things, against the lesson's recorded target behaviour:
   - Whether the failure the lesson targeted recurred.
   - Whether the user corrected the agent on that topic again.
   - Whether the lesson was actually invoked in later work: cited, applied, or visibly followed in a later episode.
3. Reach one of three outcomes:
   - **verified**: the record shows the behaviour change the lesson aimed at. The targeted failure did not recur across the review period, and the lesson's trace is present in later work. Only a lesson measured this way may carry the status verified, and only verified lessons count as verified improvement in the set's reporting.
   - **kept (provisional)**: the measurement cannot be made, or the evidence is not known. The topic did not arise, the record is too thin, or the traces do not settle the question either way. The lesson rests in this explicitly labelled provisional state, in limbo in the ruling's own word, and is never counted as verified improvement. Provisional is an honest resting state, not a failure.
   - **retired**: the record shows the lesson did not take. The targeted failure recurred as before, or the lesson left no trace in later work across a period where it should have applied. The lesson is retired, with the retirement and its reason recorded.
4. Append the review entry to the lesson's review note in `MEMORY.md`, dated, never overwritten, and update the lesson's status line to match the outcome.
5. Record the outcome in the public log, with the deciding layer recorded as survival review, and, if the KPI module is installed, as ledger events: lesson survival checked, and lesson verified or lesson retired where those outcomes were reached.

## Cadence

The review runs on a period set as a configuration value the user can read. For the first version, the Junior's cadence is adopted (Jeremy Owen Turner, pre launch review, 2026-12-08): the survival review runs every two weeks. A lesson is due for review when at least one full period, two weeks in the first version, has passed since it was kept, or since its last review.

## Rules

- The review reads the agent's own records only: the daily logs, the journal, and the kept lessons. Its findings carry the label: Self assessed, from the agent's own records. Declared, not verified.
- A review that finds nothing measurable says so, lesson by lesson. Thin evidence is reported as thin evidence, never rounded up into a verdict.
- The review changes statuses and appends notes. It does not edit a lesson's statement: a lesson whose wording needs to change is material for a new candidate, and the old lesson is retired or superseded through that route.
- The review's outcomes are the only route to the status verified anywhere in the set. No other module, and no earlier step, may grant it.
