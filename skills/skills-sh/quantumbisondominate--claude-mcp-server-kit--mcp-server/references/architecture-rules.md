# MCP Server — Detailed Architecture Guide (TypeScript / MCP Server (`@modelcontextprotocol/sdk/server/mcp.js` & Zod))

## 1. Stdio Protocol Purity, Zod Tool Schemas & Explicit Behavioral Annotations

- Reserve `process.stdout` strictly for JSON-RPC 2.0 protocol frames on stdio MCP servers; route every diagnostic log exclusively to `process.stderr` because a single stray `console.log` corrupts client framing.
- Register every `McpServer` tool with a strict Zod schema (bounded lengths, regex-constrained slugs, no untyped catch-alls) and honest MCP annotations (`readOnlyHint`, `destructiveHint`, `idempotentHint`, `openWorldHint`).
- Return recoverable validation or operational errors inside MCP tool responses (`isError: true`, concise structured text) rather than crashing the server process with unhandled promise rejections.
- Pin deterministic server metadata (`name`, `version`) and versioned `server.json` / `package.json` manifests with minimal runtime dependencies so hosts inspect and audit servers easily.
- Expose read-only workspace metadata through bounded MCP `resources` where static lookup is clearer than stateful tool execution.

## 2. Canonical Workspace Root Jails, Credential Denylists & Graceful Shutdown

- Resolve every client-supplied relative path against a startup-pinned canonical root (`await realpath(workspaceRoot)`), rejecting `..` traversal, symlink targets outside the root, and hidden credential files (`.env*`, `*.pem`, `.git/`).
- Enforce hard byte limits (`MAX_SNIPPET_BYTES`, e.g., 64 KiB) and line limits on every file-reading or search tool so large binaries or generated bundles never exhaust host context windows.
- Trap `SIGINT` and `SIGTERM` to invoke `await server.close()` cleanly without leaving open file descriptors or background timers hanging.
- Reject non-UTF-8 binary files by inspecting leading NUL bytes before decoding text snippets, returning a clean structured diagnostic instead of garbled bytes.
- Test every MCP tool end-to-end via an in-memory or stdio test client covering nominal queries, symlink-escape rejection, and oversized-file truncation.
