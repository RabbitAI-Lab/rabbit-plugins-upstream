# Sessions Reference

Keep an app worker warm between `client.run()` calls.

A session removes cold starts after the first call. It keeps state on the worker: context, loaded models, cached data. It reuses initialized resources.

## Rules

1. Set the shortest idle timeout that fits the job. A long session is billed while it is alive.
2. Catch session-expired errors. Create a new session after one.
3. Drop the session ID when the user is finished.
4. Calls in one session run one after another on the same worker. DO NOT send them in parallel.
5. DO NOT expose session IDs to untrusted clients.

## Procedure

1. Start a session with `session: 'new'`. Optional: set `session_timeout` in seconds (1-3600).
2. Save `result.session_id`.
3. Pass the ID as `session` in later calls.
4. The worker stops after the idle timeout or an explicit close.

```typescript
const client = inference({ apiKey: 'inf_...' });

const first = await client.run({
  app: 'my-app',
  input: { action: 'initialize' },
  session: 'new',
  session_timeout: 300 // 5 min
});
const sessionId = first.session_id;

await client.run({ app: 'my-app', input: { action: 'process', data: '...' }, session: sessionId });
```

## Patterns

| Use | App (example) | First call input | Timeout | Later calls |
|---|---|---|---|---|
| Load a model once | `ml-inference` | `{ action: 'load_model', model: 'large-model-v2' }` | 600 | `{ action: 'predict', data: item }` per item |
| Browser automation | `browser-automation` | `{ action: 'start', url: 'https://example.com' }` | 300 | `{ action: 'click', selector: '#login-btn' }`, `{ action: 'type', selector: '#username', text: 'user@example.com' }`, `{ action: 'screenshot' }` |
| Chat with memory | `chat-with-memory` | `{ action: 'init', system: 'You are a helpful assistant.' }` | 1800 | `{ message: msg }`; read `result.output.response` |
| Data pipeline | `data-processor` | `{ action: 'load', dataset: 'large_dataset.parquet' }` | 900 | `{ action: 'analyze', type }` for `summary`, `correlations`, `outliers`, `trends` |

```typescript
const load = await client.run({
  app: 'ml-inference',
  input: { action: 'load_model', model: 'large-model-v2' },
  session: 'new',
  session_timeout: 600
});
for (const item of dataBatch) {
  const r = await client.run({ app: 'ml-inference', input: { action: 'predict', data: item }, session: load.session_id });
  console.log(r.output);
}
```

## Recover from expiry

If the error message contains `session`, clear the ID and retry once with a new session.
```typescript
class SessionManager {
  private sessionId: string | null = null;
  constructor(private client: any, private app: string, private timeout = 300) {}

  private async ensureSession(): Promise<string> {
    if (!this.sessionId) {
      const r = await this.client.run({ app: this.app, input: { action: 'init' }, session: 'new', session_timeout: this.timeout });
      this.sessionId = r.session_id;
    }
    return this.sessionId;
  }

  async run(input: any) {
    try {
      return await this.client.run({ app: this.app, input, session: await this.ensureSession() });
    } catch (e: any) {
      if (!e.message?.toLowerCase().includes('session')) throw e;
      this.sessionId = null;
      return await this.client.run({ app: this.app, input, session: await this.ensureSession() });
    }
  }
}

const manager = new SessionManager(client, 'my-app', 600);
await manager.run({ action: 'process', data: '...' });
```

## React hook

```typescript
function useSession(app: string, timeout = 300) {
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const clientRef = useRef(inference({ proxyUrl: '/api/inference/proxy' }));

  const run = useCallback(async (input: any) => {
    setLoading(true);
    try {
      const isNew = !sessionId;
      const result = await clientRef.current.run({
        app, input,
        session: isNew ? 'new' : sessionId,
        ...(isNew && { session_timeout: timeout })
      });
      if (isNew) setSessionId(result.session_id);
      return result;
    } catch (e: any) {
      if (e.message?.toLowerCase().includes('session')) setSessionId(null);
      throw e;
    } finally { setLoading(false); }
  }, [app, sessionId, timeout]);

  const reset = useCallback(() => setSessionId(null), []);
  return { sessionId, loading, run, reset };
}
// useSession('browser-automation'): buttons call run({ action: 'start', url }), run({ action: 'screenshot' }), reset().
```

## Express API (one session per user)

```typescript
const client = inference({ apiKey: process.env.INFERENCE_API_KEY });
const userSessions: Map<string, string> = new Map();

app.post('/api/browser/start', async (req, res) => {
  const r = await client.run({ app: 'browser-automation', input: { action: 'start', url: req.body.url }, session: 'new', session_timeout: 300 });
  userSessions.set(req.user.id, r.session_id);
  res.json({ sessionId: r.session_id });
});

app.post('/api/browser/action', async (req, res) => {
  const sessionId = userSessions.get(req.user.id);
  if (!sessionId) return res.status(400).json({ error: 'No active session' });
  try {
    const r = await client.run({ app: 'browser-automation', input: req.body, session: sessionId });
    res.json(r.output);
  } catch (e: any) {
    if (!e.message?.includes('session')) throw e;
    userSessions.delete(req.user.id);
    res.status(400).json({ error: 'Session expired' });
  }
});

app.post('/api/browser/end', (req, res) => { userSessions.delete(req.user.id); res.json({ ok: true }); });
```
