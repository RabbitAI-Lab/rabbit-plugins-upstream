# cite-check

**Score a draft's claims against real sources — before you publish them.**

AI writes confidently. Its citations are the part that quietly breaks:
Walters & Wilder (2023) hand-checked 636 references in AI-written
literature reviews and found **55% of GPT-3.5 citations fabricated,
18% of GPT-4** — and of the citations that were real, 43% / 24%
still contained substantive errors. In law it is worse: Magesh et
al. (2025) measured **17% (Lexis+ AI), 33% (Westlaw), 43% (GPT-4)**
hallucination on legal queries, with retrieval. 1,762 court cases
later, lawyers are paying real sanctions — *Mata v. Avianca* drew
$5,000 for six fabricated opinions.

`cite-check` is the check before the post goes out. Give it a draft
and it scores every claim that needs a source — citations, numbers,
dates, quotes, named studies — against OpenAlex, Crossref and
CourtListener (free, no key), and hands back a per-claim verdict:

- **VERIFIED** — the source exists and the number/quote matches
  what the source itself says
- **UNVERIFIED** — the source was not found or could not be checked
- **CONTRADICTED** — the source exists and says something else

## Why this one

An existence-only checker waves through 9 of 10 fabricated
citations, because the number is real and only the attribution is
wrong. `cite-check` matches the **number and the quote against the
source's own text**, not just whether the DOI resolves. A DOI that
resolves but whose year or number disagrees is CONTRADICTED, not
VERIFIED.

It never rewrites your draft. It scores it. And VERIFIED means
"the source exists and the number matches" — never "this is
absolutely true". A clean score means no flag matched these
checks, not that the draft is true.

## Quick start

```bash
python3 scripts/cite_check.py score draft.md
python3 scripts/cite_check.py score draft.md --json
python3 scripts/cite_check.py score draft.md --offline
python3 scripts/cite_check.py check 10.1038/s41598-023-41032-5
```

Exit codes: 0 = all VERIFIED, 1 = any UNVERIFIED / CONTRADICTED,
2 = usage error. Python standard library only — nothing to install,
no API key, no data leaves your machine except the existence-check
requests you explicitly run.

## Demo

`samples/real-claims.md` — 10 claims, all VERIFIED with
`--fixtures`; live: 9 VERIFIED + 1 UNVERIFIED (the CourtListener
case check is blocked from this VM, and the report says so).
`samples/fabricated-claims.md` — 9 claims: 2 VERIFIED, 3 UNVERIFIED,
4 CONTRADICTED (live run). The fabricated draft gets caught: a fake
DOI, a wrong year, a wrong number, a quote the source never said.

## What it is not

Not a `.bib`-only checker (PHY041's 41★ skill does that). Not a news
fact-checker (petar-nauka's 82★ skill does that). Not legal advice
— legal citations are checked for existence and match only. Not a
rewriter. Its honest weakness is recall: it checks what it extracts;
it does not claim to find every claim there is to check.

## License

MIT.
