---
name: rust
description: "Production Rust backend engineering covering panic-free boundary parsing, validated newtype domain invariants, checked integer arithmetic, structured `Error` enums, and clippy lint hygiene. Includes bundled read-only workspace baseline inspector (`node .agents/skills/rust/scripts/check-rust.mjs --json`)."
license: MIT
metadata:
  category: "Memory-Safe Systems Backend Languages"
  version: "2.4.4"
---

# Rust

Production Rust backend engineering covering panic-free boundary parsing, validated newtype domain invariants, checked integer arithmetic, structured `Error` enums, and clippy lint hygiene.

## Mandatory Step 1 — Run Workspace Baseline Inspector First

**CRITICAL PREREQUISITE:** Before generating, reviewing, or modifying any code with this skill, you MUST execute the bundled read-only diagnostic script (`scripts/check-rust.mjs --json`) via your Shell/Bash tool to load the live workspace AST, compiler, and dependency baseline JSON:

```console
node .agents/skills/rust/scripts/check-rust.mjs --json
```

1. **Mandatory Baseline Scan (Do Not Skip)**: Run `node .agents/skills/rust/scripts/check-rust.mjs --json` from the workspace root first (or if installed globally/per-agent under `~/.agents/skills/rust`, `~/.claude/skills/rust`, `.cursor/skills/rust/scripts/check-rust.mjs`, or `.claude/skills/rust/scripts/check-rust.mjs`, execute `node "<skill-folder-path>/scripts/check-rust.mjs" --json` relative to this `SKILL.md` file) and parse `detectedPackages`, `configsFound`, `gates`, and `recommendations` before proposing changes.
2. **Apply Architecture Rules**: Implement composable changes aligned with the JSON baseline report and the reference patterns below.
3. **Post-Edit Verification**: Run `node .agents/skills/rust/scripts/check-rust.mjs --strict` to verify all baseline gates pass before finalizing.

## When to Use

Apply this skill when working on tasks involving:

- Designing panic-free Rust backend domain modules with zero `.unwrap()` or `.expect()` on untrusted inputs
- Enforcing compile-time domain invariants with validated newtypes (`AccountId`, `MinorUnits`) and `TryFrom` conversions
- Implementing structured `std::error::Error` enums with clear `Display` messages and typed error variants
- Eliminating integer overflow and floating-point drift in Rust financial/quota engines using `checked_add`/`checked_sub`
- Reducing unnecessary heap clones by borrowing slices (`&[T]`, `&str`) and preallocating `Vec::with_capacity`
- Hardening Rust workspace builds with `cargo clippy --all-targets -- -D warnings` and `#[must_use]` attributes

## Architecture & Implementation Rules

### 1. Panic-Free Boundaries, Validated Newtypes & Checked Arithmetic
- Forbid `.unwrap()`, `.expect()`, and unchecked slice indexing (`buf[i]`) on any external or runtime-derived data; return explicit `Result<T, DomainError>` values instead.
- Wrap primitive domain identifiers and quantities in validated newtypes (`AccountId`, `MinorUnits`) constructed exclusively through `TryFrom` or fallible constructors.
- Perform all monetary, counter, and byte-offset math using `checked_add`, `checked_sub`, or `saturating_*` so release-mode builds never silently wrap on integer overflow.
- Annotate pure constructors, error-bearing values, and state-transition outputs with `#[must_use]` so callers cannot silently discard computed results.

### 2. Ownership Hygiene, Zero-Copy Borrowing & Strict Workspace Lint Gates
- Accept borrowed views (`&str`, `&[T]`) at function boundaries instead of `&String` or `&Vec<T>`, and preallocate output buffers via `Vec::with_capacity(n)`.
- Keep `MutexGuard` scopes minimal and never hold a `std::sync::Mutex` lock across an `.await` point or blocking I/O syscall.
- Gate CI with `cargo clippy --workspace --all-targets -- -D warnings`, `cargo test --workspace`, and `cargo audit` for dependency advisories.
- Derive `Debug`, `Clone`, `PartialEq`, `Eq` deliberately and implement custom `Debug` redaction on credential or bearer wrappers so secrets never enter logs.

### 3. Reference Pattern (`src/domain/ledger_entry.rs`)

```rust
use std::collections::HashMap;
use std::error::Error;
use std::fmt;

#[derive(Debug, Clone, PartialEq, Eq, Hash)]
pub struct AccountId(String);

impl TryFrom<&str> for AccountId {
    type Error = LedgerError;
    fn try_from(raw: &str) -> Result<Self, Self::Error> {
        let trimmed = raw.trim();
        let valid = trimmed.bytes().all(|b| b.is_ascii_alphanumeric() || b == b'_' || b == b'-');
        if trimmed.len() < 4 || trimmed.len() > 64 || !valid {
            return Err(LedgerError::InvalidAccountId);
        }
        Ok(Self(trimmed.to_owned()))
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct TransferCommand<'a> {
    pub from: &'a AccountId,
    pub to: &'a AccountId,
    pub amount_minor: i64,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub enum LedgerError {
    InvalidAccountId,
    NonPositiveAmount(i64),
    SameAccountTransfer,
    InsufficientFunds { available: i64, required: i64 },
    BalanceOverflow,
}

impl fmt::Display for LedgerError {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::InvalidAccountId => write!(f, "account identifier failed syntax validation"),
            Self::NonPositiveAmount(v) => write!(f, "transfer amount must be positive, got {v}"),
            Self::SameAccountTransfer => write!(f, "source and destination accounts must differ"),
            Self::InsufficientFunds { available, required } => write!(f, "insufficient funds: {available} < {required}"),
            Self::BalanceOverflow => write!(f, "checked integer overflow while updating balance"),
        }
    }
}

impl Error for LedgerError {}

#[must_use]
pub fn apply_transfers(balances: &mut HashMap<AccountId, i64>, commands: &[TransferCommand<'_>]) -> Result<Vec<i64>, LedgerError> {
    let mut updated_destinations = Vec::with_capacity(commands.len());
    for cmd in commands {
        if cmd.amount_minor <= 0 { return Err(LedgerError::NonPositiveAmount(cmd.amount_minor)); }
        if cmd.from == cmd.to { return Err(LedgerError::SameAccountTransfer); }
        let src_bal = balances.get(cmd.from).copied().unwrap_or(0);
        if src_bal < cmd.amount_minor {
            return Err(LedgerError::InsufficientFunds { available: src_bal, required: cmd.amount_minor });
        }
        let dst_bal = balances.get(cmd.to).copied().unwrap_or(0);
        let new_src = src_bal.checked_sub(cmd.amount_minor).ok_or(LedgerError::BalanceOverflow)?;
        let new_dst = dst_bal.checked_add(cmd.amount_minor).ok_or(LedgerError::BalanceOverflow)?;
        balances.insert(cmd.from.clone(), new_src);
        balances.insert(cmd.to.clone(), new_dst);
        updated_destinations.push(new_dst);
    }
    Ok(updated_destinations)
}
```

## Rust Workspace & Architecture Baseline Check (Baseline CLI)

When implementing, refactoring, or auditing Rust modules, run the bundled zero-dependency, read-only workspace inspector (`node:fs`/`node:path` only, no `npm install` required) first to inspect `Cargo.toml`, `Cargo.lock`, `rust-toolchain.toml`, target `*.rs` files, and Rust architectural gates (`validatedTryFromNewtypes`, `typedErrorDisplayAndStdError`, `checkedArithmeticMustUseAndWithCapacity`, `noUnwrapOrExpectInRustDomainHygiene`) in one pass instead of manual file-by-file probing:

```console
node .agents/skills/rust/scripts/check-rust.mjs --json
```

*(If this skill was loaded from `.cursor/skills/rust`, `.claude/skills/rust`, `.windsurf/skills/rust`, or `skills/rust`, replace `.agents/skills/rust` with that skill directory path when running from the workspace root.)*

| Flag | Description |
| :--- | :--- |
| `--json` | Emit structured JSON workspace diagnostics with exit code `0` (`rustDomainCargoReady`, `targetFilesFound`, `validatedTryFromNewtypes`, `typedErrorDisplayAndStdError`, `checkedArithmeticMustUseAndWithCapacity`, `noUnwrapOrExpectInRustDomainHygiene`, `strictPassed`, `recommendations`) |
| `--strict` | Exit with code 1 if `rustDomainCargoReady`, `targetFilesFound`, `validatedTryFromNewtypes`, `typedErrorDisplayAndStdError`, `checkedArithmeticMustUseAndWithCapacity`, or `noUnwrapOrExpectInRustDomainHygiene` fail (supported alone or combined with `--json` / `--schema`) |
| `--schema` | Print resolved Rust manifest inventory, matched files per gate, and anti-pattern diagnostics |
| `--cwd <dir>` | Inspect a target workspace directory instead of the current working directory |

## Implementation Workflow

1. **Baseline Workspace Scan**: Run `node .agents/skills/rust/scripts/check-rust.mjs --json` from the workspace root first to capture active manifests, target file inventory, and baseline gate status in one read-only pass. Inspect `Cargo.toml` edition, `rust-version`, workspace lint tables, and domain error modules before modifying Rust backend crates.
2. Implement composable changes following `references/architecture-rules.md`.
3. Add or update deterministic tests covering nominal paths, boundary conditions, and failure states.
4. **Post-Edit Verification**: Run `node .agents/skills/rust/scripts/check-rust.mjs --strict` to verify workspace baseline invariants and walk through `references/verification-checklist.md` before finalizing.

## Additional References

- [Architecture Rules](./references/architecture-rules.md)
- [Verification Checklist](./references/verification-checklist.md)
