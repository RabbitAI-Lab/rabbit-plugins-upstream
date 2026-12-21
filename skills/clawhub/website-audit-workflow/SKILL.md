---
name: website-audit-workflow
description: Inspect a public website for redesign opportunities and static form markup evidence. Use for a quick website audit, lead research, or a non-submitting contact form sanity check.
---

# Website audit workflow

1. Inspect only public pages in scope. Note visible layout problems, mobile overflow and unclear calls to action, with page URLs and evidence.
2. Inspect public form markup without filling or submitting the form. Record visible labels and the apparent handler or action. Describe evidence using these cautious categories:
   - `WORKING_HANDLER`: a valid explicit destination, recognizable form embed or submission handler is present. This does not prove delivery.
   - `BROKEN`: an explicitly dead destination (such as a fragment or placeholder domain) with no detected handler for that form. Record the evidence and verify manually before asserting failure.
   - `UNKNOWN_JS`: no form, or no decisive evidence. An absent or empty action alone is not a defect.
   - For multiple forms, report each separately. For the page, a broken form takes precedence, then a detected handler, then unknown.
3. Report observations and uncertainty separately. Do not send messages, submit forms, infer actual conversion rates or treat static markup as proof of end-to-end behavior.
