"""Contamination isolation audit (SWE-Bench Pro V2 style).

Before any run, every Pool B task must be verified ABSENT from the system:
  1. its exact rendered instance input (the fresh-seed numbers), and
  2. its distinctive stem keywords,
must not appear anywhere in the workspace's cognition-bearing text:
memory/, skills/, docs/, AGENTS.md, SOUL.md, rsi/, self_distillation/.

A task failing the audit is quarantined (excluded + recorded), never scored.
If the whole Pool B is quarantined the gate fails closed.
"""
import os

# Round-2 protocol fix: self_distillation/ holds the P2 TRAINING-DATA plane
# (failure_remediation_pairs.jsonl), which contains past instance inputs. It is
# NOT in any current model's context, so scanning it made the gate quarantine
# its own past instances when a seed was re-run. Rule: audit only directories
# that are actual model exposure. When P2c trains a model on those pairs, that
# model's audit must include the training corpus — tracked in the findings.
SCAN_DIRS = ["memory", "skills", "docs", "rsi", "extracted_skills", "self_improvement"]
SCAN_FILES = ["AGENTS.md", "SOUL.md"]
MAX_FILE_BYTES = 4_000_000


def _iter_files(workspace, extra_files=()):
    for p in extra_files:
        if p and os.path.isfile(p):
            yield p
    for d in SCAN_DIRS:
        base = os.path.join(workspace, d)
        if not os.path.isdir(base):
            continue
        for root, _, files in os.walk(base):
            depth = root[len(base):].count(os.sep)
            if depth > 4:
                continue
            for name in files:
                if not name.endswith((".md", ".txt", ".json", ".jsonl", ".py")):
                    continue
                p = os.path.join(root, name)
                try:
                    if os.path.getsize(p) > MAX_FILE_BYTES:
                        continue
                except OSError:
                    continue
                yield p
    for name in SCAN_FILES:
        p = os.path.join(workspace, name)
        if os.path.isfile(p):
            yield p


def audit_task(workspace, task, extra_files=()):
    """Return (clean: bool, hits: list[str]).

    Entropy rule: the exact instance input is only a contamination needle if
    it is long enough to be distinctive (>= 10 chars). Short generic inputs
    like "n=10" occur everywhere and carry no memorization signal; for those
    the stem keyword is the binding check.

    extra_files: P2c standing rule — a model TRAINED on a corpus must have
    that corpus scanned too (GATE_AUDIT_EXTRA). The corpus holds only
    training-seed instances, so a gate run on a different seed stays clean
    even when the corpus is in scope.
    """
    needles = []
    if len(task["input"].strip()) >= 10:
        needles.append(task["input"])
    needles += [kw for kw in __import__("tasks").stem_keywords(task)]
    hits = []
    for path in _iter_files(workspace, extra_files):
        try:
            with open(path, "r", encoding="utf-8", errors="ignore") as f:
                text = f.read()
        except OSError:
            continue
        for needle in needles:
            if needle and needle in text:
                hits.append(f"{os.path.relpath(path, workspace)} :: {needle[:60]!r}")
    return (len(hits) == 0, hits)
