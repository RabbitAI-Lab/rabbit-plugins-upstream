# Solidity Kit — Detailed Architecture Guide (Solidity 0.8.28 / SafeERC20, ReentrancyGuardTransient, Ownable2Step & CEI Escrow)

## 1. Strict CEI Ordering, Transient Reentrancy & SafeERC20 Accounting

- Pin exact compiler pragmas (`pragma solidity 0.8.28;`) and enforce Checks-Effects-Interactions on every state-mutating external function: validate preconditions, commit storage transitions, and only then invoke external token calls.
- Wrap all ERC-20 transfers with OpenZeppelin `SafeERC20` (`safeTransfer`, `safeTransferFrom`) and guard settlement entrypoints with `ReentrancyGuardTransient` (EIP-1153) to prevent cross-function and read-only reentrancy.
- Measure actual net balance delta (`balanceAfter - balanceBefore`) on token deposits if non-standard or fee-on-transfer ERC-20 tokens can ever be configured.
- Declare immutable token addresses and constructor zero-address checks (`if (token == address(0)) revert ZeroAddress()`) so contracts cannot deploy into bricked states.
- Prefer pull-over-push withdrawal patterns for multi-recipient payouts so one reverting receiver contract can never DoS batch settlement.

## 2. Gas-Efficient Custom Errors, Two-Step Admin & Invariant Fuzzing

- Use typed Solidity custom errors (`error InvalidDealState(uint256 dealId)`) instead of string `require` messages to cut deployment bytecode size and runtime revert gas.
- Inherit `Ownable2Step` (or timelocked multisig roles) for privileged administrative functions so a mistyped owner address transfer never permanently bricks governance.
- Emit indexed events for every state transition (`DealFunded`, `DealReleased`, `DealRefunded`) so off-chain indexers reconstruct contract state without scraping storage slots.
- Back every settlement contract with Foundry stateful invariant fuzz suites asserting `token.balanceOf(address(vault)) >= totalLockedEscrow` across arbitrary call sequences.
- Run Slither and Foundry gas snapshots in CI and verify zero unchecked low-level `.call` return values or dangerous `tx.origin` auth checks.
