# DeFi — Pre-Release Verification Checklist

## 1. Configuration & Baseline Gates

- [ ] `foundry.toml`, pinned `pragma solidity` versions, and remappings pass `node .agents/skills/defi/scripts/check-defi.mjs --strict`.
- [ ] Every external token transfer uses SafeERC20 return-data verification and executes strictly after state updates (CEI).
- [ ] All user-facing state transitions validate zero addresses, deadlines, and slippage bounds with custom errors.

## 2. Runtime & Reliability Verification

- [ ] Foundry stateful invariant suite confirms `ASSET.balanceOf(vault) >= totalTrackedAssets` across random deposit/redeem/donation sequences.
- [ ] Adversarial tests cover ERC-777/callback reentrancy, first-depositor inflation attacks, and non-boolean ERC-20 return payloads.
- [ ] `forge fmt --check`, `forge test --fuzz-runs 5000`, and Slither/Aderyn pass with zero high/medium findings.
