---
name: solidity-kit
description: "Production EVM smart contract engineering kit targeting Solidity `0.8.28` with `SafeERC20`, EIP-1153 `ReentrancyGuardTransient`, `Ownable2Step`, strict Checks-Effects-Interactions, and custom errors. Includes bundled read-only workspace baseline inspector (`node .agents/skills/solidity-kit/scripts/check-solidity-kit.mjs --json`)."
license: MIT
metadata:
  category: "Smart Contracts & EVM Security"
  version: "2.4.4"
---

# Solidity Kit

Production EVM smart contract engineering kit targeting Solidity `0.8.28` with `SafeERC20`, EIP-1153 `ReentrancyGuardTransient`, `Ownable2Step`, strict Checks-Effects-Interactions, and custom errors.

## Mandatory Step 1 — Run Workspace Baseline Inspector First

**CRITICAL PREREQUISITE:** Before generating, reviewing, or modifying any code with this skill, you MUST execute the bundled read-only diagnostic script (`scripts/check-solidity-kit.mjs --json`) via your Shell/Bash tool to load the live workspace AST, compiler, and dependency baseline JSON:

```console
node .agents/skills/solidity-kit/scripts/check-solidity-kit.mjs --json
```

1. **Mandatory Baseline Scan (Do Not Skip)**: Run `node .agents/skills/solidity-kit/scripts/check-solidity-kit.mjs --json` from the workspace root first (or if installed globally/per-agent under `~/.agents/skills/solidity-kit`, `~/.claude/skills/solidity-kit`, `.cursor/skills/solidity-kit/scripts/check-solidity-kit.mjs`, or `.claude/skills/solidity-kit/scripts/check-solidity-kit.mjs`, execute `node "<skill-folder-path>/scripts/check-solidity-kit.mjs" --json` relative to this `SKILL.md` file) and parse `detectedPackages`, `configsFound`, `gates`, and `recommendations` before proposing changes.
2. **Apply Architecture Rules**: Implement composable changes aligned with the JSON baseline report and the reference patterns below.
3. **Post-Edit Verification**: Run `node .agents/skills/solidity-kit/scripts/check-solidity-kit.mjs --strict` to verify all baseline gates pass before finalizing.

## When to Use

Apply this skill when working on tasks involving:

- Writing audited-grade Solidity `0.8.28` escrow and treasury contracts following strict Checks-Effects-Interactions
- Guarding external ERC-20 token transfers with OpenZeppelin `SafeERC20` and EIP-1153 `ReentrancyGuardTransient`
- Replacing expensive revert strings with typed custom errors and two-step ownership handoff (`Ownable2Step`)
- Eliminating fee-on-transfer accounting mismatches and zero-address fund locks in EVM settlement contracts

## Architecture & Implementation Rules

### 1. Strict CEI Ordering, Transient Reentrancy & SafeERC20 Accounting
- Pin exact compiler pragmas (`pragma solidity 0.8.28;`) and enforce Checks-Effects-Interactions on every state-mutating external function: validate preconditions, commit storage transitions, and only then invoke external token calls.
- Wrap all ERC-20 transfers with OpenZeppelin `SafeERC20` (`safeTransfer`, `safeTransferFrom`) and guard settlement entrypoints with `ReentrancyGuardTransient` (EIP-1153) to prevent cross-function and read-only reentrancy.
- Measure actual net balance delta (`balanceAfter - balanceBefore`) on token deposits if non-standard or fee-on-transfer ERC-20 tokens can ever be configured.

### 2. Gas-Efficient Custom Errors, Two-Step Admin & Invariant Fuzzing
- Use typed Solidity custom errors (`error InvalidDealState(uint256 dealId)`) instead of string `require` messages to cut deployment bytecode size and runtime revert gas.
- Inherit `Ownable2Step` (or timelocked multisig roles) for privileged administrative functions so a mistyped owner address transfer never permanently bricks governance.
- Emit indexed events for every state transition (`DealFunded`, `DealReleased`, `DealRefunded`) so off-chain indexers reconstruct contract state without scraping storage slots.

### 3. Reference Pattern (`contracts/TreasuryEscrowVault.sol`)

```solidity
// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";
import {Ownable2Step} from "@openzeppelin/contracts/access/Ownable2Step.sol";
import {ReentrancyGuardTransient} from "@openzeppelin/contracts/utils/ReentrancyGuardTransient.sol";

contract TreasuryEscrowVault is Ownable2Step, ReentrancyGuardTransient {
    using SafeERC20 for IERC20;

    enum DealStatus { None, Funded, Released, Refunded }
    struct Deal { address payer; address payee; uint96 amount; uint64 deadline; DealStatus status; }

    error ZeroAddress();
    error InvalidAmount();
    error InvalidDeadline();
    error UnauthorizedCaller();
    error InvalidDealState(uint256 dealId);
    error DeadlineNotReached(uint64 deadline);

    IERC20 public immutable settlementToken;
    uint256 public nextDealId = 1;
    uint256 public totalLocked;
    mapping(uint256 => Deal) public deals;

    event DealFunded(uint256 indexed dealId, address indexed payer, address indexed payee, uint96 amount, uint64 deadline);
    event DealReleased(uint256 indexed dealId, address indexed payee, uint96 amount);
    event DealRefunded(uint256 indexed dealId, address indexed payer, uint96 amount);

    constructor(IERC20 token_, address initialOwner) Ownable(initialOwner) {
        if (address(token_) == address(0) || initialOwner == address(0)) revert ZeroAddress();
        settlementToken = token_;
    }

    function fundDeal(address payee, uint96 amount, uint64 deadline) external nonReentrant returns (uint256 dealId) {
        if (payee == address(0)) revert ZeroAddress();
        if (amount == 0) revert InvalidAmount();
        if (deadline <= block.timestamp) revert InvalidDeadline();
        dealId = nextDealId++;
        deals[dealId] = Deal({payer: msg.sender, payee: payee, amount: amount, deadline: deadline, status: DealStatus.Funded});
        totalLocked += amount;
        settlementToken.safeTransferFrom(msg.sender, address(this), amount);
        emit DealFunded(dealId, msg.sender, payee, amount, deadline);
    }

    function releaseDeal(uint256 dealId) external nonReentrant {
        Deal storage d = deals[dealId];
        if (d.status != DealStatus.Funded) revert InvalidDealState(dealId);
        if (msg.sender != d.payer && msg.sender != owner()) revert UnauthorizedCaller();
        d.status = DealStatus.Released;
        totalLocked -= d.amount;
        settlementToken.safeTransfer(d.payee, d.amount);
        emit DealReleased(dealId, d.payee, d.amount);
    }

    function refundExpired(uint256 dealId) external nonReentrant {
        Deal storage d = deals[dealId];
        if (d.status != DealStatus.Funded) revert InvalidDealState(dealId);
        if (block.timestamp < d.deadline) revert DeadlineNotReached(d.deadline);
        d.status = DealStatus.Refunded;
        totalLocked -= d.amount;
        settlementToken.safeTransfer(d.payer, d.amount);
        emit DealRefunded(dealId, d.payer, d.amount);
    }
}
```

## Solidity Kit Workspace & Architecture Baseline Check (Baseline CLI)

When implementing, refactoring, or auditing Solidity Kit modules, run the bundled zero-dependency, read-only workspace inspector (`node:fs`/`node:path` only, no `npm install` required) first to inspect `foundry.toml`, `remappings.txt`, `hardhat.config.ts`, target `*.sol` files, and Solidity Kit architectural gates (`pinnedPragmaSafeErc20Ownable2StepTransientGuard`, `strictCeiStateUpdateBeforeSafeTransfer`, `customErrorsAndIndexedDealEvents`, `noUncheckedIerc20TransferInSolidityKitHygiene`) in one pass instead of manual file-by-file probing:

```console
node .agents/skills/solidity-kit/scripts/check-solidity-kit.mjs --json
```

*(If this skill was loaded from `.cursor/skills/solidity-kit`, `.claude/skills/solidity-kit`, `.windsurf/skills/solidity-kit`, or `skills/solidity-kit`, replace `.agents/skills/solidity-kit` with that skill directory path when running from the workspace root.)*

| Flag | Description |
| :--- | :--- |
| `--json` | Emit structured JSON workspace diagnostics with exit code `0` (`foundryOpenZeppelinConfigReady`, `targetFilesFound`, `pinnedPragmaSafeErc20Ownable2StepTransientGuard`, `strictCeiStateUpdateBeforeSafeTransfer`, `customErrorsAndIndexedDealEvents`, `noUncheckedIerc20TransferInSolidityKitHygiene`, `strictPassed`, `recommendations`) |
| `--strict` | Exit with code 1 if `foundryOpenZeppelinConfigReady`, `targetFilesFound`, `pinnedPragmaSafeErc20Ownable2StepTransientGuard`, `strictCeiStateUpdateBeforeSafeTransfer`, `customErrorsAndIndexedDealEvents`, or `noUncheckedIerc20TransferInSolidityKitHygiene` fail (supported alone or combined with `--json` / `--schema`) |
| `--schema` | Print resolved Solidity Kit manifest inventory, matched files per gate, and anti-pattern diagnostics |
| `--cwd <dir>` | Inspect a target workspace directory instead of the current working directory |

## Implementation Workflow

1. **Baseline Workspace Scan**: Run `node .agents/skills/solidity-kit/scripts/check-solidity-kit.mjs --json` from the workspace root first to capture active manifests, target file inventory, and baseline gate status in one read-only pass. Audit pragma pinning, storage layout packing, Checks-Effects-Interactions ordering, and ERC-20 transfer guards before modifying Solidity contracts.
2. Implement composable changes following `references/architecture-rules.md`.
3. Add or update deterministic tests covering nominal paths, boundary conditions, and failure states.
4. **Post-Edit Verification**: Run `node .agents/skills/solidity-kit/scripts/check-solidity-kit.mjs --strict` to verify workspace baseline invariants and walk through `references/verification-checklist.md` before finalizing.

## Additional References

- [Architecture Rules](./references/architecture-rules.md)
- [Verification Checklist](./references/verification-checklist.md)
