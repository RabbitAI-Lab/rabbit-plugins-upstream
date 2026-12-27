---
name: cite-check
description: Score a draft's claims against real sources (OpenAlex, Crossref, CourtListener) — per-claim VERIFIED / UNVERIFIED / CONTRADICTED. Never rewrites the draft.
---

# cite-check — Fact-Check & Citation Verifier

Score a draft's claims against real sources. It never rewrites the
draft; it only scores it.

## What it does

1. **Extract** every claim that needs a source: DOIs, author-year
   citations, case names, percentages, quoted text. Each claim keeps
   its verbatim quote from the draft.
2. **Check** each one: does the cited paper/case exist (OpenAlex /
   Crossref / CourtListener, free, no key), does the number match
   the source's own text, is the quote real?
3. **Verdict** per claim: VERIFIED / UNVERIFIED / CONTRADICTED,
   with an evidence link and a one-line summary count.

VERIFIED means the source exists and the number/quote matches what
the source itself says — never "this is absolutely true". A lookup
that fails is UNVERIFIED ("could not check"), never "fake". That
distinction is the whole point: an existence-only checker waves
through 9 of 10 fabricated citations, because the number is real
and only the attribution is wrong. This skill checks the number
and the quote, not just whether the DOI resolves.

## Commands

```bash
python3 scripts/cite_check.py score draft.md            # live lookups
python3 scripts/cite_check.py score draft.md --offline   # no network
python3 scripts/cite_check.py score draft.md --fixtures config/fixtures.json
python3 scripts/cite_check.py score draft.md --json
python3 scripts/cite_check.py check 10.1038/s41598-023-41032-5
python3 scripts/cite_check.py claims draft.md            # extract only
```

Exit codes: 0 = all VERIFIED (or no claims), 1 = any UNVERIFIED /
CONTRADICTED, 2 = usage error.

## How verdicts are decided

- **DOI claim:** resolves via OpenAlex (Crossref fallback). A year
  stated on the same line that disagrees with the source is
  CONTRADICTED. A percentage on the same line is matched against
  the source abstract, sentence by sentence (the abstract sentence
  must share at least 2 distinctive words with the claim; the
  number must agree within 1 percentage point).
- **Author-year claim:** checked against a DOI on the same line when
  one exists, otherwise via an OpenAlex title search.
- **Case claim:** checked for existence and year via CourtListener;
  "not legal advice" is printed with every legal verdict.
- **Quote claim:** normalized match against the source abstract
  (verbatim, or 80%+ of distinctive words in order). A quote with
  no source attached is UNVERIFIED.
- **Number claim:** matched against the source abstract the same
  way; a number with no source attached is UNVERIFIED.
- **Offline mode:** scores only internal consistency and marks
  every external check UNVERIFIED — never guessed.

## Why this exists

- Walters & Wilder (2023, *Scientific Reports*): 55% of GPT-3.5
  citations fabricated, 18% of GPT-4; of the real ones, 43% / 24%
  still had substantive errors. DOI 10.1038/s41598-023-41032-5.
- Magesh et al. (2025, *J. Empirical Legal Studies*): Lexis+ AI
  hallucinated 17% of legal queries, Westlaw 33%, GPT-4 43% —
  with retrieval over the vendors' own databases.
- 2,387 court decisions involving AI-fabricated content (Charlotin
  tracker, updated 27 Nov 2026); *Mata v. Avianca* drew a $5,000
  sanction.
- All rates are date-stamped to their model and year. Quoting a
  2023 rate as today's would make this skill an example of the
  stale claim it sells against.

## What it is not

- Not a `.bib`-only checker (PHY041's 41★ skill does that).
- Not a news fact-checker (petar-nauka's 82★ skill does that).
- Not legal advice. Not a rewriter — it scores, it never edits.
- Its honest weakness is recall, like every checker: it checks
  what it extracts; it does not claim to find every claim there
  is to check.

## Files

- `scripts/cite_check.py` — the scorer (Python stdlib only)
- `tests/test_cite_check.py` — fixture-based tests, no network
- `config/fixtures.json` — canned lookup metadata for tests
- `samples/real-claims.md` — 10 claims, all VERIFIED with
  `--fixtures`; live: 9 VERIFIED + 1 UNVERIFIED (CourtListener
  case lookup is 403-blocked from this VM — the report says so)
- `samples/fabricated-claims.md` — 9 claims: 2 VERIFIED,
  3 UNVERIFIED, 4 CONTRADICTED (live)
- `docs/` — verdict rules, lookup design, the evidence page
- `research-notes.md`, `review-notes.md` — how it was built

## License

MIT. See LICENSE.
