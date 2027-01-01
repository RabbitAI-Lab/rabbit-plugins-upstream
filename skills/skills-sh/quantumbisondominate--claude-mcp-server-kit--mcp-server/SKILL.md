---
name: mcp-server
description: "Production MCP server implementation covering `McpServer` tool/resource registration, strict Zod input validation, tool behavior annotations, symlink-safe workspace jails, and pure stderr logging over stdio."
license: MIT
metadata:
  category: "Model Context Protocol"
  version: "2.4.0"
---

# MCP Server

Production MCP server implementation covering `McpServer` tool/resource registration, strict Zod input validation, tool behavior annotations, symlink-safe workspace jails, and pure stderr logging over stdio.

## When to Use

Apply this skill when working on tasks involving:

- Building production MCP servers in TypeScript with `@modelcontextprotocol/sdk/server/mcp.js` and `StdioServerTransport`
- Declaring strict Zod input schemas and accurate `readOnlyHint`/`destructiveHint` annotations on MCP tools
- Preventing stdout JSON-RPC corruption by routing all MCP server diagnostics exclusively to `process.stderr`
- Hardening workspace-access MCP servers with canonical `realpath` containment, symlink rejection, and byte read caps

## Workspace & Compiler Baseline Check (Step 1)

When this skill is active in an AI coding agent (`Cursor`, `Claude Code`, `Windsurf`, `OpenCode`, `Codex`, or `Cline`), immediately run the bundled `check-mcp-server.mjs --json` workspace diagnostic script from the project root as Step 1 before generating, refactoring, or reviewing code:

```console
node .agents/skills/mcp-server/scripts/check-mcp-server.mjs --json || node .claude/skills/mcp-server/scripts/check-mcp-server.mjs --json || node .cursor/skills/mcp-server/scripts/check-mcp-server.mjs --json
```

*(Automatically resolves whether the skill is installed at `.agents/skills/mcp-server/scripts/check-mcp-server.mjs`, `.claude/skills/mcp-server/scripts/check-mcp-server.mjs`, or `.cursor/skills/mcp-server/scripts/check-mcp-server.mjs`.)*

## Architecture & Implementation Rules

### 1. Stdio Protocol Purity, Zod Tool Schemas & Explicit Behavioral Annotations
- Reserve `process.stdout` strictly for JSON-RPC 2.0 protocol frames on stdio MCP servers; route every diagnostic log exclusively to `process.stderr` because a single stray `console.log` corrupts client framing.
- Register every `McpServer` tool with a strict Zod schema (bounded lengths, regex-constrained slugs, no untyped catch-alls) and honest MCP annotations (`readOnlyHint`, `destructiveHint`, `idempotentHint`, `openWorldHint`).
- Return recoverable validation or operational errors inside MCP tool responses (`isError: true`, concise structured text) rather than crashing the server process with unhandled promise rejections.

### 2. Canonical Workspace Root Jails, Credential Denylists & Graceful Shutdown
- Resolve every client-supplied relative path against a startup-pinned canonical root (`await realpath(workspaceRoot)`), rejecting `..` traversal, symlink targets outside the root, and hidden credential files (`.env*`, `*.pem`, `.git/`).
- Enforce hard byte limits (`MAX_SNIPPET_BYTES`, e.g., 64 KiB) and line limits on every file-reading or search tool so large binaries or generated bundles never exhaust host context windows.
- Trap `SIGINT` and `SIGTERM` to invoke `await server.close()` cleanly without leaving open file descriptors or background timers hanging.

### 3. Reference Pattern (`src/mcp/workspaceServer.ts`)

```typescript
import { lstat, open, realpath } from 'node:fs/promises';
import path from 'node:path';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { z } from 'zod';

const MAX_SNIPPET_BYTES = 65_536;
const DENIED_SEGMENTS = new Set(['.git', 'node_modules', '.env', '.env.local', '.env.production']);
const logDiagnostic = (msg: string): void => { process.stderr.write(`[workspace-mcp] ${msg}\n`); };

async function resolveSafeFile(canonicalRoot: string, relativePath: string): Promise<string> {
  if (!relativePath || path.isAbsolute(relativePath)) throw new Error('Relative path required');
  const candidate = path.resolve(canonicalRoot, relativePath);
  const rel = path.relative(canonicalRoot, candidate);
  if (rel.startsWith('..') || path.isAbsolute(rel)) throw new Error(`Path escapes root: ${relativePath}`);
  for (const seg of rel.split(path.sep)) {
    if (DENIED_SEGMENTS.has(seg) || seg.startsWith('.env') || seg.endsWith('.pem') || seg.endsWith('.key')) {
      throw new Error(`Access denied for protected segment '${seg}'`);
    }
  }
  const meta = await lstat(candidate);
  if (meta.isSymbolicLink() || !meta.isFile()) throw new Error('Target must be a regular non-symlink file');
  const resolvedReal = await realpath(candidate);
  if (!resolvedReal.startsWith(canonicalRoot + path.sep)) throw new Error('Canonical target escapes root');
  return resolvedReal;
}
export async function createWorkspaceMcpServer(workspaceRoot: string): Promise<McpServer> {
  const canonicalRoot = await realpath(path.resolve(workspaceRoot));
  const server = new McpServer({ name: 'workspace-inspector', version: '1.0.0' });
  server.registerTool(
    'read_workspace_snippet',
    {
      title: 'Read Workspace Snippet',
      description: 'Read a bounded UTF-8 slice of a regular file confined within the configured workspace root.',
      inputSchema: {
        relativePath: z.string().min(1).max(260),
        maxBytes: z.number().int().min(256).max(MAX_SNIPPET_BYTES).default(16_384),
      },
      annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    },
    async ({ relativePath, maxBytes }) => {
      try {
        const safePath = await resolveSafeFile(canonicalRoot, relativePath);
        const handle = await open(safePath, 'r');
        try {
          const buf = Buffer.allocUnsafe(maxBytes);
          const { bytesRead } = await handle.read(buf, 0, maxBytes, 0);
          const slice = buf.subarray(0, bytesRead);
          if (slice.includes(0)) {
            return { isError: true, content: [{ type: 'text', text: 'Refused binary file containing NUL bytes.' }] };
          }
          return { content: [{ type: 'text', text: slice.toString('utf8') }] };
        } finally {
          await handle.close();
        }
      } catch (err) {
        return { isError: true, content: [{ type: 'text', text: `read_workspace_snippet denied: ${(err as Error).message}` }] };
      }
    },
  );
  return server;
}
export async function startStdioServer(workspaceRoot: string): Promise<void> {
  const server = await createWorkspaceMcpServer(workspaceRoot);
  await server.connect(new StdioServerTransport());
  logDiagnostic('Stdio transport connected cleanly');
  const shutdown = async () => { logDiagnostic('Shutting down MCP server'); await server.close(); process.exit(0); };
  process.once('SIGINT', shutdown);
  process.once('SIGTERM', shutdown);
}
```

## MCP Server Workspace & Architecture Baseline Check (Baseline CLI)

When implementing, refactoring, or auditing MCP Server modules, use the bundled read-only workspace inspector to inspect `package.json`, `tsconfig.json`, target `*.ts, *.js, *.mjs` files, and MCP Server architectural gates (`mcpStdioTransportAndZodSchemas`, `canonicalRealpathWorkspaceJail`, `behavioralAnnotationsAndStderrLogging`, `zeroStdoutLogPollutionHygiene`) before modifying files:

```console
node .agents/skills/mcp-server/scripts/check-mcp-server.mjs --json
```

*(If loaded from `.cursor/skills/mcp-server` or `.claude/skills/mcp-server`, run the corresponding `scripts/check-mcp-server.mjs` path from the workspace root.)*

| Flag | Description |
| :--- | :--- |
| `--json` | Emit structured JSON workspace diagnostics (`mcpServerSdkAndTsconfigReady`, `targetFilesFound`, `mcpStdioTransportAndZodSchemas`, `canonicalRealpathWorkspaceJail`, `behavioralAnnotationsAndStderrLogging`, `zeroStdoutLogPollutionHygiene`, `strictPassed`, `recommendations`) |
| `--strict` | Exit with code 1 if `mcpServerSdkAndTsconfigReady`, `targetFilesFound`, `mcpStdioTransportAndZodSchemas`, `canonicalRealpathWorkspaceJail`, `behavioralAnnotationsAndStderrLogging`, or `zeroStdoutLogPollutionHygiene` fail (supported alone or combined with `--json` / `--schema`) |
| `--schema` | Print resolved MCP Server manifest inventory, matched files per gate, and anti-pattern diagnostics |
| `--cwd <dir>` | Inspect a target workspace directory instead of the current working directory |

## Implementation Workflow

1. Inspect MCP server tool registrations, Zod input bounds, canonical path jails, and stderr-only logging before editing. Run `node .agents/skills/mcp-server/scripts/check-mcp-server.mjs --json` from the workspace root to inspect active workspace baseline settings in one read-only pass.
2. Implement composable changes following `references/architecture-rules.md`.
3. Add or update deterministic tests covering nominal paths, boundary conditions, and failure states.
4. Verify workspace baseline invariants with `node .agents/skills/mcp-server/scripts/check-mcp-server.mjs --strict` and walk through `references/verification-checklist.md` before finalizing.

## Additional References

- [Architecture Rules](./references/architecture-rules.md)
- [Verification Checklist](./references/verification-checklist.md)
