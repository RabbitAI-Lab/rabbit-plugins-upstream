"""Deterministic verifier: exact comparison only, no floats, no LLM judge.

Produces machine-readable findings (cloudflare-style): verdict + evidence
(reference vs actual). Coding artifacts run in a subprocess with a 20 s
timeout and no network assumptions; the reference implementation in
tasks.py is independent of what the model writes.
"""
import os
import re
import subprocess
import sys
import tempfile


def _strip_fences(text):
    text = text.strip()
    if text.startswith("```"):
        text = re.sub(r"^```[a-zA-Z]*\n?", "", text)
        text = re.sub(r"\n?```$", "", text)
    return text.strip()


def _extract_code(text):
    m = re.search(r"```[a-zA-Z]*\n(.*?)```", text, re.S)
    return m.group(1) if m else _strip_fences(text)


def verify(task, response):
    """Return (ok: bool, evidence: str). Never raises."""
    try:
        if task["kind"] == "answer":
            # Whole-text exact match after stripping (round-1 postmortem: a
            # r'-?\d+' search grabbed the first digit INSIDE a correct encoded
            # string answer like T9WNJ6GSN7 and false-failed it). Integer
            # answers are exact strings; encoded-string answers must be too.
            got = (response or "").strip()
            return got == task["ref"], f"ref={task['ref']} got={got[:120]!r}"
        code = _extract_code(response or "")
        with tempfile.NamedTemporaryFile("w", suffix=".py", delete=False,
                                         encoding="utf-8") as f:
            f.write(code)
            path = f.name
        try:
            probe = (
                "import importlib.util,sys;"
                "spec=importlib.util.spec_from_file_location('m',sys.argv[1]);"
                "m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m);"
                "print(m.solve(sys.argv[2]))"
            )
            p = subprocess.run([sys.executable, "-c", probe, path, task["input"]],
                               capture_output=True, text=True, timeout=20)
            got = (p.stdout or "").strip()
            if p.returncode != 0:
                return False, "runner failed: " + ((p.stderr or p.stdout) or "")[:300]
            return got == task["ref"], f"ref={task['ref']} got={got}"
        except subprocess.TimeoutExpired:
            return False, "runner timeout 20s"
        finally:
            os.unlink(path)
    except Exception as e:  # fail-closed: any verifier surprise is a FAIL
        return False, f"verifier error: {type(e).__name__}: {str(e)[:200]}"
