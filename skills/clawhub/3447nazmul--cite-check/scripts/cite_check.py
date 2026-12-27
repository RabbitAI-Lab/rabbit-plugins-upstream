#!/usr/bin/env python3
"""cite-check: score a draft's claims against real sources. Stdlib only.

Extracts every claim that needs a source — DOIs, author-year citations,
case names, percentages, quoted text — and checks each one: does the
cited paper/case/URL exist (OpenAlex / Crossref / CourtListener), does
the number match the source's own text, is the quote real? Per-claim
verdict VERIFIED / UNVERIFIED / CONTRADICTED with an evidence link,
plus a one-line summary count. NEVER rewrites the draft; only scores it.

VERIFIED means the source exists AND the number/quote matches what the
source itself says — never "this is absolutely true". A lookup that
fails is UNVERIFIED ("could not check"), never "fake".

Commands: score, check, claims.
Modes: live (default, free OpenAlex/Crossref lookups, no key),
--offline (internal consistency only, no network),
--fixtures FILE (canned lookup metadata — tests use this, never the
live network). Exit codes: 0 = all VERIFIED (or no claims),
1 = any UNVERIFIED/CONTRADICTED, 2 = usage error.
"""

import argparse
import json
import re
import sys
import urllib.error
import urllib.parse
import urllib.request

VERSION = "0.1.0"
DISCLAIMER = ("VERIFIED means the source exists and the number/quote "
              "matches what the source itself says — never that the "
              "draft is absolutely true. A clean score means no flag "
              "matched these checks, not that the draft is true.")
LEGAL_NOTE = ("Legal citations are checked for existence and match "
              "only. This is not legal advice.")
TIMEOUT = 12

DOI_RE = re.compile(r"\b10\.\d{4,9}/[^\s\)\],;\"']+")
AUTHORYEAR_RE = re.compile(
    r"\b([A-Z][A-Za-z]+(?:\s+&\s+[A-Z][A-Za-z]+)?(?:\s+et al\.?)?)"
    r"\s*\((\d{4})\)")
CASE_RE = re.compile(r"\b([A-Z][A-Za-z]+)\s+v\.\s+([A-Z][A-Za-z]+)\b")
PCT_RE = re.compile(r"(\d+(?:\.\d+)?)\s*%")
QUOTE_RE = re.compile(r'"([^"]{15,})"|“([^”]{15,})”')


def normalize(text):
    text = text.lower()
    text = re.sub(r"[^a-z0-9% ]", " ", text)
    return re.sub(r"\s+", " ", text).strip()


def distinctive_words(text):
    stop = {"the", "and", "for", "with", "that", "this", "from",
            "were", "are", "was", "but", "just", "also", "than",
            "into", "more", "have", "has", "been", "their", "they",
            "study", "paper"}
    return [w for w in normalize(text).split()
            if len(w) > 3 and w not in stop]


def sentence_split(text):
    return [s.strip() for s in re.split(r"(?<=[.!?])\s+", text) if s.strip()]


def clean_doi(text):
    """A DOI read out of a sentence keeps its trailing period — strip it."""
    return text.rstrip(".,;:")


def http_json(url):
    req = urllib.request.Request(url, headers={
        "User-Agent": "cite-check/0.1.0 (fact-check skill; contact: openalex polite pool)",
        "Accept": "application/json"})
    with urllib.request.urlopen(req, timeout=TIMEOUT) as resp:
        if resp.status != 200:
            return None
        return json.load(resp)


# ---------------------------------------------------------------- lookups

class Lookups:
    """Live lookups (OpenAlex/Crossref/CourtListener), fixtures, or offline."""

    def __init__(self, fixtures=None, offline=False):
        self.offline = offline
        self.fixtures = fixtures or {}

    def doi(self, doi):
        """Return metadata dict, None if not found, or raise LookupError."""
        dois = self.fixtures.get("dois", {})
        if doi in dois:
            return dois[doi]
        if self.offline:
            raise LookupError("offline — no lookup performed")
        try:
            data = http_json("https://api.openalex.org/works/doi:" +
                             urllib.parse.quote(doi, safe=""))
        except urllib.error.HTTPError as exc:
            if exc.code == 404:
                data = None
            else:
                raise LookupError("OpenAlex lookup failed (HTTP %s)" % exc.code)
        except (urllib.error.URLError, TimeoutError, ValueError,
                json.JSONDecodeError):
            raise LookupError("OpenAlex lookup failed (network)")
        if data and data.get("title"):
            return {
                "title": data.get("title"),
                "year": data.get("publication_year"),
                "authors": [a["author"]["display_name"]
                            for a in data.get("authorships", [])],
                "abstract": rebuild_abstract(
                    data.get("abstract_inverted_index") or {}),
                "url": data.get("doi") or ("https://doi.org/" + doi),
            }
        try:
            data = http_json("https://api.crossref.org/works/" +
                             urllib.parse.quote(doi, safe=""))
        except urllib.error.HTTPError as exc:
            if exc.code == 404:
                data = None
            else:
                raise LookupError("Crossref lookup failed (HTTP %s)" % exc.code)
        except (urllib.error.URLError, TimeoutError, ValueError,
                json.JSONDecodeError):
            raise LookupError("Crossref lookup failed (network)")
        if data:
            msg = data.get("message", {})
            if msg.get("title"):
                return {
                    "title": (msg.get("title") or [""])[0],
                    "year": (msg.get("published") or {}).get("date-parts", [[None]])[0][0],
                    "authors": [((a.get("given") or "") + " " +
                                 (a.get("family") or "")).strip()
                                for a in msg.get("author", [])],
                    "abstract": msg.get("abstract") or "",
                    "url": msg.get("URL") or ("https://doi.org/" + doi),
                }
        return None

    def title_search(self, query, year=None):
        """Search OpenAlex by title words. Returns best metadata dict or None."""
        titles = self.fixtures.get("titles", {})
        if query in titles:
            return titles[query]
        if self.offline:
            raise LookupError("offline — no lookup performed")
        params = {"search": query, "per-page": 3}
        if year:
            params["filter"] = "publication_year:%s" % year
        url = "https://api.openalex.org/works?" + urllib.parse.urlencode(params)
        try:
            data = http_json(url)
        except urllib.error.HTTPError as exc:
            if exc.code == 404:
                return None
            raise LookupError("OpenAlex search failed (HTTP %s)" % exc.code)
        except (urllib.error.URLError, TimeoutError, ValueError,
                json.JSONDecodeError):
            raise LookupError("OpenAlex search failed (network)")
        results = (data or {}).get("results", [])
        if not results:
            return None
        best = results[0]
        return {
            "title": best.get("title"),
            "year": best.get("publication_year"),
            "authors": [a["author"]["display_name"]
                        for a in best.get("authorships", [])],
            "abstract": rebuild_abstract(
                best.get("abstract_inverted_index") or {}),
            "url": best.get("doi") or best.get("id"),
        }

    def case(self, name):
        """Check a case name. Fixtures first, then CourtListener."""
        cases = self.fixtures.get("cases", {})
        if name in cases:
            return cases[name]
        if self.offline:
            raise LookupError("offline — no lookup performed")
        url = ("https://www.courtlistener.com/api/rest/v3/search/?q=" +
               urllib.parse.quote('"%s"' % name) + "&type=o")
        try:
            data = http_json(url)
        except urllib.error.HTTPError as exc:
            if exc.code == 404:
                return None
            raise LookupError("CourtListener lookup unavailable (HTTP %s)" % exc.code)
        except (urllib.error.URLError, TimeoutError, ValueError,
                json.JSONDecodeError):
            raise LookupError("CourtListener lookup unavailable (network)")
        results = (data or {}).get("results", [])
        if not results:
            return None
        first = results[0]
        return {"exists": True,
                "year": (first.get("dateFiled") or "")[:4] or None,
                "court": first.get("court") or "",
                "url": "https://www.courtlistener.com" + (first.get("absolute_url") or "")}


class LookupError(Exception):
    pass


def rebuild_abstract(inverted):
    pos = {}
    for word, positions in inverted.items():
        for p in positions:
            pos[int(p)] = word
    return " ".join(pos[i] for i in sorted(pos))


# ---------------------------------------------------------------- extraction

def extract_claims(text):
    """Return a list of claim dicts, each with a verbatim quote (its line)."""
    claims = []
    lines = [ln for ln in text.splitlines() if ln.strip()]
    for line in lines:
        stripped = line.strip()
        for m in DOI_RE.finditer(stripped):
            claims.append({"kind": "doi", "key": clean_doi(m.group(0)), "quote": stripped})
        case_spans = [m.span() for m in CASE_RE.finditer(stripped)]
        for m in AUTHORYEAR_RE.finditer(stripped):
            # A "(2023)" straight after a case name is the case year,
            # not an author-year citation.
            if any(s <= m.start() < e or s < m.end() <= e
                   for s, e in case_spans):
                continue
            claims.append({"kind": "author-year",
                           "key": "%s (%s)" % (m.group(1), m.group(2)),
                           "name": m.group(1), "year": int(m.group(2)),
                           "quote": stripped})
        for m in CASE_RE.finditer(stripped):
            claims.append({"kind": "case",
                           "key": "%s v. %s" % (m.group(1), m.group(2)),
                           "quote": stripped})
        for m in QUOTE_RE.finditer(stripped):
            quoted = m.group(1) or m.group(2)
            claims.append({"kind": "quote", "key": quoted[:60],
                           "text": quoted, "quote": stripped})
        for m in PCT_RE.finditer(stripped):
            claims.append({"kind": "number", "key": m.group(0),
                           "value": float(m.group(1)), "quote": stripped})
    # Deduplicate identical kind+key+quote, keep order.
    seen, out = set(), []
    for c in claims:
        sig = (c["kind"], c["key"], c["quote"])
        if sig not in seen:
            seen.add(sig)
            out.append(c)
    return out


# ---------------------------------------------------------------- verification

def match_number(claim_value, abstract, claim_text):
    """Compare a percentage claim against the source abstract.

    Returns ('verified'|'contradicted'|'unverifiable', evidence).
    Sentence-level: the abstract sentence carrying the number must
    share at least 2 distinctive words with the claim's sentence.
    """
    if not abstract:
        return "unverifiable", "source abstract not available"
    best = None
    claim_words = set(distinctive_words(claim_text))
    for sent in sentence_split(abstract):
        for m in PCT_RE.finditer(sent):
            overlap = len(set(distinctive_words(sent)) & claim_words)
            # Best = most shared words, then closest number.
            score = (overlap, -abs(float(m.group(1)) - claim_value))
            if best is None or score > best[0]:
                best = (score, float(m.group(1)), sent)
    if best is None:
        return "unverifiable", "no percentage in source abstract"
    (overlap, neg_diff), value, sent = best
    if overlap < 2:
        return "unverifiable", "number not checkable in source text"
    if -neg_diff <= 1.0:
        return "verified", "abstract: %s" % sent.strip()[:160]
    return "contradicted", "abstract says %s%%: %s" % (value, sent.strip()[:140])


def verify_claim(claim, lookups, full_text):
    """Return (verdict, evidence, link)."""
    kind = claim["kind"]
    if kind == "doi":
        doi = claim["key"]
        try:
            meta = lookups.doi(doi)
        except LookupError as exc:
            return ("UNVERIFIED", str(exc), "https://doi.org/" + doi)
        if not meta:
            return ("UNVERIFIED", "DOI does not resolve", "https://doi.org/" + doi)
        link = meta.get("url") or ("https://doi.org/" + doi)
        # Year stated in the same line vs source year.
        ym = re.search(r"\((\d{4})\)", claim["quote"])
        if ym and meta.get("year") and int(ym.group(1)) != int(meta["year"]):
            return ("CONTRADICTED",
                    "draft says %s; source is %s" % (ym.group(1), meta["year"]),
                    link)
        # Number attached to this DOI, checked against the abstract.
        number = number_for_claim(claim, full_text)
        if number is not None:
            result, evidence = match_number(
                number, meta.get("abstract", ""), claim["quote"])
            if result == "verified":
                return ("VERIFIED", "number matches source abstract; " + evidence, link)
            if result == "contradicted":
                return ("CONTRADICTED", evidence, link)
            return ("UNVERIFIED", "number not checkable in source text", link)
        return ("VERIFIED", "source exists: %s (%s)" % (meta.get("title"), meta.get("year")), link)
    if kind == "author-year":
        # If the same line carries a DOI, check the year against that
        # source — exact, no fuzzy search needed.
        doi_m = DOI_RE.search(claim["quote"])
        doi = clean_doi(doi_m.group(0)) if doi_m else None
        if doi:
            try:
                meta = lookups.doi(doi)
            except LookupError as exc:
                return ("UNVERIFIED", str(exc),
                        "https://doi.org/" + doi)
            if not meta:
                return ("UNVERIFIED", "cited source does not resolve",
                        "https://doi.org/" + doi)
            if meta.get("year") and int(meta["year"]) != claim["year"]:
                return ("CONTRADICTED",
                        "draft says %s; source is %s" % (claim["year"], meta["year"]),
                        meta.get("url") or "")
            return ("VERIFIED",
                    "source exists: %s (%s)" % (meta.get("title"), meta.get("year")),
                    meta.get("url") or "")
        # Resolve via title search on the claim's sentence words.
        query = " ".join(distinctive_words(claim["quote"])[:6])
        try:
            meta = lookups.title_search(query, year=claim["year"])
        except LookupError as exc:
            return ("UNVERIFIED", str(exc), "")
        if not meta:
            return ("UNVERIFIED", "could not resolve without a DOI", "")
        if meta.get("year") and int(meta["year"]) != claim["year"]:
            return ("CONTRADICTED",
                    "source is %s; draft says %s" % (meta["year"], claim["year"]),
                    meta.get("url") or "")
        return ("VERIFIED", "source exists: %s (%s)" % (meta.get("title"), meta.get("year")),
                meta.get("url") or "")
    if kind == "case":
        try:
            meta = lookups.case(claim["key"])
        except LookupError as exc:
            return ("UNVERIFIED", str(exc) + " — " + LEGAL_NOTE, "")
        if not meta or not meta.get("exists"):
            return ("UNVERIFIED", "case not found — " + LEGAL_NOTE, "")
        return ("VERIFIED", "case exists (%s, %s) — %s" % (
            meta.get("court"), meta.get("year"), LEGAL_NOTE),
            meta.get("url") or "")
    if kind == "quote":
        # Needs a source on the same line; otherwise no source given.
        doi_m = DOI_RE.search(claim["quote"])
        doi = clean_doi(doi_m.group(0)) if doi_m else None
        if not doi:
            return ("UNVERIFIED", "quote has no source attached", "")
        try:
            meta = lookups.doi(doi)
        except LookupError as exc:
            return ("UNVERIFIED", str(exc), "https://doi.org/" + doi)
        if not meta:
            return ("UNVERIFIED", "cited source does not resolve",
                    "https://doi.org/" + doi)
        abstract = meta.get("abstract", "")
        nq = normalize(claim["text"])
        if nq and nq in normalize(abstract):
            return ("VERIFIED", "quote appears verbatim in source abstract",
                    meta.get("url") or "")
        words = distinctive_words(claim["text"])
        if words:
            hit = sum(1 for w in words if w in normalize(abstract).split())
            if hit / len(words) >= 0.8:
                return ("VERIFIED", "quote matches source text (normalized)",
                        meta.get("url") or "")
        return ("UNVERIFIED", "quote not found in source text",
                meta.get("url") or "")
    if kind == "number":
        # A bare number claim: check it against a DOI on the same line.
        doi_m = DOI_RE.search(claim["quote"])
        doi = clean_doi(doi_m.group(0)) if doi_m else None
        if not doi:
            return ("UNVERIFIED", "number has no source attached", "")
        try:
            meta = lookups.doi(doi)
        except LookupError as exc:
            return ("UNVERIFIED", str(exc), "https://doi.org/" + doi)
        if not meta:
            return ("UNVERIFIED", "cited source does not resolve",
                    "https://doi.org/" + doi)
        result, evidence = match_number(
            claim["value"], meta.get("abstract", ""), claim["quote"])
        link = meta.get("url") or ("https://doi.org/" + doi)
        if result == "verified":
            return ("VERIFIED", evidence, link)
        if result == "contradicted":
            return ("CONTRADICTED", evidence, link)
        return ("UNVERIFIED", evidence, link)
    return ("UNVERIFIED", "unknown claim kind", "")


def number_for_claim(claim, full_text):
    """A percentage on the same line as a DOI claim, if any."""
    m = PCT_RE.search(claim["quote"])
    return float(m.group(1)) if m else None


def score_text(text, lookups):
    claims = extract_claims(text)
    results = []
    for claim in claims:
        # Number claims are scored through their DOI claim line too;
        # keep both, but dedupe identical verdicts on the same line.
        verdict, evidence, link = verify_claim(claim, lookups, text)
        results.append({"claim": claim["kind"], "key": claim["key"],
                        "quote": claim["quote"][:200],
                        "verdict": verdict, "evidence": evidence,
                        "link": link})
    return results


# ---------------------------------------------------------------- output

def render_text(path, results):
    counts = {"VERIFIED": 0, "UNVERIFIED": 0, "CONTRADICTED": 0}
    for r in results:
        counts[r["verdict"]] += 1
    lines = [DISCLAIMER, "",
             "Claim check: %s" % path,
             "Claims: %d — VERIFIED %d, UNVERIFIED %d, CONTRADICTED %d" % (
                 len(results), counts["VERIFIED"], counts["UNVERIFIED"],
                 counts["CONTRADICTED"]),
             ""]
    if not results:
        lines.append("No claims found to check. That means nothing in")
        lines.append("the draft carried a citation, number, date, quote")
        lines.append("or named study — not that the draft is true.")
        return "\n".join(lines)
    for r in results:
        lines.append("[%s] %s — %s" % (r["verdict"], r["claim"], r["key"]))
        lines.append('  Quote: "%s"' % r["quote"])
        lines.append("  Evidence: %s" % r["evidence"])
        if r["link"]:
            lines.append("  Link: %s" % r["link"])
        lines.append("")
    lines.append("Checks run: DOI (OpenAlex, Crossref fallback), "
                 "author-year (OpenAlex title search), case "
                 "(CourtListener), quote + number match against the "
                 "source abstract. Extraction finds DOIs, author-year "
                 "citations, case names, percentages and quoted text.")
    lines.append(DISCLAIMER)
    return "\n".join(lines)


def read_text(path):
    try:
        with open(path, "r", encoding="utf-8", errors="replace") as fh:
            return fh.read()
    except OSError as exc:
        print("error: cannot read %s: %s" % (path, exc), file=sys.stderr)
        return None


def load_fixtures(path):
    if not path:
        return {}
    try:
        with open(path, "r", encoding="utf-8") as fh:
            return json.load(fh)
    except (OSError, ValueError) as exc:
        print("error: cannot read fixtures %s: %s" % (path, exc), file=sys.stderr)
        return None


def cmd_score(args):
    text = read_text(args.file)
    if text is None:
        return 2
    fixtures = load_fixtures(args.fixtures)
    if fixtures is None:
        return 2
    results = score_text(text, Lookups(fixtures, args.offline))
    if args.json:
        print(json.dumps({"file": args.file, "version": VERSION,
                          "disclaimer": DISCLAIMER, "results": results}, indent=2))
    else:
        print(render_text(args.file, results))
    bad = any(r["verdict"] != "VERIFIED" for r in results)
    return 1 if bad else 0


def cmd_check(args):
    fixtures = load_fixtures(args.fixtures)
    if fixtures is None:
        return 2
    lookups = Lookups(fixtures, args.offline)
    try:
        meta = lookups.doi(args.doi)
    except LookupError as exc:
        print("UNVERIFIED: %s" % exc)
        return 1
    if not meta:
        print("UNVERIFIED: DOI does not resolve — https://doi.org/%s" % args.doi)
        return 1
    print("VERIFIED: %s (%s)" % (meta.get("title"), meta.get("year")))
    print("Link: %s" % (meta.get("url") or ("https://doi.org/" + args.doi)))
    return 0


def cmd_claims(args):
    text = read_text(args.file)
    if text is None:
        return 2
    for c in extract_claims(text):
        print("%s\t%s" % (c["kind"], c["key"]))
    return 0


def build_parser():
    parser = argparse.ArgumentParser(
        prog="cite_check.py",
        description="Score a draft's claims against real sources.",
        epilog=DISCLAIMER)
    sub = parser.add_subparsers(dest="command", required=True)

    p = sub.add_parser("score", help="score every claim in a draft file")
    p.add_argument("file")
    p.add_argument("--offline", action="store_true")
    p.add_argument("--fixtures")
    p.add_argument("--json", action="store_true")
    p.set_defaults(func=cmd_score)

    p = sub.add_parser("check", help="check one DOI")
    p.add_argument("doi")
    p.add_argument("--offline", action="store_true")
    p.add_argument("--fixtures")
    p.set_defaults(func=cmd_check)

    p = sub.add_parser("claims", help="list extracted claims, no checks")
    p.add_argument("file")
    p.set_defaults(func=cmd_claims)
    return parser


def main(argv=None):
    parser = build_parser()
    args = parser.parse_args(argv)
    try:
        return args.func(args)
    except SystemExit as exc:
        return int(exc.code or 0)
    except (OSError, ValueError) as exc:
        print("error: %s" % exc, file=sys.stderr)
        return 2


if __name__ == "__main__":
    raise SystemExit(main())
