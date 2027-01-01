# Web3 — Detailed Architecture Guide (TypeScript / viem, EIP-1193 Multi-Provider RPC Failover, SIWE Auth & Reorg-Safe Indexing)

## 1. Multi-RPC Resilience, BigInt Precision & Confirmation Finality

- Configure `viem` `createPublicClient` with a `fallback([http(primary), http(secondary)])` transport, explicit per-request `timeout`, and bounded `retryCount` so single-provider RPC outages never halt indexing or UX reads.
- Represent every wei value, ERC-20 asset balance, gas price, and block number strictly as native `bigint` (`parseUnits` / `formatUnits` only at UI presentation edges); never coerce on-chain amounts through JS `Number`.
- Buffer event indexing behind an explicit `CONFIRMATION_DEPTH` (or `finalized` block tag on PoS chains) and verify `block.parentHash === lastProcessedHash` on every chunk to detect and roll back shallow chain reorganizations.
- Chunk `getLogs` queries into bounded block ranges (`MAX_BLOCK_SPAN`, e.g., `2000` blocks) and persist `(blockNumber, blockHash, logIndex)` cursors atomically so worker restarts resume with zero missed or duplicate logs.
- Pin typed ABIs (`as const`) so `viem` validates event names, indexed topics, and return tuples at TypeScript compile time rather than failing silently on runtime decode mismatches.
- Verify the connected RPC `eth_chainId` matches the configured target chain at client bootstrap to prevent mainnet/testnet cross-environment transaction misrouting.
- Batch multi-contract state reads through `multicall` (`allowFailure: true`) to slash RPC round-trips while handling individual reverting contract slots gracefully.

## 2. Wallet Safety, Transaction Simulation & SIWE Authentication

- Run `publicClient.simulateContract(...)` before submitting any user wallet transaction (`writeContract`) so revert reasons, insufficient allowances, and slippage failures surface cleanly before gas is spent.
- Set explicit EIP-1559 fee bounds (`maxFeePerGas`, `maxPriorityFeePerGas`) and avoid unbounded `type(uint256).max` ERC-20 approvals where exact-amount or Permit2 expiring allowances suffice.
- Authenticate Web3 sessions using EIP-4361 (Sign-In with Ethereum) verified server-side against a single-use cryptographic nonce, exact origin domain, `chainId`, and expiration timestamp — supporting both EOA and ERC-1271 smart wallets.
- Subscribe to EIP-1193 `accountsChanged` and `chainChanged` events in browser dApps to invalidate cached allowances, nonces, and signed session state immediately on wallet switches.
- Track submitted transactions by `(fromAddress, nonce)` rather than solely by `txHash` so user-initiated speed-up or cancellation replacement transactions resolve cleanly in the UI.
- Sanitize external token metadata URIs (IPFS/Arweave/HTTPS) through dedicated gateways with strict MIME and size caps; never render raw SVG token URIs inline on the dApp origin.
- Isolate server-side relayer signers behind KMS/HSM enclaves with per-hour gas-spend caps and contract-address allowlists.
