---
name: rust
description: "Production Rust backend engineering covering panic-free boundary parsing, validated newtype domain invariants, checked integer arithmetic, structured `Error` enums, and clippy lint hygiene."
license: MIT
metadata:
  category: "Memory-Safe Systems Backend Languages"
  version: "2.4.0"
---

# Rust

Production Rust backend engineering covering panic-free boundary parsing, validated newtype domain invariants, checked integer arithmetic, structured `Error` enums, and clippy lint hygiene.

## When to Use

Apply this skill when working on tasks involving:

- Designing panic-free Rust backend domain modules with zero `.unwrap()` or `.expect()` on untrusted inputs
- Enforcing compile-time domain invariants with validated newtypes (`AccountId`, `MinorUnits`) and `TryFrom` conversions
- Implementing structured `std::error::Error` enums with clear `Display` messages and typed error variants
- Eliminating integer overflow and floating-point drift in Rust financial/quota engines using `checked_add`/`checked_sub`
- Reducing unnecessary heap clones by borrowing slices (`&[T]`, `&str`) and preallocating `Vec::with_capacity`
- Hardening Rust workspace builds with `cargo clippy --all-targets -- -D warnings` and `#[must_use]` attributes

## Workspace & Compiler Baseline Check (Step 1)

When this skill is active in an AI coding agent (`Cursor`, `Claude Code`, `Windsurf`, `OpenCode`, `Codex`, or `Cline`), immediately run the bundled `check-rust.mjs --json` workspace diagnostic script from the project root as Step 1 before generating, refactoring, or reviewing code:

```console
node .agents/skills/rust/scripts/check-rust.mjs --json || node .claude/skills/rust/scripts/check-rust.mjs --json || node .cursor/skills/rust/scripts/check-rust.mjs --json
```

*(Automatically resolves whether the skill is installed at `.agents/skills/rust/scripts/check-rust.mjs`, `.claude/skills/rust/scripts/check-rust.mjs`, or `.cursor/skills/rust/scripts/check-rust.mjs`.)*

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

When implementing, refactoring, or auditing Rust modules, use the bundled read-only workspace inspector to inspect `Cargo.toml`, `Cargo.lock`, `rust-toolchain.toml`, target `*.rs` files, and Rust architectural gates (`validatedTryFromNewtypes`, `typedErrorDisplayAndStdError`, `checkedArithmeticMustUseAndWithCapacity`, `noUnwrapOrExpectInRustDomainHygiene`) before modifying files:

```console
node .agents/skills/rust/scripts/check-rust.mjs --json
```

*(If loaded from `.cursor/skills/rust` or `.claude/skills/rust`, run the corresponding `scripts/check-rust.mjs` path from the workspace root.)*

| Flag | Description |
| :--- | :--- |
| `--json` | Emit structured JSON workspace diagnostics (`rustDomainCargoReady`, `targetFilesFound`, `validatedTryFromNewtypes`, `typedErrorDisplayAndStdError`, `checkedArithmeticMustUseAndWithCapacity`, `noUnwrapOrExpectInRustDomainHygiene`, `strictPassed`, `recommendations`) |
| `--strict` | Exit with code 1 if `rustDomainCargoReady`, `targetFilesFound`, `validatedTryFromNewtypes`, `typedErrorDisplayAndStdError`, `checkedArithmeticMustUseAndWithCapacity`, or `noUnwrapOrExpectInRustDomainHygiene` fail (supported alone or combined with `--json` / `--schema`) |
| `--schema` | Print resolved Rust manifest inventory, matched files per gate, and anti-pattern diagnostics |
| `--cwd <dir>` | Inspect a target workspace directory instead of the current working directory |

## Implementation Workflow

1. Inspect `Cargo.toml` edition, `rust-version`, workspace lint tables, and domain error modules before modifying Rust backend crates. Run `node .agents/skills/rust/scripts/check-rust.mjs --json` from the workspace root to inspect active workspace baseline settings in one read-only pass.
2. Implement composable changes following `references/architecture-rules.md`.
3. Add or update deterministic tests covering nominal paths, boundary conditions, and failure states.
4. Verify workspace baseline invariants with `node .agents/skills/rust/scripts/check-rust.mjs --strict` and walk through `references/verification-checklist.md` before finalizing.

## Additional References

- [Architecture Rules](./references/architecture-rules.md)
- [Verification Checklist](./references/verification-checklist.md)
