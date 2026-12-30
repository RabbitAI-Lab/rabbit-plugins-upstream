# Streaming Reference

Read task progress as it happens with `{ stream: true }`, and handle Server-Sent Events (SSE).

## Task status values

| Code | Status |
|---|---|
| 1 | RECEIVED |
| 2 | QUEUED |
| 3 | SCHEDULED |
| 4 | PREPARING |
| 5 | SERVING |
| 6 | SETTING_UP |
| 7 | RUNNING |
| 8 | UPLOADING |
| 10 | COMPLETED (final) |
| 11 | FAILED (final) |
| 12 | CANCELLED (final) |

## Update fields

| Field | Content |
|---|---|
| `status` | `'queued'`, `'running'`, `'completed'`, `'failed'`, ... |
| `output` | Final output, when completed |
| `error` | Error, when failed |
| `logs` | New log lines (array) |
| `progress` | `{ current, total }` |
| `partial_output` | Partial output, if the app sends one |

## Procedure

1. Pass `{ stream: true }` as the second argument of `client.run()`.
2. Iterate with `for await`.
3. Stop when `status` is `'completed'` or `'failed'`.

```typescript
const client = inference({ apiKey: 'inf_...' });
const stream = await client.run({ app: 'google/veo-3-1-fast', input: { prompt: 'Clouds over a ridge, timelapse' } }, { stream: true });

for await (const update of stream) {
  if (update.status === 'queued') console.log('Waiting for a worker');
  else if (update.status === 'running') console.log('Running');
  else if (update.status === 'completed') console.log('Output:', update.output);
  else if (update.status === 'failed') console.log('Error:', update.error);

  for (const log of update.logs ?? []) console.log(`  Log: ${log}`);
  if (update.partial_output) console.log(`  Partial: ${update.partial_output}`);
}
```

## Progress display

CLI progress bar:
```typescript
function progressBar(current: number, total: number, width = 50) {
  const filled = Math.round(width * current / total);
  const bar = '#'.repeat(filled) + '-'.repeat(width - filled);
  process.stdout.write(`\r[${bar}] ${(current / total * 100).toFixed(1)}%`);
}
for await (const u of stream) {
  if (u.progress) progressBar(u.progress.current, u.progress.total);
  if (u.status === 'completed') console.log('\nComplete');
}
```

React component:
```typescript
function ProgressDisplay({ config }: { config: any }) {
  const [status, setStatus] = useState('idle');
  const [progress, setProgress] = useState(0);
  const [logs, setLogs] = useState<string[]>([]);

  useEffect(() => {
    const client = inference({ proxyUrl: '/api/inference/proxy' });
    (async () => {
      for await (const u of await client.run(config, { stream: true })) {
        setStatus(u.status);
        if (u.progress) setProgress(u.progress.current / u.progress.total * 100);
        if (u.logs) setLogs(prev => [...prev, ...u.logs]);
      }
    })();
  }, [config]);

  return <div><div>Status: {status}</div><progress value={progress} max={100} /><ul>{logs.map((l, i) => <li key={i}>{l}</li>)}</ul></div>;
}
```

## Timeout and cancel

Stop reading after a time limit:
```typescript
async function streamWithTimeout(config: any, timeoutMs: number) {
  const start = Date.now();
  for await (const u of await client.run(config, { stream: true })) {
    if (Date.now() - start > timeoutMs) { console.log('Timeout reached'); break; }
    if (['completed', 'failed'].includes(u.status)) return u;
  }
}
await streamWithTimeout(config, 60000); // 1 min
```

Cancel with an `AbortController`. Catch `AbortError`:
```typescript
const controller = new AbortController();
setTimeout(() => controller.abort(), 10000); // 10 s
try {
  for await (const u of await client.run(config, { stream: true, signal: controller.signal })) console.log(u.status);
} catch (e) {
  if (e.name === 'AbortError') console.log('Stream cancelled');
  else throw e;
}
```

## Agent streaming

`msg.type === 'thinking'` marks reasoning text.
```typescript
const agent = client.agent('my-org/assistant@latest');
await agent.sendMessage('Explain quantum entanglement', {
  onMessage: (msg) => {
    if (msg.content) process.stdout.write(msg.content);
    if (msg.type === 'thinking') console.log(`\n[Thinking: ${msg.content}]`);
  },
  onToolCall: async (call) => {
    console.log(`\n[Calling tool: ${call.name}]`);
    agent.submitToolResult(call.id, await executeTool(call.name, call.args));
  }
});
```

## Parallel streams

```typescript
const configs = ['A mountain', 'An ocean', 'A forest'].map(prompt => ({ app: 'infsh/flux-schnell', input: { prompt } }));

async function streamOne(config: any, index: number) {
  for await (const u of await client.run(config, { stream: true })) {
    console.log(`[${index}] ${u.status}`);
    if (u.status === 'completed') return u.output;
  }
}
const results = await Promise.all(configs.map((c, i) => streamOne(c, i)));
```

## Collect logs and duration

```typescript
class StreamProcessor {
  logs: string[] = [];
  startTime?: number;
  endTime?: number;

  // Returns true when the task is finished
  process(update: any): boolean {
    if (!this.startTime) this.startTime = Date.now();
    if (update.logs) this.logs.push(...update.logs);
    if (['completed', 'failed'].includes(update.status)) { this.endTime = Date.now(); return true; }
    return false;
  }
  get duration(): number | null {
    return this.startTime && this.endTime ? this.endTime - this.startTime : null;
  }
}

const processor = new StreamProcessor();
for await (const u of await client.run(config, { stream: true })) if (processor.process(u)) break;
console.log(`Duration: ${processor.duration}ms, logs: ${processor.logs.length}`);
```

## Custom SSE in the browser

Close the `EventSource` on a final status or on error.
```typescript
function browserSSE(taskId: string) {
  const es = new EventSource(`/api/inference/stream?taskId=${taskId}`);
  es.onmessage = (event) => {
    const update = JSON.parse(event.data);
    console.log('Update:', update);
    if (['completed', 'failed'].includes(update.status)) es.close();
  };
  es.onerror = (error) => { console.error('SSE error:', error); es.close(); };
}
```

## React hook

The `useStream` hook in [react-integration.md](react-integration.md) has the full pattern: `status`, `output`, `logs`, `error`, `run`, `cancel`, with an `AbortController` signal. This variant has no progress field and `cancel` only aborts:
```typescript
const cancel = useCallback(() => { controllerRef.current?.abort(); }, []);
// Usage: run({ app: 'my-app', input: {...} }); render <img src={output.url} /> when output is set.
```
