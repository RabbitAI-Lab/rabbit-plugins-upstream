# Changelog — cite-check

## Data update 2026-11-28 (no code change)

- Charlotin AI Hallucination Cases tracker re-read live 2026-11-28:
  2,387 cases, last updated 27 November 2026 (was 2,313, updated
  20 November 2026). Updated in SKILL.md and MEASUREMENTS.md.
- Live endpoints re-checked 2026-11-28: Crossref API returned the
  Walters & Wilder record (HTTP 200) and OpenAlex returned the same
  record (HTTP 200) — both live, no rate-limit block from the
  crawler this time (2026-11-21 saw OpenAlex/Semantic Scholar 429s).
- Tests re-run 2026-11-28: 21/21 green. No version bump.

## v0.1.0 — data update 2026-11-21 (no code change)

- Charlotin tracker figure updated: 2,306 decisions (16 Nov 2026) →
  2,313 decisions (20 Nov 2026, read live from the tracker).
- Endpoints re-checked 2026-11-21: Crossref 200, CourtListener 401
  (auth required, unchanged); OpenAlex and Semantic Scholar returned
  429 rate-limit from this VM, not an outage — their 200 status from
  2026-11-17 stands, nothing re-quoted from the 429.
- Tests re-run 2026-11-21: 21/21 green. No version bump.

## v0.1.0 — data update 2026-11-17 (no code change)

- Charlotin tracker figure updated: 1,762 cases (July 2026) →
  2,306 decisions (16 Nov 2026, read live from the tracker).
  The July 301-penalty count is dropped: no current penalty total
  could be verified.
- Endpoints re-verified 2026-11-17: Crossref 200, OpenAlex 200,
  Semantic Scholar 200, CourtListener 401 (auth required — the skill
  already reports that honestly instead of guessing).
- Tests re-run 2026-11-17: 21/21 green. No version bump.

## v0.1.0 (2026-11-11)

- First sample: general-draft scored verifier.
- Extracts DOIs, author-year citations, case names, percentages
  and quoted text, each with its verbatim quote from the draft.
- Checks against OpenAlex (Crossref fallback) and CourtListener;
  free, no key. `--offline` mode scores internal consistency only.
- Per-claim verdict VERIFIED / UNVERIFIED / CONTRADICTED with an
  evidence link, plus a one-line summary count.
- Number and quote matching against the source abstract
  (sentence-level, normalized), not existence-only.
- 21 tests, all passing (fixture-based, no network). Two real
  bugs found by the first run and fixed: a DOI kept its trailing
  period (7 tests failed), and a blocked CourtListener lookup
  read as "case not found" instead of "lookup unavailable".
- Demos: `samples/real-claims.md` (10/10 VERIFIED with
  `--fixtures`; live 9 VERIFIED + 1 UNVERIFIED — CourtListener
  is 403-blocked from this VM, reported honestly),
  `samples/fabricated-claims.md` (2/3/4, live).
