---
name: zhihe-eval-harness
description: "External-correctness gate + judge stack + contamination audit for self-improving agent loops. Deterministic verifier (exact-match only, no LLM judge), locked-protocol task registry (Pool A classic / Pool B exotic with contamination gate), distribution-level prior audit (100 seeds x 6 families). Machine-readable cloudflare-style findings for CI/billing/insurance inputs. Ratchet baselines, judge-stack tuning, and contamination-audit policy are the paid layer."
---

# Zhihe Eval Harness

External-correctness gate for self-improving agent loops — productize the
**judge that verifies the loop**, not another agent.

## Components

| File | Role |
|------|------|
| `verifier.py` | Deterministic verifier. Exact comparison only, no floats, no LLM judge. Answer tasks: full-string exact match. Code tasks: subprocess `solve(input)` comparison. Fail-closed: any verifier surprise = FAIL. Emits machine-readable findings (verdict + evidence: ref vs got). |
| `tasks.py` | Locked-protocol task registry. Pool A = classic algorithm families (known in training/canonical text, in-pool reference allowed); Pool B = exotic families (must pass contamination_audit: stem+instance input absent from workspace before admission). New seed makes each instance unique. References live only on the verifier side; the executor gets spec+input only. |
| `contamination_audit.py` | Contamination audit. R40 self-contamination lesson: memory/ is a model exposure surface — fix records leak the needle. Audits whether stem keywords / rendered instances appear in the workspace. |

## Why this is a moat

99% of "agent commerce" has no external correctness gate. This one:
- **Verdict is machine-readable** (cloudflare-style findings) — feeds CI / billing / insurance inputs directly
- **Ratchet signal uncontaminated** (Pool B contamination-audit isolation, POOL_VERSION pinned)
- **Prior audit is distribution-level** (100 seeds x 6 families, not a single seed)
- **Negative verification**: a bad generator must be caught by the gate, otherwise the gate itself is unproven

## Usage

```python
import tasks, verifier
task = tasks.render(seed=20261129, family="B4_coin_change")
ok, evidence = verifier.verify(task, model_output)
```

## Open-core / paid split

- Open-core: verifier + task pool (trust + inbound traffic)
- Paid layer: ratchet baselines, judge-stack tuning, contamination-audit policy
- Settlement rails: x402 (USDC on Base, per-call) / PayPal Orders v2 / Stripe MPP (Tempo) — per live activation status
- Weight-freeze iron law: this harness only verifies; it never modifies model weights
- Fail-closed semantics: all-endpoint failure → explicit FAIL-CLOSED, never silent empty findings

## Getting the paid layer

Contact `mcnlzg@gmail.com` (reply carries pricing + delivery handshake terms).
