# Agent Patterns

Patterns for `@inferencesh/sdk`. Examples use `const client = inference({ apiKey: 'inf_...' });` unless they say otherwise.

## Multi-agent orchestration

```typescript
import { inference, agentTool, string } from '@inferencesh/sdk';

const researcher = agentTool('research', 'my-org/researcher@latest')
  .describe('Research a topic')
  .param('topic', string('Topic'))
  .build();
const writer = agentTool('write', 'my-org/writer@latest')
  .describe('Write content from research')
  .param('outline', string('Content outline'))
  .param('research', string('Research findings'))
  .build();

const orchestrator = client.agent({
  core_app: { ref: 'infsh/claude-sonnet-4@latest' },
  system_prompt: `You coordinate two tools:
1. research: collect information.
2. write: produce the content.`,
  tools: [researcher, writer]
});
await orchestrator.sendMessage('Write a blog post about AI agents');
```

## RAG

```typescript
const search = appTool('search', 'tavily/search-assistant@latest')
  .describe('Search the web for current information')
  .param('query', string('Search query'))
  .build();

const ragAgent = client.agent({
  core_app: { ref: 'infsh/claude-sonnet-4@latest' },
  system_prompt: 'For recent events or uncertain facts, call the search tool. Cite sources.',
  tools: [search]
});
await ragAgent.sendMessage('What changed in quantum computing this year?');
```

## Code execution

```typescript
const coder = client.agent({
  core_app: { ref: 'infsh/claude-sonnet-4@latest' },
  system_prompt: 'Write code, run it to verify it, and show the output.',
  internal_tools: internalTools().codeExecution(true).build()
});
await coder.sendMessage('Calculate the first 20 Fibonacci numbers');
```

## Human in the loop

Rules:
1. Mark destructive tools with `.requireApproval()`.
2. If `call.requiresApproval` is true, show the tool name and arguments to the user.
3. If the user refuses, submit `{ error: 'Operation denied by user' }`. DO NOT run the operation.

```typescript
const deleteFile = tool('delete_file')
  .describe('Delete a file')
  .param('path', string('File path'))
  .requireApproval()
  .build();

const agent = client.agent({ core_app: { ref: 'infsh/claude-sonnet-4@latest' }, tools: [deleteFile] });

await agent.sendMessage('Remove temporary files in /tmp/myapp', {
  onToolCall: async (call) => {
    if (!call.requiresApproval) return;
    console.log(`Agent wants to: ${call.name}`, JSON.stringify(call.args));
    if (await promptUser('Allow? (y/n): ')) {   // readline prompt, returns answer === 'y'
      agent.submitToolResult(call.id, await executeOperation(call.name, call.args));
    } else {
      agent.submitToolResult(call.id, { error: 'Operation denied by user' });
    }
  }
});
```

## Conversation memory

Save the chat to a file. To restore, replay the user messages into a new agent.
```typescript
import { readFileSync, writeFileSync, existsSync } from 'fs';

function saveChat(agent: any, filepath: string) {
  writeFileSync(filepath, JSON.stringify(agent.getChat(), null, 2));
}

async function loadAndContinue(filepath: string) {
  const agent = client.agent('my-org/assistant@latest');
  if (existsSync(filepath)) {
    const chat = JSON.parse(readFileSync(filepath, 'utf-8'));
    for (const msg of chat.messages) if (msg.role === 'user') await agent.sendMessage(msg.content);
  }
  return agent;
}

const agent = await loadAndContinue('conversation.json');
await agent.sendMessage('Continue where we stopped');
saveChat(agent, 'conversation.json');
```

## Streaming progress

```typescript
const agent = client.agent('my-org/assistant@latest');
await agent.sendMessage('Write a report on market trends', {
  onMessage: (msg) => { if (msg.content) process.stdout.write(msg.content); },
  onToolCall: async (call) => {
    console.log(`\nTool: ${call.name}`);
    agent.submitToolResult(call.id, await executeTool(call.name, call.args));
    console.log('Tool done');
  }
});
```

## React

Use a `proxyUrl` client. Create the agent once with `useState(() => ...)`.
```typescript
const client = inference({ proxyUrl: '/api/inference/proxy' });

function ChatComponent() {
  const [messages, setMessages] = useState<string[]>([]);
  const [input, setInput] = useState('');
  const [agent] = useState(() => client.agent('my-org/assistant@latest'));

  const sendMessage = useCallback(async () => {
    if (!input.trim()) return;
    setMessages(prev => [...prev, `You: ${input}`]);
    setInput('');
    let response = '';
    await agent.sendMessage(input, {
      onMessage: (msg) => {
        if (!msg.content) return;
        response += msg.content;
        setMessages(prev => [...prev.slice(0, -1), `Assistant: ${response}`]);
      }
    });
  }, [input, agent]);

  return <div>{messages.map((m, i) => <div key={i}>{m}</div>)}<input value={input} onChange={e => setInput(e.target.value)} /><button onClick={sendMessage}>Send</button></div>;
}
```

## Error recovery

1. If the error is `RequirementsNotMetException`, log `e.errors` and stop. A retry does not help.
2. If the error is `InferenceError`, wait `2^attempt * 1000` ms and retry. Default max 3 attempts.

```typescript
async function robustRun(config: any, maxRetries = 3) {
  for (let attempt = 0; attempt < maxRetries; attempt++) {
    try { return await client.run(config); }
    catch (e) {
      if (e instanceof RequirementsNotMetException) { console.log(e.errors); throw e; }
      if (e instanceof InferenceError && attempt < maxRetries - 1) {
        await new Promise(r => setTimeout(r, Math.pow(2, attempt) * 1000));
      } else throw e;
    }
  }
}
await robustRun({ app: 'infsh/flux-schnell', input: { prompt: 'A quiet valley' } });
```

## Batch

Run max `concurrency` (default 5) tasks at once. Start a new one when one finishes.
```typescript
async function processBatch(items: string[], concurrency = 5) {
  const results: any[] = [];
  const queue = [...items];
  const inProgress: Promise<void>[] = [];
  const processOne = async (item: string) => {
    results.push(await client.run({ app: 'infsh/flux-schnell', input: { prompt: item } }));
  };
  while (queue.length > 0 || inProgress.length > 0) {
    while (queue.length > 0 && inProgress.length < concurrency) {
      const p = processOne(queue.shift()!).then(() => { const i = inProgress.indexOf(p); if (i > -1) inProgress.splice(i, 1); });
      inProgress.push(p);
    }
    if (inProgress.length > 0) await Promise.race(inProgress);
  }
  return results;
}
await processBatch(['A mountain sunrise', 'A city at night', 'An ocean sunset', 'A forest path']);
```

## Next.js server actions

The key stays on the server in `app/actions.ts`.
```typescript
// app/actions.ts
'use server';
import { inference } from '@inferencesh/sdk';
const client = inference({ apiKey: process.env.INFERENCE_API_KEY });

export async function generateImage(prompt: string) {
  return (await client.run({ app: 'infsh/flux-schnell', input: { prompt } })).output;
}
export async function chat(message: string, sessionId?: string) {
  const response = await client.agent('my-org/assistant@latest').sendMessage(message);
  return { text: response.text, sessionId: response.sessionId };
}
```
```typescript
// app/page.tsx
import { generateImage } from './actions';
export default function Page() {
  async function handleSubmit(formData: FormData) {
    'use server';
    const image = await generateImage(formData.get('prompt') as string);
  }
  return <form action={handleSubmit}><input name="prompt" placeholder="Describe an image..." /><button type="submit">Generate</button></form>;
}
```
