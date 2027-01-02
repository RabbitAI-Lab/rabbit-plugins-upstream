# DeFi — Detailed Architecture Guide (Solidity 0.8.28 / Foundry / EVM Smart Contracts)

## 1. Checks-Effects-Interactions (CEI), SafeERC20 & Reentrancy Hardening

- Pin exact `pragma solidity 0.8.28;` compiler versions (zero floating `^` or `>=` pragmas) and enforce Checks-Effects-Interactions (CEI) plus an explicit reentrancy guard on every value-moving external entrypoint.
- Perform all ERC-20 transfers via SafeERC20 low-level return checks (`success && (data.length == 0 || abi.decode(data, (bool)))`) so tokens returning no boolean (e.g., USDT) never revert unexpectedly.
- Validate `recipient != address(0)`, non-zero amounts, `block.timestamp <= deadline`, and explicit `minSharesOut` / `minAssetsOut` slippage thresholds using gas-efficient custom errors.
- Defend vault share accounting against first-depositor donation/inflation attacks using virtual share/asset offsets and round strictly in favor of the protocol (down on mint/withdraw, up on redeem/deposit cost).
- Reject stale or zero oracle answers (`updatedAt == 0`, `block.timestamp - updatedAt > maxStaleAge`, `answer <= 0`) and never rely on single-block spot AMM reserves as a price oracle.

## 2. Foundry Stateful Invariant Testing, Accounting Conservation & Gas Safety

- Write Foundry handler-based stateful invariant tests (`invariant_*`) asserting that tracked protocol liabilities never exceed actual ERC-20 balances and share conversions round conservatively.
- Emit indexed events on every deposit, withdrawal, fee accrual, and governance parameter update so off-chain indexers and anomaly monitors reconstruct state deterministically.
- Keep storage layouts strictly append-only for upgradeable proxies, pack hot storage slots cleanly, and prefer `immutable` / `constant` fields to minimize SLOAD gas.
- Run `forge test --fuzz-runs 10000`, `forge snapshot --check`, and static analysis (Slither / Aderyn) in CI with zero unreviewed high or medium findings.
- Execute deployment scripts exclusively via hardware signers or encrypted Foundry keystores (`cast wallet`), never plaintext `.env` private keys.
