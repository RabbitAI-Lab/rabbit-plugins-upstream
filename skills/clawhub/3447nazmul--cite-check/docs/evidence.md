# The evidence behind cite-check

All numbers below were re-verified live on 2026-11-11. Every rate
is date-stamped to its model and year.

## The fabrication rate is measured, not a vibe

- Walters & Wilder (2023, *Scientific Reports*), DOI
  10.1038/s41598-023-41032-5: hand-checked 636 references in 84
  AI-written literature reviews on 42 topics. **55% of GPT-3.5
  citations fabricated, 18% of GPT-4.** Of the citations that
  were real, **43% (GPT-3.5) / 24% (GPT-4) still contained
  substantive errors** (wrong volume, pages, year, author).
- Magesh et al. (2025, *J. Empirical Legal Studies*), DOI
  10.1111/jels.12413: Lexis+ AI hallucinated on **17%** of legal
  queries, Westlaw AI-Assisted Research on **33%**, GPT-4 on
  **43%** — with retrieval over the vendors' own case-law
  databases.
- A 2026 review (Misra & Udandarao) reports hallucination from
  18% (GPT-4) up to **88% in legal contexts**.

## The consequences are real

- Charlotin tracker (HEC Paris, as of July 2026): **1,762 court
  cases across 39 countries** involving AI-fabricated content,
  **301 with monetary penalties**.
- *Mata v. Avianca* (S.D.N.Y., 2023): six fabricated opinions,
  **$5,000** sanction, bad-faith finding. A 2026 Oregon case
  drew a combined $110,000 fine for 23 fabricated citations.
- CNET used AI to write 77 articles, then corrected 41 — a 53%
  correction rate.

## Why existence is not enough

AttestAlly's own measurement: an "does it exist?" checker waves
through **9 of 10 fabricated citations** — the number is real,
only the attribution is wrong (a real PMID pointing at an
unrelated paper). Their existence-only checker still shipped
48% of mis-attributed cites. That is the design lesson this
skill is built on: check the number and the quote against the
source's own text.

## The honest update

Newer models fabricate less — but the improvement is measured
with browsing enabled, and the rate has never once been zero.
Quoting a 2023 rate as today's would make this file an example
of the stale claim the skill sells against.

## Sources

- https://www.aiwritingtips.com/blog/does-chatgpt-make-up-sources/
- https://www.attestally.com/evidence
- OpenAlex: api.openalex.org/works/doi:10.1038/s41598-023-41032-5
