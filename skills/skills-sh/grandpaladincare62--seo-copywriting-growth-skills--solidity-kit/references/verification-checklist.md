# Solidity Kit — Pre-Release Verification Checklist

## 1. Configuration & Baseline Gates

- [ ] Contract pins exact `pragma solidity 0.8.28;`, uses `SafeERC20`, `ReentrancyGuardTransient`, and `Ownable2Step`.
- [ ] Every external state mutation updates `d.status` and `totalLocked` strictly BEFORE calling `safeTransfer` (CEI pattern).
- [ ] All validation errors use typed custom `revert` errors and emit indexed events on fund, release, and refund transitions.

## 2. Runtime & Reliability Verification

- [ ] Foundry invariant suite verifies `settlementToken.balanceOf(address(vault)) >= vault.totalLocked()` across 10,000+ fuzzed sequences.
- [ ] Reentrancy attack mock attempting recursive `releaseDeal` / `refundExpired` reverts via transient storage guard.
- [ ] Slither static analysis reports zero high or medium findings on `TreasuryEscrowVault.sol`.
