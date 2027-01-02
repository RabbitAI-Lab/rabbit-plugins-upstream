---
name: anchor
description: "Production Solana Anchor program engineering covering canonical PDA derivation, strict `#[derive(Accounts)]` constraints, checked arithmetic, rent-safe closure, and SPL `transfer_checked` CPIs. Includes bundled read-only workspace baseline inspector (`node .agents/skills/anchor/scripts/check-anchor.mjs --json`)."
license: MIT
metadata:
  category: "Web3 And Blockchain"
  version: "2.4.4"
---

# Anchor

Production Solana Anchor program engineering covering canonical PDA derivation, strict `#[derive(Accounts)]` constraints, checked arithmetic, rent-safe closure, and SPL `transfer_checked` CPIs.

## Mandatory Step 1 — Run Workspace Baseline Inspector First

**CRITICAL PREREQUISITE:** Before generating, reviewing, or modifying any code with this skill, you MUST execute the bundled read-only diagnostic script (`scripts/check-anchor.mjs --json`) via your Shell/Bash tool to load the live workspace AST, compiler, and dependency baseline JSON:

```console
node .agents/skills/anchor/scripts/check-anchor.mjs --json
```

1. **Mandatory Baseline Scan (Do Not Skip)**: Run `node .agents/skills/anchor/scripts/check-anchor.mjs --json` from the workspace root first (or if installed globally/per-agent under `~/.agents/skills/anchor`, `~/.claude/skills/anchor`, `.cursor/skills/anchor/scripts/check-anchor.mjs`, or `.claude/skills/anchor/scripts/check-anchor.mjs`, execute `node "<skill-folder-path>/scripts/check-anchor.mjs" --json` relative to this `SKILL.md` file) and parse `detectedPackages`, `configsFound`, `gates`, and `recommendations` before proposing changes.
2. **Apply Architecture Rules**: Implement composable changes aligned with the JSON baseline report and the reference patterns below.
3. **Post-Edit Verification**: Run `node .agents/skills/anchor/scripts/check-anchor.mjs --strict` to verify all baseline gates pass before finalizing.

## When to Use

Apply this skill when working on tasks involving:

- Building Solana smart contracts with Anchor (`anchor_lang` and `anchor_spl::token_interface`)
- Hardening Anchor instructions against missing signer, owner, PDA bump, and account-substitution exploits
- Implementing Token / Token-2022 escrow vaults using `transfer_checked` and canonical PDA signer seeds
- Auditing account space (`InitSpace`), integer overflow checks, and rent reclamation via `close = ...`

## Architecture & Implementation Rules

### 1. Canonical PDA Derivation, Account Constraints & Type Safety
- Derive every Program Derived Address with domain-separated `seeds = [...]` and canonical `bump`, persisting the bump in account state (`EscrowState.bump`) so subsequent instructions validate `bump = escrow.bump` without re-deriving.
- Bind every relational invariant declaratively inside `#[derive(Accounts)]` via `has_one`, `constraint = ... @ ErrorCode`, `token::mint`, and `token::authority`; never accept untrusted `AccountInfo` without explicit owner and discriminator checks.
- Compute exact account byte sizes with `#[derive(InitSpace)]` plus the 8-byte Anchor discriminator (`8 + EscrowState::INIT_SPACE`) so rent-exemption allocations never truncate or over-allocate.

### 2. Checked Arithmetic, CPI Hygiene & Atomic Rent Closure
- Use `checked_add`, `checked_sub`, `checked_mul`, and `checked_div` with explicit `#[error_code]` variants for every balance or fee calculation, and enable `overflow-checks = true` in Cargo release profiles.
- Invoke SPL transfers exclusively via `transfer_checked` passing `mint.decimals` so client-supplied decimal mismatches fail on-chain before moving lamports or tokens.
- Close emptied vault token accounts via `close_account` CPI and close Anchor state accounts with `close = maker` so rent lamports return atomically and discriminators are zeroed against revival attacks.

### 3. Reference Pattern (`programs/escrow/src/lib.rs`)

```rust
use anchor_lang::prelude::*;
use anchor_spl::token_interface::{
    close_account, transfer_checked, CloseAccount, Mint, TokenAccount, TokenInterface, TransferChecked,
};

declare_id!("Escrow1111111111111111111111111111111111111");

#[program]
pub mod escrow {
    use super::*;
    pub fn initialize_escrow(ctx: Context<InitializeEscrow>, seed: u64, amount: u64) -> Result<()> {
        require!(amount > 0, EscrowError::ZeroAmount);
        let s = &mut ctx.accounts.escrow_state;
        (s.maker, s.mint, s.seed, s.amount, s.bump) = (
            ctx.accounts.maker.key(), ctx.accounts.mint.key(), seed, amount, ctx.bumps.escrow_state,
        );
        let cpi = CpiContext::new(ctx.accounts.token_program.to_account_info(), TransferChecked {
            from: ctx.accounts.maker_ata.to_account_info(), mint: ctx.accounts.mint.to_account_info(),
            to: ctx.accounts.vault.to_account_info(), authority: ctx.accounts.maker.to_account_info(),
        });
        transfer_checked(cpi, amount, ctx.accounts.mint.decimals)
    }

    pub fn cancel_escrow(ctx: Context<CancelEscrow>) -> Result<()> {
        let seed_bytes = ctx.accounts.escrow_state.seed.to_le_bytes();
        let seeds: &[&[&[u8]]] = &[&[b"escrow", ctx.accounts.maker.key.as_ref(), &seed_bytes, &[ctx.accounts.escrow_state.bump]]];
        let refund = CpiContext::new_with_signer(ctx.accounts.token_program.to_account_info(), TransferChecked {
            from: ctx.accounts.vault.to_account_info(), mint: ctx.accounts.mint.to_account_info(),
            to: ctx.accounts.maker_ata.to_account_info(), authority: ctx.accounts.escrow_state.to_account_info(),
        }, seeds);
        transfer_checked(refund, ctx.accounts.vault.amount, ctx.accounts.mint.decimals)?;
        let close = CpiContext::new_with_signer(ctx.accounts.token_program.to_account_info(), CloseAccount {
            account: ctx.accounts.vault.to_account_info(), destination: ctx.accounts.maker.to_account_info(),
            authority: ctx.accounts.escrow_state.to_account_info(),
        }, seeds);
        close_account(close)
    }
}

#[derive(Accounts)]
#[instruction(seed: u64)]
pub struct InitializeEscrow<'info> {
    #[account(mut)] pub maker: Signer<'info>,
    pub mint: InterfaceAccount<'info, Mint>,
    #[account(mut, token::mint = mint, token::authority = maker)] pub maker_ata: InterfaceAccount<'info, TokenAccount>,
    #[account(init, payer = maker, space = 8 + EscrowState::INIT_SPACE, seeds = [b"escrow", maker.key().as_ref(), &seed.to_le_bytes()], bump)]
    pub escrow_state: Account<'info, EscrowState>,
    #[account(init, payer = maker, token::mint = mint, token::authority = escrow_state)]
    pub vault: InterfaceAccount<'info, TokenAccount>,
    pub token_program: Interface<'info, TokenInterface>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct CancelEscrow<'info> {
    #[account(mut)] pub maker: Signer<'info>,
    pub mint: InterfaceAccount<'info, Mint>,
    #[account(mut, token::mint = mint, token::authority = maker)] pub maker_ata: InterfaceAccount<'info, TokenAccount>,
    #[account(mut, close = maker, has_one = maker, has_one = mint, seeds = [b"escrow", maker.key().as_ref(), &escrow_state.seed.to_le_bytes()], bump = escrow_state.bump)]
    pub escrow_state: Account<'info, EscrowState>,
    #[account(mut, token::mint = mint, token::authority = escrow_state)] pub vault: InterfaceAccount<'info, TokenAccount>,
    pub token_program: Interface<'info, TokenInterface>,
}

#[account]
#[derive(InitSpace)]
pub struct EscrowState { pub maker: Pubkey, pub mint: Pubkey, pub seed: u64, pub amount: u64, pub bump: u8 }

#[error_code]
pub enum EscrowError { #[msg("Escrow deposit amount must be strictly positive.")] ZeroAmount }
```

## Anchor Workspace & Architecture Baseline Check (Baseline CLI)

When implementing, refactoring, or auditing Anchor modules, run the bundled zero-dependency, read-only workspace inspector (`node:fs`/`node:path` only, no `npm install` required) first to inspect `Anchor.toml`, `Cargo.toml`, `Cargo.lock`, target `*.rs` files, and Anchor architectural gates (`anchorProgramAndInitSpaceState`, `tokenInterfaceTransferCheckedCpi`, `pdaSignerSeedsAndAtomicCloseAccount`, `noRawAccountInfoUncheckedInAnchorHygiene`) in one pass instead of manual file-by-file probing:

```console
node .agents/skills/anchor/scripts/check-anchor.mjs --json
```

*(If this skill was loaded from `.cursor/skills/anchor`, `.claude/skills/anchor`, `.windsurf/skills/anchor`, or `skills/anchor`, replace `.agents/skills/anchor` with that skill directory path when running from the workspace root.)*

| Flag | Description |
| :--- | :--- |
| `--json` | Emit structured JSON workspace diagnostics with exit code `0` (`anchorTomlAndCargoOverflowReady`, `targetFilesFound`, `anchorProgramAndInitSpaceState`, `tokenInterfaceTransferCheckedCpi`, `pdaSignerSeedsAndAtomicCloseAccount`, `noRawAccountInfoUncheckedInAnchorHygiene`, `strictPassed`, `recommendations`) |
| `--strict` | Exit with code 1 if `anchorTomlAndCargoOverflowReady`, `targetFilesFound`, `anchorProgramAndInitSpaceState`, `tokenInterfaceTransferCheckedCpi`, `pdaSignerSeedsAndAtomicCloseAccount`, or `noRawAccountInfoUncheckedInAnchorHygiene` fail (supported alone or combined with `--json` / `--schema`) |
| `--schema` | Print resolved Anchor manifest inventory, matched files per gate, and anti-pattern diagnostics |
| `--cwd <dir>` | Inspect a target workspace directory instead of the current working directory |

## Implementation Workflow

1. **Baseline Workspace Scan**: Run `node .agents/skills/anchor/scripts/check-anchor.mjs --json` from the workspace root first to capture active manifests, target file inventory, and baseline gate status in one read-only pass. Inspect Anchor account structs, PDA seed derivation, SPL token interface constraints, and `Cargo.toml` release overflow settings before editing program instructions.
2. Implement composable changes following `references/architecture-rules.md`.
3. Add or update deterministic tests covering nominal paths, boundary conditions, and failure states.
4. **Post-Edit Verification**: Run `node .agents/skills/anchor/scripts/check-anchor.mjs --strict` to verify workspace baseline invariants and walk through `references/verification-checklist.md` before finalizing.

## Additional References

- [Architecture Rules](./references/architecture-rules.md)
- [Verification Checklist](./references/verification-checklist.md)
