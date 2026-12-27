#!/usr/bin/env python3
"""Tests for cite-check. Fixture-based only — no network is touched."""

import json
import os
import subprocess
import sys
import tempfile
import unittest

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
SCRIPT = os.path.join(ROOT, "scripts", "cite_check.py")
FIXTURES = os.path.join(ROOT, "config", "fixtures.json")
SAMPLES = os.path.join(ROOT, "samples")

sys.path.insert(0, os.path.join(ROOT, "scripts"))
import cite_check as cc  # noqa: E402


def load_fixtures():
    with open(FIXTURES, encoding="utf-8") as fh:
        return json.load(fh)


def score_with_fixtures(text):
    return cc.score_text(text, cc.Lookups(load_fixtures()))


def verdicts(results):
    return {r["verdict"] for r in results}


class TestExtraction(unittest.TestCase):
    def test_extracts_doi_author_year_case_quote_number(self):
        text = ('Walters & Wilder (2023) found 55% — '
                'doi:10.1038/s41598-023-41032-5. '
                'In Mata v. Avianca (2023) the court fined them. '
                '"A short real quote here." (Walters & Wilder, 2023)')
        kinds = [c["kind"] for c in cc.extract_claims(text)]
        self.assertIn("doi", kinds)
        self.assertIn("author-year", kinds)
        self.assertIn("case", kinds)
        self.assertIn("quote", kinds)
        self.assertIn("number", kinds)

    def test_case_year_is_not_author_year(self):
        claims = cc.extract_claims("In Mata v. Avianca (2023), the court ruled.")
        self.assertEqual([c["kind"] for c in claims], ["case"])

    def test_dedupes_identical_claims(self):
        text = "See doi:10.1038/s41598-023-41032-5.\nSee doi:10.1038/s41598-023-41032-5."
        self.assertEqual(len(cc.extract_claims(text)), 1)

    def test_no_claims_in_plain_text(self):
        self.assertEqual(cc.extract_claims("Just a plain paragraph."), [])


class TestVerificationFixtures(unittest.TestCase):
    def test_real_doi_resolves_verified(self):
        results = score_with_fixtures(
            "See doi:10.1038/s41598-023-41032-5.")
        self.assertEqual(verdicts(results), {"VERIFIED"})

    def test_fake_doi_unverified_not_fake(self):
        results = score_with_fixtures("See doi:10.9999/fake-study-2024-0001.")
        self.assertEqual(verdicts(results), {"UNVERIFIED"})
        self.assertIn("does not resolve", results[0]["evidence"])

    def test_wrong_year_contradicted(self):
        results = score_with_fixtures(
            "Walters & Wilder (2021) — doi:10.1038/s41598-023-41032-5.")
        self.assertIn("CONTRADICTED", verdicts(results))

    def test_right_number_verified(self):
        results = score_with_fixtures(
            "55% of GPT-3.5 citations were fabricated — "
            "doi:10.1038/s41598-023-41032-5.")
        self.assertEqual(verdicts(results), {"VERIFIED"})

    def test_wrong_number_contradicted(self):
        results = score_with_fixtures(
            "73% of GPT-4 citations were fabricated — "
            "doi:10.1038/s41598-023-41032-5.")
        self.assertIn("CONTRADICTED", verdicts(results))

    def test_number_with_no_source_unverified(self):
        results = score_with_fixtures("Everyone knows 90% of stats are made up.")
        self.assertEqual(verdicts(results), {"UNVERIFIED"})

    def test_verbatim_quote_verified(self):
        results = score_with_fixtures(
            '"Within this set of documents, 55% of the GPT-3.5 citations '
            'but just 18% of the GPT-4 citations are fabricated." '
            "(Walters & Wilder, 2023, doi:10.1038/s41598-023-41032-5)")
        self.assertIn("VERIFIED", verdicts(results))

    def test_fake_quote_unverified(self):
        results = score_with_fixtures(
            '"ChatGPT never fabricates citations." '
            "(Walters & Wilder, 2023, doi:10.1038/s41598-023-41032-5)")
        self.assertIn("UNVERIFIED", verdicts(results))

    def test_case_exists_verified(self):
        results = score_with_fixtures("In Mata v. Avianca (2023), the court ruled.")
        self.assertEqual(verdicts(results), {"VERIFIED"})
        self.assertIn("not legal advice", results[0]["evidence"])

    def test_case_not_found_unverified(self):
        results = score_with_fixtures("In Fake v. Nobody (2024), the court ruled.")
        self.assertEqual(verdicts(results), {"UNVERIFIED"})


class TestModesAndCli(unittest.TestCase):
    def test_offline_marks_external_unverified_never_guesses(self):
        results = cc.score_text("See doi:10.1038/s41598-023-41032-5.",
                                cc.Lookups({}, offline=True))
        self.assertEqual(verdicts(results), {"UNVERIFIED"})
        self.assertIn("offline", results[0]["evidence"])

    def test_json_output_shape(self):
        with tempfile.NamedTemporaryFile("w", suffix=".md", delete=False) as fh:
            fh.write("See doi:10.1038/s41598-023-41032-5.")
            path = fh.name
        try:
            out = subprocess.run([sys.executable, SCRIPT, "score", path,
                                  "--fixtures", FIXTURES, "--json"],
                                 capture_output=True, text=True, timeout=30)
            data = json.loads(out.stdout)
            self.assertEqual(data["version"], "0.1.0")
            self.assertIn("disclaimer", data)
            self.assertEqual(len(data["results"]), 1)
            self.assertEqual(data["results"][0]["verdict"], "VERIFIED")
            self.assertEqual(out.returncode, 0)
        finally:
            os.unlink(path)

    def test_exit_codes(self):
        real = os.path.join(SAMPLES, "real-claims.md")
        fab = os.path.join(SAMPLES, "fabricated-claims.md")
        good = subprocess.run([sys.executable, SCRIPT, "score", real,
                               "--fixtures", FIXTURES],
                              capture_output=True, text=True, timeout=30)
        bad = subprocess.run([sys.executable, SCRIPT, "score", fab,
                              "--fixtures", FIXTURES],
                             capture_output=True, text=True, timeout=30)
        self.assertEqual(good.returncode, 0)
        self.assertEqual(bad.returncode, 1)
        self.assertIn("Claims: 10 — VERIFIED 10, UNVERIFIED 0, CONTRADICTED 0",
                      good.stdout)
        self.assertIn("Claims: 9 — VERIFIED 2, UNVERIFIED 3, CONTRADICTED 4",
                      bad.stdout)

    def test_never_rewrites_input(self):
        path = os.path.join(SAMPLES, "fabricated-claims.md")
        with open(path, encoding="utf-8") as fh:
            before = fh.read()
        subprocess.run([sys.executable, SCRIPT, "score", path,
                        "--fixtures", FIXTURES],
                       capture_output=True, text=True, timeout=30)
        with open(path, encoding="utf-8") as fh:
            self.assertEqual(fh.read(), before)

    def test_missing_file_exit_2(self):
        out = subprocess.run([sys.executable, SCRIPT, "score", "nope.md"],
                             capture_output=True, text=True, timeout=30)
        self.assertEqual(out.returncode, 2)

    def test_check_command(self):
        out = subprocess.run([sys.executable, SCRIPT, "check",
                              "10.1038/s41598-023-41032-5",
                              "--fixtures", FIXTURES],
                             capture_output=True, text=True, timeout=30)
        self.assertEqual(out.returncode, 0)
        self.assertIn("Fabrication and errors", out.stdout)

    def test_every_report_carries_the_disclaimer(self):
        results = score_with_fixtures("See doi:10.1038/s41598-023-41032-5.")
        text = cc.render_text("demo.md", results)
        self.assertIn("VERIFIED means the source exists", text)


if __name__ == "__main__":
    unittest.main()
