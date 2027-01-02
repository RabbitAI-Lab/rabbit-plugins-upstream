---
name: defi
description: "Production DeFi smart contract architecture enforcing Checks-Effects-Interactions (CEI), SafeERC20 non-standard token handling, ERC-4626 inflation guards, and Foundry stateful invariant testing. Includes bundled read-only workspace baseline inspector (`node .agents/skills/defi/scripts/check-defi.mjs --json`)."
license: MIT
metadata:
  category: "Web3 & Blockchain"
  version: "2.4.4"
---

# DeFi

Production DeFi smart contract architecture enforcing Checks-Effects-Interactions (CEI), SafeERC20 non-standard token handling, ERC-4626 inflation guards, and Foundry stateful invariant testing.

## Mandatory Step 1 — Run Workspace Baseline Inspector First

**CRITICAL PREREQUISITE:** Before generating, reviewing, or modifying any code with this skill, you MUST execute the bundled read-only diagnostic script (`scripts/check-defi.mjs --json`) via your Shell/Bash tool to load the live workspace AST, compiler, and dependency baseline JSON:

```console
node .agents/skills/defi/scripts/check-defi.mjs --json
```

1. **Mandatory Baseline Scan (Do Not Skip)**: Run `node .agents/skills/defi/scripts/check-defi.mjs --json` from the workspace root first (or if installed globally/per-agent under `~/.agents/skills/defi`, `~/.claude/skills/defi`, `.cursor/skills/defi/scripts/check-defi.mjs`, or `.claude/skills/defi/scripts/check-defi.mjs`, execute `node "<skill-folder-path>/scripts/check-defi.mjs" --json` relative to this `SKILL.md` file) and parse `detectedPackages`, `configsFound`, `gates`, and `recommendations` before proposing changes.
2. **Apply Architecture Rules**: Implement composable changes aligned with the JSON baseline report and the reference patterns below.
3. **Post-Edit Verification**: Run `node .agents/skills/defi/scripts/check-defi.mjs --strict` to verify all baseline gates pass before finalizing.

## When to Use

Apply this skill when working on tasks involving:

- Authoring or auditing Solidity vaults, AMM routers, staking pools, and lending protocols in Foundry
- Eliminating reentrancy, first-depositor share inflation, oracle staleness, and non-standard ERC-20 return bugs
- Writing stateful Foundry invariant and fuzz test suites (`forge test`) verifying solvency and share conservation
- Hardening slippage bounds, transaction deadlines, custom errors, and immutable role boundaries

## Architecture & Implementation Rules

### 1. Checks-Effects-Interactions (CEI), SafeERC20 & Reentrancy Hardening
- Pin exact `pragma solidity 0.8.28;` compiler versions (zero floating `^` or `>=` pragmas) and enforce Checks-Effects-Interactions (CEI) plus an explicit reentrancy guard on every value-moving external entrypoint.
- Perform all ERC-20 transfers via SafeERC20 low-level return checks (`success && (data.length == 0 || abi.decode(data, (bool)))`) so tokens returning no boolean (e.g., USDT) never revert unexpectedly.
- Validate `recipient != address(0)`, non-zero amounts, `block.timestamp <= deadline`, and explicit `minSharesOut` / `minAssetsOut` slippage thresholds using gas-efficient custom errors.

### 2. Foundry Stateful Invariant Testing, Accounting Conservation & Gas Safety
- Write Foundry handler-based stateful invariant tests (`invariant_*`) asserting that tracked protocol liabilities never exceed actual ERC-20 balances and share conversions round conservatively.
- Emit indexed events on every deposit, withdrawal, fee accrual, and governance parameter update so off-chain indexers and anomaly monitors reconstruct state deterministically.
- Keep storage layouts strictly append-only for upgradeable proxies, pack hot storage slots cleanly, and prefer `immutable` / `constant` fields to minimize SLOAD gas.

### 3. Reference Pattern (`src/TreasuryVault.sol`)

```solidity
// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

interface IERC20Minimal {
    function balanceOf(address account) external view returns (uint256);
    function transfer(address to, uint256 value) external returns (bool);
    function transferFrom(address from, address to, uint256 value) external returns (bool);
}

/// @title TreasuryVault
/// @notice Hardened single-asset vault enforcing CEI, SafeERC20 low-level checks,
///         slippage/deadline bounds, and virtual offset share-inflation protection.
contract TreasuryVault {
    error ZeroAddress();
    error ZeroAmount();
    error DeadlineExpired(uint256 deadline, uint256 currentTimestamp);
    error SlippageExceeded(uint256 actual, uint256 minimum);
    error InsufficientShares(uint256 requested, uint256 available);
    error Reentrancy();
    error InvalidToken();
    error SafeTransferFailed();

    event Deposited(address indexed caller, address indexed receiver, uint256 assets, uint256 shares);
    event Redeemed(address indexed caller, address indexed receiver, uint256 assets, uint256 shares);

    uint256 private constant VIRTUAL_SHARES = 1e3;
    uint256 private constant VIRTUAL_ASSETS = 1;

    IERC20Minimal public immutable ASSET;
    uint256 public totalShares;
    uint256 public totalTrackedAssets;
    mapping(address => uint256) public shareBalance;
    uint256 private _lockStatus = 1;

    constructor(address assetToken) {
        if (assetToken == address(0)) revert ZeroAddress();
        if (assetToken.code.length == 0) revert InvalidToken();
        ASSET = IERC20Minimal(assetToken);
    }

    modifier nonReentrant() {
        if (_lockStatus == 2) revert Reentrancy();
        _lockStatus = 2;
        _;
        _lockStatus = 1;
    }

    function previewDeposit(uint256 assets) public view returns (uint256) {
        return (assets * (totalShares + VIRTUAL_SHARES)) / (totalTrackedAssets + VIRTUAL_ASSETS);
    }

    function previewRedeem(uint256 shares) public view returns (uint256) {
        return (shares * (totalTrackedAssets + VIRTUAL_ASSETS)) / (totalShares + VIRTUAL_SHARES);
    }

    function deposit(
        uint256 assets,
        address receiver,
        uint256 minSharesOut,
        uint256 deadline
    ) external nonReentrant returns (uint256 shares) {
        if (block.timestamp > deadline) revert DeadlineExpired(deadline, block.timestamp);
        if (receiver == address(0)) revert ZeroAddress();
        if (assets == 0) revert ZeroAmount();

        shares = previewDeposit(assets);
        if (shares < minSharesOut) revert SlippageExceeded(shares, minSharesOut);

        // Effects before interactions (CEI)
        totalShares += shares;
        totalTrackedAssets += assets;
        shareBalance[receiver] += shares;
        emit Deposited(msg.sender, receiver, assets, shares);

        _safeTransferFrom(ASSET, msg.sender, address(this), assets);
    }

    function redeem(
        uint256 shares,
        address receiver,
        uint256 minAssetsOut,
        uint256 deadline
    ) external nonReentrant returns (uint256 assets) {
        if (block.timestamp > deadline) revert DeadlineExpired(deadline, block.timestamp);
        if (receiver == address(0)) revert ZeroAddress();
        if (shares == 0) revert ZeroAmount();

        uint256 owned = shareBalance[msg.sender];
        if (owned < shares) revert InsufficientShares(shares, owned);

        assets = previewRedeem(shares);
        if (assets < minAssetsOut) revert SlippageExceeded(assets, minAssetsOut);

        // Effects before interactions (CEI)
        unchecked {
            shareBalance[msg.sender] = owned - shares;
            totalShares -= shares;
            totalTrackedAssets -= assets;
        }
        emit Redeemed(msg.sender, receiver, assets, shares);

        _safeTransfer(ASSET, receiver, assets);
    }

    function _safeTransfer(IERC20Minimal token, address to, uint256 value) private {
        if (address(token).code.length == 0) revert InvalidToken();
        (bool ok, bytes memory ret) = address(token).call(
            abi.encodeWithSelector(IERC20Minimal.transfer.selector, to, value)
        );
        if (!ok || (ret.length != 0 && !abi.decode(ret, (bool)))) {
            revert SafeTransferFailed();
        }
    }

    function _safeTransferFrom(
        IERC20Minimal token,
        address from,
        address to,
        uint256 value
    ) private {
        if (address(token).code.length == 0) revert InvalidToken();
        (bool ok, bytes memory ret) = address(token).call(
            abi.encodeWithSelector(IERC20Minimal.transferFrom.selector, from, to, value)
        );
        if (!ok || (ret.length != 0 && !abi.decode(ret, (bool)))) {
            revert SafeTransferFailed();
        }
    }
}
```

## DeFi Workspace & Architecture Baseline Check (Baseline CLI)

When implementing, refactoring, or auditing DeFi modules, run the bundled zero-dependency, read-only workspace inspector (`node:fs`/`node:path` only, no `npm install` required) first to inspect `foundry.toml`, `remappings.txt`, `hardhat.config.ts`, target `*.sol` files, and DeFi architectural gates (`pinnedSolidityPragmaAndVirtualShares`, `ceiReentrancyAndSlippageGuards`, `lowLevelSafeTransferReturnCheck`, `noFloatingPragmaOrTxOriginHygiene`) in one pass instead of manual file-by-file probing:

```console
node .agents/skills/defi/scripts/check-defi.mjs --json
```

*(If this skill was loaded from `.cursor/skills/defi`, `.claude/skills/defi`, `.windsurf/skills/defi`, or `skills/defi`, replace `.agents/skills/defi` with that skill directory path when running from the workspace root.)*

| Flag | Description |
| :--- | :--- |
| `--json` | Emit structured JSON workspace diagnostics with exit code `0` (`foundryDeFiConfigReady`, `targetFilesFound`, `pinnedSolidityPragmaAndVirtualShares`, `ceiReentrancyAndSlippageGuards`, `lowLevelSafeTransferReturnCheck`, `noFloatingPragmaOrTxOriginHygiene`, `strictPassed`, `recommendations`) |
| `--strict` | Exit with code 1 if `foundryDeFiConfigReady`, `targetFilesFound`, `pinnedSolidityPragmaAndVirtualShares`, `ceiReentrancyAndSlippageGuards`, `lowLevelSafeTransferReturnCheck`, or `noFloatingPragmaOrTxOriginHygiene` fail (supported alone or combined with `--json` / `--schema`) |
| `--schema` | Print resolved DeFi manifest inventory, matched files per gate, and anti-pattern diagnostics |
| `--cwd <dir>` | Inspect a target workspace directory instead of the current working directory |

## Implementation Workflow

1. **Baseline Workspace Scan**: Run `node .agents/skills/defi/scripts/check-defi.mjs --json` from the workspace root first to capture active manifests, target file inventory, and baseline gate status in one read-only pass. Inspect `foundry.toml`, exact Solidity compiler pragmas, ERC-20 interaction sites, and invariant handlers before editing.
2. Implement composable changes following `references/architecture-rules.md`.
3. Add or update deterministic tests covering nominal paths, boundary conditions, and failure states.
4. **Post-Edit Verification**: Run `node .agents/skills/defi/scripts/check-defi.mjs --strict` to verify workspace baseline invariants and walk through `references/verification-checklist.md` before finalizing.

## Additional References

- [Architecture Rules](./references/architecture-rules.md)
- [Verification Checklist](./references/verification-checklist.md)
