# Verdict rules — cite-check v0.1.0

## The three verdicts

- **VERIFIED** — the source exists AND the number/quote matches
  what the source itself says. Evidence: the source title/year and
  the abstract sentence that matches, plus a link. VERIFIED never
  means "this is absolutely true".
- **UNVERIFIED** — the source was not found, the lookup failed, or
  the number/quote could not be checked against the source text.
  A lookup failure is "could not check", never "fake".
- **CONTRADICTED** — the source exists and its own text disagrees
  with the draft: a year that does not match, a number that does
  not match, attributed to the same measure.

## Number matching

A percentage claim is compared against the source abstract
sentence by sentence. The abstract sentence carrying a number
must share at least 2 distinctive words with the claim's
sentence; the number must agree within 1 percentage point.
If the abstract has no percentage at all, or no sentence shares
2 words, the number is UNVERIFIED ("not checkable in source
text"). If the best-matching sentence's number differs by more
than 1 point, it is CONTRADICTED.

## Quote matching

The quote is normalized (lowercase, punctuation stripped,
whitespace collapsed). Verbatim presence in the source abstract
is VERIFIED. Otherwise, 80%+ of the quote's distinctive words
appearing in the source text is VERIFIED. Anything less is
UNVERIFIED ("quote not found in source text") — absence is not
contradiction.

## Year matching

A year stated on the same line as a DOI is compared with the
source's publication year. Any mismatch is CONTRADICTED.

## Legal citations

Checked for existence and year match only. Every legal verdict
carries "not legal advice". A case verdict says nothing about
what the case means.

## Exit codes

0 = all VERIFIED (or no claims). 1 = any UNVERIFIED or
CONTRADICTED. 2 = usage error (unreadable file, bad fixtures).

## Honest weakness

Recall, not precision. The scorer checks what it extracts; it
does not claim to find every claim there is to check. A clean
score means no flag matched these checks, not that the draft
is true.
