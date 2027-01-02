# Web3 — Pre-Release Verification Checklist

## 1. Configuration & Baseline Gates

- [ ] `viem` client configures `fallback()` across multiple independent RPC URLs with explicit per-request `timeout` and `retryCount`.
- [ ] All token balances, gas values, and block cursors use native `bigint` with zero JS `Number` casts on wei values.
- [ ] Indexer enforces `CONFIRMATION_DEPTH` finality lag and bounded `MAX_BLOCK_SPAN` `getLogs` query windows.
- [ ] Block continuity checks verify `firstBlock.parentHash === cursor.lastBlockHash` before advancing persisted cursors.
- [ ] SIWE authentication enforces server-generated single-use nonces, domain/chainId binding, and ERC-1271 verification.

## 2. Runtime & Reliability Verification

- [ ] Simulating primary RPC timeout fails over seamlessly to the secondary endpoint without losing indexed logs.
- [ ] Injecting a mismatched `parentHash` sets `reorgDetected: true` and halts cursor advancement for deterministic rollback.
- [ ] Large ERC-20 transfers (`> 2^53 - 1` wei) round-trip through the indexer and storage layer with exact precision.
