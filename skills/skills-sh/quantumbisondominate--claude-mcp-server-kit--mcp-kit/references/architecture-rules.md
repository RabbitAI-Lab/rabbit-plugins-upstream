# MCP Kit — Detailed Architecture Guide (TypeScript / MCP SDK Server, Zod Tool Contracts, Stdio Hygiene & Root Containment)

## 1. Stdio Protocol Purity & Strict Zod Tool Contracts

- Keep `process.stdout` 100% exclusive to MCP JSON-RPC frames when running `StdioServerTransport`; route every startup message, warning, and debug log strictly to `process.stderr`.
- Define every tool's `inputSchema` with strict Zod shapes (`z.object({...})`), bounded string lengths, and integer caps so malformed client invocations reject before touching host resources.
- Return recoverable operational failures as structured `{ isError: true, content: [{ type: 'text', text: ... }] }` tool results rather than crashing the MCP server process.
- Declare explicit `annotations` (`readOnlyHint`, `destructiveHint`, `idempotentHint`, `openWorldHint`) on every registered tool so host clients apply accurate approval UX.
- Bound response sizes (e.g., max 64 KiB text output) to keep tool results safe for LLM context windows across every MCP host.

## 2. Canonical Workspace Containment & Least-Privilege Execution

- Resolve both the allowed workspace root and requested relative path with `fs.realpath()` before reading any file, rejecting `..` traversal segments and out-of-root symlinks fail-closed.
- Reject binary payloads, oversized files, and dotfile secret paths (`.env`, private key directories) inside read-only audit tools by default.
- Never pass tool arguments into `child_process.exec` shells; use `execFile` with fixed allowlisted binaries, explicit `cwd`, and hard execution timeouts.
- Verify live JSON-RPC lifecycle handshakes (`initialize`, `tools/list`, `tools/call`, `resources/list`) in automated integration tests against the actual stdio subprocess.
- Zero out ambient sensitive environment variables when spawning child processes from MCP tools.
