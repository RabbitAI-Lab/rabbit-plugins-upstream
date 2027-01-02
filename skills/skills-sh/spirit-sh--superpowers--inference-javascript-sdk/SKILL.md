---
name: inference-javascript-sdk
description: "JavaScript/TypeScript SDK for inference.sh: run AI apps, build agents, call any model. npm package: @inferencesh/sdk. TypeScript types, streaming, file uploads, template and ad-hoc agents, tool builder API, skills, human approval. Use for: JavaScript integration, TypeScript, Node.js, React, Next.js, frontend apps. Triggers: javascript sdk, typescript sdk, npm install, node.js api, js client, react ai, next.js ai, frontend sdk, @inferencesh/sdk, typescript agent, browser sdk, js integration"
allowed-tools: Bash(npm *), Bash(npx *), Bash(node *), Bash(pnpm *), Bash(yarn *)
---

> Install the belt CLI skill: `npx skills add belt-sh/cli`

# JavaScript SDK

Call [inference.sh](https://inference.sh) apps and agents from JavaScript or TypeScript with `@inferencesh/sdk`.

## Requirements

- Node.js 18.0.0+, or a browser with `fetch`.
- Install: `npm install @inferencesh/sdk` (or `yarn add` / `pnpm add`).
- API key: Settings -> API Keys -> Create API Key.

## Rules

1. Read the API key from `process.env.INFERENCE_API_KEY`. DO NOT hard-code it.
2. In browser code, DO NOT use an API key. Use `proxyUrl` and a server proxy.
3. If a tool has `requireApproval()`, ask the user before you run it.

## Procedure

### 1. Create a client
```typescript
import { inference } from '@inferencesh/sdk';

const client = inference({ apiKey: process.env.INFERENCE_API_KEY }); // server
const browserClient = inference({ proxyUrl: '/api/inference/proxy' }); // frontend
```
A literal key (`inference({ apiKey: 'inf_your_key' })`) also works. CommonJS: `const { inference, tool, string } = require('@inferencesh/sdk');`

### 2. Run an app
```typescript
const result = await client.run({ app: 'pruna/p-image', input: { prompt: 'A red kite over dunes' } });
console.log(result.status, result.output); // "completed"

// No wait: get the task ID, read it later with client.getTask(task.id)
const task = await client.run({ app: 'google/veo-3-1-fast', input: { prompt: 'Drone over a canyon' } }, { wait: false });

// Stream progress
const stream = await client.run({ app: 'google/veo-3-1-fast', input: { prompt: 'Rain on a window' } }, { stream: true });
for await (const update of stream) {
  console.log(update.status);
  if (update.logs?.length) console.log(update.logs.at(-1));
}
```

### 3. Send files
- A local path in `input` uploads automatically: `input: { image: '/path/to/image.png' }`.
- Manual upload, then pass `file.uri`:
  ```typescript
  const file = await client.uploadFile('/path/to/image.png', { filename: 'custom_name.png', contentType: 'image/png', public: true });
  await client.run({ app: 'image-processor', input: { image: file.uri } });
  ```
- Browser: `await client.uploadFile(input.files[0])` with `input` an `<input type="file">`.

### 4. Keep a worker warm (session)
```typescript
const first = await client.run({ app: 'my-app', input: { action: 'init' }, session: 'new', session_timeout: 300 });
await client.run({ app: 'my-app', input: { action: 'process' }, session: first.session_id });
```

### 5. Use an agent
Template agent from the workspace:
```typescript
const agent = client.agent('my-team/support-agent@latest');
const reply = await agent.sendMessage('Hello!');
console.log(reply.text);
agent.reset();                  // clear the conversation
const chat = await agent.getChat(); // history
```
Ad-hoc agent:
```typescript
import { tool, string, number, appTool } from '@inferencesh/sdk';

const calculator = tool('calculate').describe('Perform a calculation').param('expression', string('Math expression')).build();
const imageGen = appTool('generate_image', 'pruna/p-image@latest').describe('Generate an image').param('prompt', string('Image description')).build();

const agent = client.agent({
  core_app: { ref: 'anthropic/claude-sonnet-5-5@latest' },
  system_prompt: 'You are a helpful assistant.',
  tools: [calculator, imageGen],
  temperature: 0.7,
  max_tokens: 4096,
  skills: [
    { name: 'code-review', description: 'Code review guidelines', content: '# Code Review\n\n1. Check security' },
    { name: 'api-docs', description: 'API documentation', url: 'https://example.com/skills/api-docs.md' }
  ]
});
```

### 6. Stream agent output and handle tool calls
```typescript
await agent.sendMessage('Remove the temp files', {
  files: [readFileSync('image.png')], // optional: Buffer, 'data:image/png;base64,...', or browser File
  onMessage: (msg) => { if (msg.content) process.stdout.write(msg.content); },
  onToolCall: async (call) => {
    if (call.requiresApproval && !(await promptUser(`Allow ${call.name}?`))) {
      agent.submitToolResult(call.id, { error: 'Denied by user' });
      return;
    }
    agent.submitToolResult(call.id, await executeTool(call.name, call.args));
  }
});
```

### 7. Add a server proxy for browser apps
```typescript
// Next.js App Router: app/api/inference/proxy/route.ts
import { createRouteHandler } from '@inferencesh/sdk/proxy/nextjs';
const route = createRouteHandler({ apiKey: process.env.INFERENCE_API_KEY });
export const POST = route.POST;

// Express
import { createProxyMiddleware } from '@inferencesh/sdk/proxy/express';
app.use('/api/inference/proxy', createProxyMiddleware({ apiKey: process.env.INFERENCE_API_KEY }));
```
Supported: Next.js (App Router and Pages Router), Express, Hono, Remix, SvelteKit.

## Reference

### `client.run` fields

| Field | Type | Value |
|---|---|---|
| `app` | string | App ID (`namespace/name@version`) |
| `input` | object | Input that matches the app schema |
| `setup` | object | Hidden setup configuration |
| `infra` | string | `'cloud'` or `'private'` |
| `session` | string | Session ID, or `'new'` |
| `session_timeout` | number | Idle timeout, 1-3600 s |

Options (second argument): `{ wait: false }`, `{ stream: true }`.

### Core apps for agents

| Model | `core_app.ref` |
|---|---|
| Claude Sonnet 5.5 | `anthropic/claude-sonnet-5-5@latest` |
| Claude Haiku 5.5 | `anthropic/claude-haiku-5-5@latest` |
| GPT-6.1 Sol | `openai/gpt-6-1-sol@latest` |
| GPT-6 Luna | `openai/gpt-6-luna@latest` |

### Tool builder

Parameter types: `string`, `number`, `integer`, `boolean`, `enumOf([...], desc)`, `array(item, desc)`, `obj({...}, desc)`, `optional(type)`.

| Builder | Runs | Example |
|---|---|---|
| `tool(name)` | Your code | `tool('greet').display('Greet User').describe('Greets a user').param('name', string('Name')).requireApproval().build()` |
| `appTool(name, appRef)` | An inference.sh app | `appTool('generate_image', 'pruna/flux-dev@latest').param('prompt', string('Image description')).input({ num_inference_steps: 20 }).build()` |
| `agentTool(name, agentRef)` | A sub-agent | `agentTool('research', 'my-org/researcher@v1').param('topic', string('Topic')).build()` |
| `webhookTool(name, url)` | An external URL | `webhookTool('slack', 'https://hooks.slack.com/...').secret('SLACK_SECRET').param('channel', string('Channel')).param('message', string('Message')).build()` |

Built-in capabilities, passed as `internal_tools`:
```typescript
import { internalTools } from '@inferencesh/sdk';
const config = internalTools().plan().memory().webSearch(true).codeExecution(true)
  .imageGeneration({ enabled: true, appRef: 'pruna/flux-dev@latest' }).build();
const agent = client.agent({ core_app: { ref: 'anthropic/claude-sonnet-5-5@latest' }, internal_tools: config });
```

### Types
```typescript
import type { TaskDTO, ChatDTO, ChatMessageDTO, AgentTool, TaskStatusCompleted, TaskStatusFailed } from '@inferencesh/sdk';
if (result.status === TaskStatusCompleted) { /* done */ } else if (result.status === TaskStatusFailed) { console.log(result.error); }
```

### Reference files

| File | Content |
|---|---|
| [references/agent-patterns.md](references/agent-patterns.md) | Multi-agent, RAG, batch patterns |
| [references/tool-builder.md](references/tool-builder.md) | Full tool builder API |
| [references/server-proxy.md](references/server-proxy.md) | Next.js, Express, Hono, Remix, SvelteKit |
| [references/streaming.md](references/streaming.md) | Progress updates, SSE |
| [references/files.md](references/files.md) | Upload, download, file management |
| [references/sessions.md](references/sessions.md) | Stateful execution, warm workers |
| [references/typescript.md](references/typescript.md) | Types, type-safe patterns |
| [references/react-integration.md](references/react-integration.md) | Hooks, components |

Docs: https://inference.sh/docs/api/sdk-javascript, https://inference.sh/docs/api/agent-sdk, https://inference.sh/docs/api/infsh-cli (tool builder), https://inference.sh/docs/api/sdk/server-proxy, https://inference.sh/docs/api/authentication, https://inference.sh/docs/api/sdk/streaming, https://inference.sh/docs/api/sdk/files

## Errors

| Symptom | Cause | Action |
|---|---|---|
| `RequirementsNotMetException` | App requirements missing | Read `e.errors`; each item has `type` and `key` |
| `InferenceError` | API error | Read `e.message` |

```typescript
import { RequirementsNotMetException, InferenceError } from '@inferencesh/sdk';
try { await client.run({ app: 'my-app', input: {} }); }
catch (e) {
  if (e instanceof RequirementsNotMetException) for (const err of e.errors) console.log(`${err.type}: ${err.key}`);
  else if (e instanceof InferenceError) console.log('API error:', e.message);
}
```

## Related skills

```bash
npx skills add spirit-sh/superpowers@inference-python-sdk
npx skills add spirit-sh/superpowers@inference-cli
npx skills add spirit-sh/superpowers@llm-model-guide
npx skills add spirit-sh/superpowers@ai-image-generator
```
