---
name: fastapi-pydantic-kit
description: "Production Python async API kit pairing modular `fastapi` `APIRouter` endpoints with strict Pydantic v2 `ConfigDict(extra='forbid')` schemas, typed `Depends` injection, and idempotent transfer semantics. Includes bundled read-only workspace baseline inspector (`node .agents/skills/fastapi-pydantic-kit/scripts/check-fastapi-pydantic-kit.mjs --json`)."
license: MIT
metadata:
  category: "Python Async Web APIs"
  version: "2.4.4"
---

# Fastapi Pydantic Kit

Production Python async API kit pairing modular `fastapi` `APIRouter` endpoints with strict Pydantic v2 `ConfigDict(extra='forbid')` schemas, typed `Depends` injection, and idempotent transfer semantics.

## Mandatory Step 1 — Run Workspace Baseline Inspector First

**CRITICAL PREREQUISITE:** Before generating, reviewing, or modifying any code with this skill, you MUST execute the bundled read-only diagnostic script (`scripts/check-fastapi-pydantic-kit.mjs --json`) via your Shell/Bash tool to load the live workspace AST, compiler, and dependency baseline JSON:

```console
node .agents/skills/fastapi-pydantic-kit/scripts/check-fastapi-pydantic-kit.mjs --json
```

1. **Mandatory Baseline Scan (Do Not Skip)**: Run `node .agents/skills/fastapi-pydantic-kit/scripts/check-fastapi-pydantic-kit.mjs --json` from the workspace root first (or if installed globally/per-agent under `~/.agents/skills/fastapi-pydantic-kit`, `~/.claude/skills/fastapi-pydantic-kit`, `.cursor/skills/fastapi-pydantic-kit/scripts/check-fastapi-pydantic-kit.mjs`, or `.claude/skills/fastapi-pydantic-kit/scripts/check-fastapi-pydantic-kit.mjs`, execute `node "<skill-folder-path>/scripts/check-fastapi-pydantic-kit.mjs" --json` relative to this `SKILL.md` file) and parse `detectedPackages`, `configsFound`, `gates`, and `recommendations` before proposing changes.
2. **Apply Architecture Rules**: Implement composable changes aligned with the JSON baseline report and the reference patterns below.
3. **Post-Edit Verification**: Run `node .agents/skills/fastapi-pydantic-kit/scripts/check-fastapi-pydantic-kit.mjs --strict` to verify all baseline gates pass before finalizing.

## When to Use

Apply this skill when working on tasks involving:

- Building modular Python async HTTP endpoints with `fastapi` `APIRouter` and typed `Annotated[..., Depends(...)]` injection
- Validating request/response contracts with strict Pydantic v2 `BaseModel`, `ConfigDict(extra='forbid')`, and `model_validator` invariants
- Eliminating event-loop stalls by isolating async I/O repositories from synchronous CPU or blocking driver calls
- Enforcing `Idempotency-Key` headers, explicit `response_model` filtering, and deterministic 4xx/409 error envelopes

## Architecture & Implementation Rules

### 1. Strict Pydantic v2 Contracts & Boundary Validation
- Configure every inbound request schema with `model_config = ConfigDict(extra='forbid', frozen=True, str_strip_whitespace=True)` so unexpected fields fail fast with HTTP 422 instead of silently passing through.
- Express cross-field invariants (distinct source/destination IDs, bounded monetary decimals, valid date ranges) inside `@model_validator(mode='after')` so domain services only receive valid value objects.
- Declare explicit `response_model` DTOs on every `APIRouter` route so internal ORM attributes, audit columns, or credential hashes can never leak into serialized JSON responses.

### 2. Async Event-Loop Hygiene, Dependency Injection & Lifespan Cleanup
- Inject database sessions, auth principals, and repository clients via `Annotated[..., Depends(...)]` so routes remain trivially testable with `dependency_overrides` and zero module-level connection globals.
- Never invoke blocking network or disk I/O (`requests`, synchronous SQL drivers) inside `async def` route handlers; use native async drivers or offload bounded work explicitly.
- Manage shared HTTP connection pools and database engines inside an async lifespan context manager so startup verifies readiness and shutdown drains pools cleanly.

### 3. Reference Pattern (`src/api/routers/ledger_transfers.py`)

```python3
from __future__ import annotations

from datetime import datetime
from typing import Annotated, Protocol
from uuid import UUID

from fastapi import APIRouter, Depends, Header, HTTPException, status
from pydantic import BaseModel, ConfigDict, Field, model_validator

router = APIRouter(prefix="/v1/transfers", tags=["transfers"])


class TransferRequest(BaseModel):
    model_config = ConfigDict(extra="forbid", frozen=True, str_strip_whitespace=True)

    source_account_id: UUID
    destination_account_id: UUID
    amount_cents: int = Field(gt=0, le=50_000_000)
    currency: str = Field(pattern=r"^[A-Z]{3}$")
    memo: str = Field(default="", max_length=140)

    @model_validator(mode="after")
    def validate_distinct_accounts(self) -> TransferRequest:
        if self.source_account_id == self.destination_account_id:
            raise ValueError("source_account_id and destination_account_id must differ")
        return self


class TransferResponse(BaseModel):
    model_config = ConfigDict(frozen=True)

    transfer_id: UUID
    status: str
    amount_cents: int
    currency: str
    created_at: datetime


class TransferRepository(Protocol):
    async def create_transfer(
        self, payload: TransferRequest, idempotency_key: str
    ) -> TransferResponse | None: ...


def get_transfer_repo() -> TransferRepository:
    raise RuntimeError("TransferRepository dependency must be wired at app startup")


@router.post("", response_model=TransferResponse, status_code=status.HTTP_201_CREATED)
async def create_transfer(
    payload: TransferRequest,
    repo: Annotated[TransferRepository, Depends(get_transfer_repo)],
    idempotency_key: Annotated[str, Header(alias="Idempotency-Key", min_length=16, max_length=128)],
) -> TransferResponse:
    created = await repo.create_transfer(payload, idempotency_key=idempotency_key)
    if created is None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Duplicate transfer for Idempotency-Key",
        )
    return created
```

## Fastapi Pydantic Kit Workspace & Architecture Baseline Check (Baseline CLI)

When implementing, refactoring, or auditing Fastapi Pydantic Kit modules, run the bundled zero-dependency, read-only workspace inspector (`node:fs`/`node:path` only, no `npm install` required) first to inspect `pyproject.toml`, `requirements.txt`, `uv.lock`, target `*.py` files, and Fastapi Pydantic Kit architectural gates (`strictFrozenConfigDictAndModelValidator`, `annotatedDependsProtocolInjection`, `responseModelIdempotencyHeaderAnd409Conflict`, `noExtraAllowOrPydanticV1ValidatorHygiene`) in one pass instead of manual file-by-file probing:

```console
node .agents/skills/fastapi-pydantic-kit/scripts/check-fastapi-pydantic-kit.mjs --json
```

*(If this skill was loaded from `.cursor/skills/fastapi-pydantic-kit`, `.claude/skills/fastapi-pydantic-kit`, `.windsurf/skills/fastapi-pydantic-kit`, or `skills/fastapi-pydantic-kit`, replace `.agents/skills/fastapi-pydantic-kit` with that skill directory path when running from the workspace root.)*

| Flag | Description |
| :--- | :--- |
| `--json` | Emit structured JSON workspace diagnostics with exit code `0` (`fastapiPydanticPyprojectReady`, `targetFilesFound`, `strictFrozenConfigDictAndModelValidator`, `annotatedDependsProtocolInjection`, `responseModelIdempotencyHeaderAnd409Conflict`, `noExtraAllowOrPydanticV1ValidatorHygiene`, `strictPassed`, `recommendations`) |
| `--strict` | Exit with code 1 if `fastapiPydanticPyprojectReady`, `targetFilesFound`, `strictFrozenConfigDictAndModelValidator`, `annotatedDependsProtocolInjection`, `responseModelIdempotencyHeaderAnd409Conflict`, or `noExtraAllowOrPydanticV1ValidatorHygiene` fail (supported alone or combined with `--json` / `--schema`) |
| `--schema` | Print resolved Fastapi Pydantic Kit manifest inventory, matched files per gate, and anti-pattern diagnostics |
| `--cwd <dir>` | Inspect a target workspace directory instead of the current working directory |

## Implementation Workflow

1. **Baseline Workspace Scan**: Run `node .agents/skills/fastapi-pydantic-kit/scripts/check-fastapi-pydantic-kit.mjs --json` from the workspace root first to capture active manifests, target file inventory, and baseline gate status in one read-only pass. Inspect `APIRouter` route contracts, Pydantic v2 `ConfigDict` strictness, and `Depends` repository bindings before adding or modifying endpoints.
2. Implement composable changes following `references/architecture-rules.md`.
3. Add or update deterministic tests covering nominal paths, boundary conditions, and failure states.
4. **Post-Edit Verification**: Run `node .agents/skills/fastapi-pydantic-kit/scripts/check-fastapi-pydantic-kit.mjs --strict` to verify workspace baseline invariants and walk through `references/verification-checklist.md` before finalizing.

## Additional References

- [Architecture Rules](./references/architecture-rules.md)
- [Verification Checklist](./references/verification-checklist.md)
