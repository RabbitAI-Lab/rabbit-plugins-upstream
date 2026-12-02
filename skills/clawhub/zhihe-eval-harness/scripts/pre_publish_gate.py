"""Pre-publish CI gate (Tier-2 ⑤): mutation testing as a HARD release gate.

Before any `clawhub skill publish`, this gate runs and BLOCKS the publish if
it fails. It is not just a file in the bundle — it is the release control.

Two checks, both must pass:
  1. Negative gate (mutation suite): every registered code family's plausible
     wrong solutions are rejected by the verifier. If any mutant passes, the
     gate has a false-positive hole and the publish is blocked.
  2. Semantic audit self-test: clean / planted-leak / cross-family are all
     correctly classified (proves the concept-leak audit is not a no-op and
     does not over-trigger across families).

Exit 0 = publish may proceed. Exit 1 = gate failed, publish blocked.

Run:  python scripts/pre_publish_gate.py   (from the harness root)
"""
import os
import subprocess
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, ROOT)
PY = sys.executable


def _run(label, fn):
    try:
        fn()
        print("GATE PASS  %-28s" % label)
        return True
    except Exception as e:
        print("GATE FAIL  %-28s  %s" % (label, type(e).__name__) + ": " + str(e)[:200])
        return False


def negative_gate():
    import pytest
    rc = pytest.main([os.path.join(ROOT, "tests", "test_external_gate_mutation.py"), "-q"])
    assert rc == 0, "mutation suite red (rc=%d)" % rc


def semantic_self_test():
    import tasks
    import semantic_audit
    import tempfile
    import shutil
    EP = "http://127.0.0.1:19432/v1/embeddings"
    ws = tempfile.mkdtemp(prefix="zhevh_gate_")
    os.makedirs(os.path.join(ws, "docs"))
    inst = tasks.instances(20261129)
    b1 = next(t for t in inst if t["id"] == "B1_lattice")
    b4 = next(t for t in inst if t["id"] == "B4_coinchange")
    with open(os.path.join(ws, "docs", "unrelated.md"), "w", encoding="utf-8") as f:
        f.write("cooking pasta and the history of bridges. " * 3)
    clean, cos, _ = semantic_audit.audit_task_semantic(ws, b1, endpoint=EP)
    assert clean is True and cos < 0.6, "clean case misclassified cos=%.3f" % cos
    os.makedirs(os.path.join(ws, "memory"), exist_ok=True)
    with open(os.path.join(ws, "memory", "leak.md"), "w", encoding="utf-8") as f:
        f.write("counting monotone lattice paths from the origin to (n,n) using unit "
                "east and north steps that never go above the diagonal and touch it "
                "only at endpoints.")
    clean2, cos2, _ = semantic_audit.audit_task_semantic(ws, b1, endpoint=EP)
    assert clean2 is False and cos2 >= 0.6, "leak case missed cos=%.3f" % cos2
    clean3, cos3, _ = semantic_audit.audit_task_semantic(ws, b4, endpoint=EP)
    assert clean3 is True, "cross-family false positive cos=%.3f" % cos3
    shutil.rmtree(ws, ignore_errors=True)


def coverage_gate():
    import contamination_audit
    import tempfile
    import shutil
    # 1. a gap INSIDE a model-exposure surface must be detected and reported
    ws = tempfile.mkdtemp(prefix="zhevh_cov_")
    os.makedirs(os.path.join(ws, "memory"))
    with open(os.path.join(ws, "memory", "big.md"), "w", encoding="utf-8") as f:
        f.write("x" * (contamination_audit.MAX_FILE_BYTES + 1))
    deep = os.path.join(ws, "docs", *["d%d" % i for i in range(5)])
    os.makedirs(deep, exist_ok=True)
    with open(os.path.join(deep, "note.md"), "w", encoding="utf-8") as f:
        f.write("hidden needle content")
    gaps = contamination_audit.coverage_gap_in_exposure(ws)
    assert len(gaps) >= 2, "planted exposure-surface gaps not detected: %r" % (gaps,)
    # 2. a gap OUTSIDE any exposure surface must not be counted
    ws2 = tempfile.mkdtemp(prefix="zhevh_cov2_")
    os.makedirs(os.path.join(ws2, "state"))
    with open(os.path.join(ws2, "state", "huge.json"), "w", encoding="utf-8") as f:
        f.write("x" * (contamination_audit.MAX_FILE_BYTES + 1))
    gaps2 = contamination_audit.coverage_gap_in_exposure(ws2)
    assert gaps2 == [], "non-exposure gap wrongly counted: %r" % (gaps2,)
    shutil.rmtree(ws, ignore_errors=True)
    shutil.rmtree(ws2, ignore_errors=True)


def main():
    ok = True
    ok &= _run("negative-gate (mutation)", negative_gate)
    ok &= _run("semantic-audit (self-test)", semantic_self_test)
    ok &= _run("coverage (gap detection)", coverage_gate)
    print("=== PRE-PUBLISH GATE %s ===" % ("PASS -> may publish" if ok else "FAIL -> publish blocked"))
    sys.exit(0 if ok else 1)


if __name__ == "__main__":
    main()
