---
name: web3
description: "Production EVM Web3 client and indexing architecture using viem fallback RPC transports, strict bigint wei arithmetic, confirmation-depth finality buffers, parent-hash reorg rollback, and EIP-4361 SIWE authentication. Includes bundled read-only workspace baseline inspector (`node .agents/skills/web3/scripts/check-web3.mjs --json`)."
license: MIT
metadata:
  category: "Web3 And Blockchain"
  version: "2.4.4"
---

# Web3

Production EVM Web3 client and indexing architecture using viem fallback RPC transports, strict bigint wei arithmetic, confirmation-depth finality buffers, parent-hash reorg rollback, and EIP-4361 SIWE authentication.

## Mandatory Step 1 — Run Workspace Baseline Inspector First

**CRITICAL PREREQUISITE:** Before generating, reviewing, or modifying any code with this skill, you MUST execute the bundled read-only diagnostic script (`scripts/check-web3.mjs --json`) via your Shell/Bash tool to load the live workspace AST, compiler, and dependency baseline JSON:

```console
node .agents/skills/web3/scripts/check-web3.mjs --json
```

1. **Mandatory Baseline Scan (Do Not Skip)**: Run `node .agents/skills/web3/scripts/check-web3.mjs --json` from the workspace root first (or if installed globally/per-agent under `~/.agents/skills/web3`, `~/.claude/skills/web3`, `.cursor/skills/web3/scripts/check-web3.mjs`, or `.claude/skills/web3/scripts/check-web3.mjs`, execute `node "<skill-folder-path>/scripts/check-web3.mjs" --json` relative to this `SKILL.md` file) and parse `detectedPackages`, `configsFound`, `gates`, and `recommendations` before proposing changes.
2. **Apply Architecture Rules**: Implement composable changes aligned with the JSON baseline report and the reference patterns below.
3. **Post-Edit Verification**: Run `node .agents/skills/web3/scripts/check-web3.mjs --strict` to verify all baseline gates pass before finalizing.

## When to Use

Apply this skill when working on tasks involving:

- Configuring resilient `viem` public clients with `fallback()` multi-provider RPC failover and strict timeouts
- Building reorg-safe EVM log indexers that track `blockHash`/`parentHash` linkage and confirmation depth
- Eliminating JavaScript `Number` precision loss by handling ERC-20/wei balances strictly with native `bigint`
- Implementing Sign-In with Ethereum (SIWE / EIP-4361) with server-issued nonces, domain binding, and ERC-1271 support
- Simulating contract writes (`simulateContract`) and EIP-1559 fee caps prior to prompting wallet signatures
- Enforcing strict `chainId` verification and EIP-1193 wallet account/network change listeners in dApps

## Architecture & Implementation Rules

### 1. Multi-RPC Resilience, BigInt Precision & Confirmation Finality
- Configure `viem` `createPublicClient` with a `fallback([http(primary), http(secondary)])` transport, explicit per-request `timeout`, and bounded `retryCount` so single-provider RPC outages never halt indexing or UX reads.
- Represent every wei value, ERC-20 asset balance, gas price, and block number strictly as native `bigint` (`parseUnits` / `formatUnits` only at UI presentation edges); never coerce on-chain amounts through JS `Number`.
- Buffer event indexing behind an explicit `CONFIRMATION_DEPTH` (or `finalized` block tag on PoS chains) and verify `block.parentHash === lastProcessedHash` on every chunk to detect and roll back shallow chain reorganizations.
- Chunk `getLogs` queries into bounded block ranges (`MAX_BLOCK_SPAN`, e.g., `2000` blocks) and persist `(blockNumber, blockHash, logIndex)` cursors atomically so worker restarts resume with zero missed or duplicate logs.

### 2. Wallet Safety, Transaction Simulation & SIWE Authentication
- Run `publicClient.simulateContract(...)` before submitting any user wallet transaction (`writeContract`) so revert reasons, insufficient allowances, and slippage failures surface cleanly before gas is spent.
- Set explicit EIP-1559 fee bounds (`maxFeePerGas`, `maxPriorityFeePerGas`) and avoid unbounded `type(uint256).max` ERC-20 approvals where exact-amount or Permit2 expiring allowances suffice.
- Authenticate Web3 sessions using EIP-4361 (Sign-In with Ethereum) verified server-side against a single-use cryptographic nonce, exact origin domain, `chainId`, and expiration timestamp — supporting both EOA and ERC-1271 smart wallets.
- Subscribe to EIP-1193 `accountsChanged` and `chainChanged` events in browser dApps to invalidate cached allowances, nonces, and signed session state immediately on wallet switches.

### 3. Reference Pattern (`src/web3/reorgSafeEventIndexer.ts`)

```typescript
import { createPublicClient, fallback, http, parseAbiItem, type Address, type Hash } from 'viem';
import { mainnet } from 'viem/chains';

export const CONFIRMATION_DEPTH = 12n;
const MAX_BLOCK_SPAN = 1_000n;
const TRANSFER_EVENT = parseAbiItem('event Transfer(address indexed from, address indexed to, uint256 value)');

export interface IndexedTransfer {
  readonly blockNumber: bigint;
  readonly blockHash: Hash;
  readonly txHash: Hash;
  readonly logIndex: number;
  readonly from: Address;
  readonly to: Address;
  readonly valueWei: bigint;
}

export interface IndexerCursor {
  readonly lastBlockNumber: bigint;
  readonly lastBlockHash: Hash;
}

export function createResilientClient(rpcUrls: readonly string[]) {
  if (rpcUrls.length === 0) throw new Error('At least one HTTPS RPC URL is required');
  return createPublicClient({
    chain: mainnet,
    transport: fallback(
      rpcUrls.map((url) => http(url, { timeout: 8_000, retryCount: 2, retryDelay: 400 })),
      { rank: false },
    ),
  });
}

export async function indexConfirmedTransfers(
  rpcUrls: readonly string[],
  tokenAddress: Address,
  cursor: IndexerCursor,
): Promise<{ readonly nextCursor: IndexerCursor; readonly events: readonly IndexedTransfer[]; readonly reorgDetected: boolean }> {
  const client = createResilientClient(rpcUrls);
  const latestBlock = await client.getBlockNumber();
  const safeHead = latestBlock > CONFIRMATION_DEPTH ? latestBlock - CONFIRMATION_DEPTH : 0n;
  if (safeHead <= cursor.lastBlockNumber) {
    return { nextCursor: cursor, events: [], reorgDetected: false };
  }
  const fromBlock = cursor.lastBlockNumber + 1n;
  const toBlock = fromBlock + MAX_BLOCK_SPAN - 1n < safeHead ? fromBlock + MAX_BLOCK_SPAN - 1n : safeHead;
  const firstBlock = await client.getBlock({ blockNumber: fromBlock });
  if (firstBlock.parentHash !== cursor.lastBlockHash) {
    return { nextCursor: cursor, events: [], reorgDetected: true };
  }
  const targetBlock = fromBlock === toBlock ? firstBlock : await client.getBlock({ blockNumber: toBlock });
  const logs = await client.getLogs({ address: tokenAddress, event: TRANSFER_EVENT, fromBlock, toBlock });
  const events: IndexedTransfer[] = logs.map((log) => ({
    blockNumber: log.blockNumber,
    blockHash: log.blockHash,
    txHash: log.transactionHash,
    logIndex: log.logIndex,
    from: log.args.from!,
    to: log.args.to!,
    valueWei: log.args.value!,
  }));
  return {
    nextCursor: { lastBlockNumber: toBlock, lastBlockHash: targetBlock.hash },
    events,
    reorgDetected: false,
  };
}
```

## Web3 Workspace & Architecture Baseline Check (Baseline CLI)

When implementing, refactoring, or auditing Web3 modules, run the bundled zero-dependency, read-only workspace inspector (`node:fs`/`node:path` only, no `npm install` required) first to inspect `package.json`, `tsconfig.json`, target `*.ts, *.tsx` files, and Web3 architectural gates (`viemFallbackMultiRpcTransport`, `confirmationDepthAndMaxBlockSpanBigInt`, `parentHashReorgContinuityCheck`, `noNumberCastOnWeiValuesInWeb3Hygiene`) in one pass instead of manual file-by-file probing:

```console
node .agents/skills/web3/scripts/check-web3.mjs --json
```

*(If this skill was loaded from `.cursor/skills/web3`, `.claude/skills/web3`, `.windsurf/skills/web3`, or `skills/web3`, replace `.agents/skills/web3` with that skill directory path when running from the workspace root.)*

| Flag | Description |
| :--- | :--- |
| `--json` | Emit structured JSON workspace diagnostics with exit code `0` (`viemWeb3PackageReady`, `targetFilesFound`, `viemFallbackMultiRpcTransport`, `confirmationDepthAndMaxBlockSpanBigInt`, `parentHashReorgContinuityCheck`, `noNumberCastOnWeiValuesInWeb3Hygiene`, `strictPassed`, `recommendations`) |
| `--strict` | Exit with code 1 if `viemWeb3PackageReady`, `targetFilesFound`, `viemFallbackMultiRpcTransport`, `confirmationDepthAndMaxBlockSpanBigInt`, `parentHashReorgContinuityCheck`, or `noNumberCastOnWeiValuesInWeb3Hygiene` fail (supported alone or combined with `--json` / `--schema`) |
| `--schema` | Print resolved Web3 manifest inventory, matched files per gate, and anti-pattern diagnostics |
| `--cwd <dir>` | Inspect a target workspace directory instead of the current working directory |

## Implementation Workflow

1. **Baseline Workspace Scan**: Run `node .agents/skills/web3/scripts/check-web3.mjs --json` from the workspace root first to capture active manifests, target file inventory, and baseline gate status in one read-only pass. Inspect RPC transport failover configuration, block-cursor persistence, `bigint` unit boundaries, and wallet signature flows.
2. Implement composable changes following `references/architecture-rules.md`.
3. Add or update deterministic tests covering nominal paths, boundary conditions, and failure states.
4. **Post-Edit Verification**: Run `node .agents/skills/web3/scripts/check-web3.mjs --strict` to verify workspace baseline invariants and walk through `references/verification-checklist.md` before finalizing.

## Additional References

- [Architecture Rules](./references/architecture-rules.md)
- [Verification Checklist](./references/verification-checklist.md)
