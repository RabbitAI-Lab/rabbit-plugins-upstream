# Lookup design — cite-check v0.1.0

## Sources (all free, no key)

- **OpenAlex** — `GET /works/doi:<doi>` resolves a DOI to title,
  year, authors and the abstract (rebuilt from
  `abstract_inverted_index`). `GET /works?search=...&filter=
  publication_year:YYYY` is the fallback for author-year claims
  with no DOI. A fake DOI returns an empty 404 — treated as
  "does not resolve".
- **Crossref** — `GET /works/<doi>` is the fallback when OpenAlex
  has no record. Title, year, authors, abstract when available.
- **CourtListener** — `GET /api/rest/v3/search/?q="Case Name"`
  checks a case name for existence and filing year.

## Network discipline

- `--offline` performs no lookups at all; every external check
  is UNVERIFIED with the reason "offline".
- `--fixtures FILE` replaces live lookups with canned metadata
  (tests use this, never the network).
- Live lookups use one request per claim, a 12-second timeout,
  and a plain User-Agent. No API key anywhere.
- No draft content is sent anywhere except the lookup terms
  (DOI, title words, case name) the user explicitly runs.

## When a lookup fails

A failed lookup (network error, 404, empty body, bad JSON) is
UNVERIFIED with the reason in the evidence line. It is never
reported as a fabrication, and it never blocks the rest of the
draft from being scored.

## Future

- CourtListener live case lookup in production runs. Verified
  2026-11-11: the search API returns **403 Forbidden** from this
  VM (CloudFront bot wall) and the opinions endpoint needs auth,
  so v0.1.0 case checks use fixtures in tests and report
  "lookup unavailable" live — never a guessed verdict.
- PDF/DOCX input (v0.1.0 reads .txt/.md only).
