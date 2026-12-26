# TypeScript Reference

Type definitions in `@inferencesh/sdk` and patterns that use them.

## Setup

`npm install @inferencesh/sdk` includes the types. No `@types` package is needed.

## Exported types

| Area | Types |
|---|---|
| Client | `InferenceClient` |
| Task | `TaskDTO`, `TaskStatus`, `TaskStatusCompleted`, `TaskStatusFailed`, `TaskStatusRunning`, `TaskOutput` |
| Run options | `RunOptions` (`wait`, `stream`), `StreamOptions` (`stream`, `signal`) |
| Agent | `Agent`, `AgentConfig`, `AgentMessage`, `AgentToolCall`, `AgentResponse` |
| Chat | `ChatDTO`, `ChatMessageDTO` |
| Tool | `AgentTool`, `ToolCall`, `ToolResult`, `ParamType`, `StringParam`, `NumberParam`, `ObjectParam` |
| File | `FileDTO`, `UploadOptions` |
| Stream | `StreamUpdate` |
| Error | `InferenceError`, `RequirementsNotMetException`, `RequirementError` |

## Tasks

`task.status` is `'completed'`, `'failed'` or `'running'`. Read `output`, `error` or `progress` to match.
```typescript
function handleTask(task: TaskDTO) {
  if (task.status === 'completed') console.log(task.output);
  else if (task.status === 'failed') console.log(task.error);
  else if (task.status === 'running') console.log(task.progress);
}

// Type guards narrow the type
function isCompleted(task: TaskDTO): task is TaskDTO & { status: 'completed' } { return task.status === 'completed'; }
function isFailed(task: TaskDTO): task is TaskDTO & { status: 'failed' } { return task.status === 'failed'; }
```

`client.run()` returns `TaskDTO`:
```typescript
const client: InferenceClient = inference({ apiKey: 'inf_...' });
const options: RunOptions = { wait: true, stream: false };
const streamOptions: StreamOptions = { stream: true, signal: new AbortController().signal };
```

## Typed app input and output

```typescript
interface MyAppInput { prompt: string; style?: 'realistic' | 'artistic' | 'cartoon'; steps?: number; }
interface MyAppOutput { image: string; metadata: { seed: number; duration_ms: number }; }

async function generateImage(input: MyAppInput): Promise<MyAppOutput> {
  const result = await client.run({ app: 'infsh/flux-schnell', input });
  return result.output as MyAppOutput;
}
```

To check the output at runtime, parse it with Zod:
```typescript
import { z } from 'zod';
const ImageOutputSchema = z.object({ image: z.string().url(), metadata: z.object({ seed: z.number(), duration_ms: z.number() }) });
type ImageOutput = z.infer<typeof ImageOutputSchema>;
const output: ImageOutput = ImageOutputSchema.parse(result.output);
```

## Agents and tools

```typescript
const config: AgentConfig = {
  core_app: { ref: 'infsh/claude-sonnet-4@latest' },
  system_prompt: 'You are a helpful assistant.',
  tools: [],
  temperature: 0.7,
  max_tokens: 4096
};

// msg.type is 'text' or 'tool_use'
function handleMessage(msg: AgentMessage) {
  if (msg.type === 'text') console.log(msg.content);
  else if (msg.type === 'tool_use') console.log('Tool:', msg.tool_name);
}

const tools: AgentTool[] = [
  tool('search').describe('Search for information').param('query', string('Search query')).build(),
  appTool('generate', 'infsh/flux-schnell@latest')
    .param('prompt', string('Description'))
    .param('style', enumOf(['realistic', 'artistic'], 'Style'))
    .build()
];

async function handleToolCall(call: ToolCall): Promise<void> {
  const { id, name, args } = call;
  console.log(name, args);
}

const agent = client.agent({ core_app: { ref: 'infsh/claude-sonnet-4@latest' }, system_prompt: 'You are helpful.', tools });
const response = await agent.sendMessage('Hello', { onToolCall: handleToolCall });
console.log(response.text);
```

Parameter types:
```typescript
const nameParam: ParamType = string('User name');
const scoreParam: ParamType = number('Score value');
const addressParam: ObjectParam = obj({ street: string('Street'), city: string('City'), zip: optional(string('ZIP')) }, 'Address');
```

## Files and streams

```typescript
const opts: UploadOptions = { filename: 'image.png', contentType: 'image/png', public: true };
const file: FileDTO = await client.uploadFile('/path/to/file', opts);
console.log(file.uri, file.url, file.size);

async function* typedStream(config: any): AsyncGenerator<StreamUpdate> {
  const stream = await client.run(config, { stream: true });
  yield* stream;
}
for await (const update of typedStream({ app: 'my-app', input: {} })) console.log(update.status);
```

## Errors

```typescript
try { await client.run({ app: 'my-app', input: {} }); }
catch (e) {
  if (e instanceof RequirementsNotMetException) {
    const errors: RequirementError[] = e.errors;
    for (const err of errors) console.log(`${err.type}: ${err.key}`);
  } else if (e instanceof InferenceError) {
    console.log('API error:', e.message);
  }
}
```

## React hook signature

```typescript
interface ChatState { messages: AgentMessage[]; loading: boolean; error: string | null; }
interface ChatActions { sendMessage: (text: string) => Promise<void>; reset: () => void; }
declare function useChat(agentRef: string): ChatState & ChatActions;
```

## Configuration

Strictest checks in `tsconfig.json`:
```json
{ "compilerOptions": { "strict": true, "noUncheckedIndexedAccess": true, "exactOptionalPropertyTypes": true } }
```

Add fields with module augmentation:
```typescript
import '@inferencesh/sdk';
declare module '@inferencesh/sdk' {
  interface TaskDTO { customField?: string; }
}
```

Type hints in plain JavaScript with JSDoc:
```javascript
/** @type {import('@inferencesh/sdk').InferenceClient} */
const client = inference({ apiKey: 'inf_...' });

/** @param {import('@inferencesh/sdk').TaskDTO} task */
function handleTask(task) { console.log(task.status); }
```
