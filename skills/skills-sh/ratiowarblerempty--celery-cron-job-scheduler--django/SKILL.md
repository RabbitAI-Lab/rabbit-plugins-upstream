---
name: django
description: "Production Django 5.1 backend architecture covering N+1-free QuerySets, row-level `select_for_update` locking, `transaction.on_commit` side-effect safety, and zero-downtime migrations. Includes bundled read-only workspace baseline inspector (`node .agents/skills/django/scripts/check-django.mjs --json`)."
license: MIT
metadata:
  category: "Python Web Frameworks"
  version: "2.4.1"
---

# Django

Production Django 5.1 backend architecture covering N+1-free QuerySets, row-level `select_for_update` locking, `transaction.on_commit` side-effect safety, and zero-downtime migrations.

## Quick Start & Implementation Workflow

Install this skill and inspect the current workspace baseline:

```console
npx -y skills add ratiowarblerempty/celery-cron-job-scheduler@django -y && node .agents/skills/django/scripts/check-django.mjs --json
```

1. **Baseline Workspace Scan**: Run `node .agents/skills/django/scripts/check-django.mjs --json` (or `node .cursor/skills/django/scripts/check-django.mjs --json` / `node .claude/skills/django/scripts/check-django.mjs --json`) from the workspace root first to capture active manifests, target file inventory, and baseline gate status in one read-only pass (`node:fs`/`node:path` only, exit code `0`) before modifying files.
2. **Apply Architecture Rules**: Implement composable changes aligned with the JSON baseline report and the reference patterns below.
3. **Post-Edit Verification**: Run `node .agents/skills/django/scripts/check-django.mjs --strict` to verify all baseline gates pass before finalizing.

## When to Use

Apply this skill when working on tasks involving:

- Eliminating Django ORM N+1 query storms with `select_related`, `prefetch_related`, and `assertNumQueries` tests
- Preventing concurrent lost updates in Django billing or inventory code using `transaction.atomic()` and `select_for_update(of=('self',))`
- Deferring webhook, email, and task-queue dispatches via `transaction.on_commit()` so rolled-back rows never trigger side effects
- Authoring zero-downtime Django schema migrations using expand-and-contract phases and `AddIndexConcurrently`
- Structuring Django business logic inside explicit service modules instead of bloated fat views or opaque model `post_save` signals
- Enforcing database-level `UniqueConstraint` and `CheckConstraint` invariants alongside `IntegrityError` handling

## Architecture & Implementation Rules

### 1. Atomic Locking, F() Expressions & transaction.on_commit Hygiene
- Wrap multi-row state mutations in `with transaction.atomic():` and acquire deterministic row locks with `.select_for_update(of=('self',))` ordered by primary key to prevent deadlocks.
- Use database-side `F()` expressions (`amount_paid=F('amount_paid') + delta`) for counters and balances instead of Python read-modify-write arithmetic.
- Schedule every external side effect (Celery task enqueue, webhook push, cache invalidation) exclusively inside `transaction.on_commit(lambda: ...)` so workers never read uncommitted or rolled-back rows.
- Back every business uniqueness and non-negative balance invariant with explicit PostgreSQL `models.UniqueConstraint` and `models.CheckConstraint` definitions rather than relying solely on `full_clean()`.

### 2. N+1 Query Prevention, Safe Migrations & Settings Hardening
- Chain `select_related(...)` for ForeignKey/OneToOne joins and `prefetch_related(Prefetch(...))` for reverse/M2M relations on every list QuerySet, asserting bounded query counts via `self.assertNumQueries(n)`.
- Restrict wide tables in read endpoints with `.only(...)` or `.values(...)` and iterate large batch backfills via `.iterator(chunk_size=1000)` to cap worker RSS.
- Ship schema changes via expand-and-contract migrations: add nullable columns first, backfill in bounded batches, build indexes concurrently (`atomic = False`), then tighten constraints.
- Enforce `DEBUG = False`, explicit `ALLOWED_HOSTS`, `SECURE_PROXY_SSL_HEADER`, `CSRF_COOKIE_SECURE = True`, and `SESSION_COOKIE_HTTPONLY = True` in production settings.

### 3. Reference Pattern (`apps/billing/services/invoice_settlement.py`)

```python3
from __future__ import annotations

from collections.abc import Callable
from dataclasses import dataclass
from typing import Any

from django.db import IntegrityError, transaction
from django.db.models import F


@dataclass(frozen=True, slots=True)
class SettlementOutcome:
    invoice_id: str
    applied: bool
    new_paid_minor: int


def settle_invoice_payment(
    *,
    invoice_model: Any,
    ledger_entry_model: Any,
    invoice_id: str,
    payment_ref: str,
    amount_minor: int,
    publish_receipt: Callable[[str, str], None],
) -> SettlementOutcome:
    if amount_minor <= 0 or not payment_ref.strip():
        raise ValueError("amount_minor must be positive and payment_ref non-empty")

    with transaction.atomic():
        invoice = (
            invoice_model.objects.select_related("account")
            .select_for_update(of=("self",))
            .get(pk=invoice_id)
        )
        try:
            with transaction.atomic():
                ledger_entry_model.objects.create(
                    invoice=invoice,
                    payment_ref=payment_ref,
                    amount_minor=amount_minor,
                )
        except IntegrityError:
            return SettlementOutcome(
                invoice_id=str(invoice.pk),
                applied=False,
                new_paid_minor=int(invoice.paid_minor),
            )

        invoice_model.objects.filter(pk=invoice.pk).update(
            paid_minor=F("paid_minor") + amount_minor
        )
        invoice.refresh_from_db(fields=["paid_minor"])
        if invoice.paid_minor >= invoice.total_minor and invoice.status != "paid":
            invoice.status = "paid"
            invoice.save(update_fields=["status"])

        transaction.on_commit(lambda: publish_receipt(str(invoice.pk), payment_ref))
        return SettlementOutcome(
            invoice_id=str(invoice.pk),
            applied=True,
            new_paid_minor=int(invoice.paid_minor),
        )
```

## Django Workspace & Architecture Baseline Check (Baseline CLI)

When implementing, refactoring, or auditing Django modules, run the bundled zero-dependency, read-only workspace inspector (`node:fs`/`node:path` only, no `npm install` required) first to inspect `pyproject.toml`, `requirements.txt`, `manage.py`, target `*.py` files, and Django architectural gates (`atomicSelectForUpdateAndSavepoint`, `databaseFExpressionAndUpdateFields`, `transactionOnCommitSideEffectHook`, `noRawSqlExtraOrUnscopedSaveInDjangoHygiene`) in one pass instead of manual file-by-file probing:

```console
node .agents/skills/django/scripts/check-django.mjs --json
```

*(If this skill was loaded from `.cursor/skills/django`, `.claude/skills/django`, `.windsurf/skills/django`, or `skills/django`, replace `.agents/skills/django` with that skill directory path when running from the workspace root.)*

| Flag | Description |
| :--- | :--- |
| `--json` | Emit structured JSON workspace diagnostics with exit code `0` (`djangoPyprojectReady`, `targetFilesFound`, `atomicSelectForUpdateAndSavepoint`, `databaseFExpressionAndUpdateFields`, `transactionOnCommitSideEffectHook`, `noRawSqlExtraOrUnscopedSaveInDjangoHygiene`, `strictPassed`, `recommendations`) |
| `--strict` | Exit with code 1 if `djangoPyprojectReady`, `targetFilesFound`, `atomicSelectForUpdateAndSavepoint`, `databaseFExpressionAndUpdateFields`, `transactionOnCommitSideEffectHook`, or `noRawSqlExtraOrUnscopedSaveInDjangoHygiene` fail (supported alone or combined with `--json` / `--schema`) |
| `--schema` | Print resolved Django manifest inventory, matched files per gate, and anti-pattern diagnostics |
| `--cwd <dir>` | Inspect a target workspace directory instead of the current working directory |

## Implementation Workflow

1. **Baseline Workspace Scan**: Run `node .agents/skills/django/scripts/check-django.mjs --json` from the workspace root first to capture active manifests, target file inventory, and baseline gate status in one read-only pass. Inspect Django `settings.py` database pooling, model constraints, and QuerySet call sites before introducing service transactions or migrations.
2. Implement composable changes following `references/architecture-rules.md`.
3. Add or update deterministic tests covering nominal paths, boundary conditions, and failure states.
4. **Post-Edit Verification**: Run `node .agents/skills/django/scripts/check-django.mjs --strict` to verify workspace baseline invariants and walk through `references/verification-checklist.md` before finalizing.

## Additional References

- [Architecture Rules](./references/architecture-rules.md)
- [Verification Checklist](./references/verification-checklist.md)
