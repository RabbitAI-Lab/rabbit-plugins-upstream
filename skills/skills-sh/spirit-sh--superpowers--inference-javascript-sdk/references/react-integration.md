# React Integration Reference

React hooks and components for `@inferencesh/sdk`.

## Setup

1. Install: `npm install @inferencesh/sdk`
2. Add a server proxy. The API key stays on the server:
   ```typescript
   // app/api/inference/proxy/route.ts (Next.js)
   import { createRouteHandler } from '@inferencesh/sdk/proxy/nextjs';
   const route = createRouteHandler({ apiKey: process.env.INFERENCE_API_KEY! });
   export const POST = route.POST;
   ```
3. In browser code, create the client with `proxyUrl` only:
   ```typescript
   const client = inference({ proxyUrl: '/api/inference/proxy' });
   ```

## Hooks

| Hook | Purpose | Returns |
|---|---|---|
| `useInference<T>()` | Run an app once | `data`, `loading`, `error`, `run` |
| `useChat(agentRef)` | Agent chat with streamed text | `messages`, `loading`, `streaming`, `sendMessage`, `reset` |
| `useStream()` | Task progress | `status`, `progress`, `logs`, `output`, `error`, `run`, `cancel` |

### useInference
```typescript
function useInference<T = any>() {
  const [state, setState] = useState<{ data: T | null; loading: boolean; error: string | null }>({ data: null, loading: false, error: null });
  const client = inference({ proxyUrl: '/api/inference/proxy' });
  const run = useCallback(async (config: any) => {
    setState({ data: null, loading: true, error: null });
    try {
      const result = await client.run(config);
      setState({ data: result.output as T, loading: false, error: null });
      return result.output as T;
    } catch (e: any) {
      setState({ data: null, loading: false, error: e.message });
      throw e;
    }
  }, []);
  return { ...state, run };
}

function ImageGenerator() {
  const { data, loading, error, run } = useInference<{ image: string }>();
  return (
    <div>
      <button onClick={() => run({ app: 'infsh/flux-schnell', input: { prompt: 'A lighthouse in rain' } })} disabled={loading}>
        {loading ? 'Generating...' : 'Generate'}
      </button>
      {error && <div className="error">{error}</div>}
      {data && <img src={data.image} alt="Generated" />}
    </div>
  );
}
```

### useChat
Keep the client and the agent in `useRef` so they survive re-renders. Append an empty assistant message, then replace it as text arrives.
```typescript
interface Message { role: 'user' | 'assistant'; content: string; }

function useChat(agentRef: string) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [loading, setLoading] = useState(false);
  const [streaming, setStreaming] = useState(false);
  const clientRef = useRef(inference({ proxyUrl: '/api/inference/proxy' }));
  const agentRef_ = useRef(clientRef.current.agent(agentRef));

  const sendMessage = useCallback(async (content: string) => {
    setMessages(prev => [...prev, { role: 'user', content }, { role: 'assistant', content: '' }]);
    setLoading(true); setStreaming(true);
    let text = '';
    try {
      await agentRef_.current.sendMessage(content, {
        onMessage: (msg) => {
          if (!msg.content) return;
          text += msg.content;
          setMessages(prev => [...prev.slice(0, -1), { role: 'assistant', content: text }]);
        }
      });
    } finally { setLoading(false); setStreaming(false); }
  }, []);

  const reset = useCallback(() => { agentRef_.current.reset(); setMessages([]); }, []);
  return { messages, loading, streaming, sendMessage, reset };
}

function ChatComponent() {
  const { messages, loading, sendMessage, reset } = useChat('my-org/assistant@latest');
  const [input, setInput] = useState('');
  const submit = (e: React.FormEvent) => { e.preventDefault(); if (input.trim()) { sendMessage(input); setInput(''); } };
  return (
    <div className="chat">
      {messages.map((m, i) => <div key={i} className={`message ${m.role}`}>{m.content}</div>)}
      <form onSubmit={submit}>
        <input value={input} onChange={(e) => setInput(e.target.value)} placeholder="Type a message..." disabled={loading} />
        <button type="submit" disabled={loading}>Send</button>
      </form>
      <button onClick={reset}>New Chat</button>
    </div>
  );
}
```

### useStream
Pass an `AbortController` signal so the user can cancel. Ignore `AbortError`. Progress percent is `progress.current / progress.total * 100`.
```typescript
function useStream() {
  const [state, setState] = useState({ status: 'idle', progress: 0, logs: [] as string[], output: null as any, error: null as string | null });
  const controllerRef = useRef<AbortController | null>(null);
  const client = inference({ proxyUrl: '/api/inference/proxy' });

  const run = useCallback(async (config: any) => {
    controllerRef.current = new AbortController();
    setState({ status: 'starting', progress: 0, logs: [], output: null, error: null });
    try {
      const stream = await client.run(config, { stream: true, signal: controllerRef.current.signal });
      for await (const u of stream) {
        setState(prev => ({
          ...prev,
          status: u.status,
          progress: u.progress ? (u.progress.current / u.progress.total) * 100 : prev.progress,
          logs: u.logs ? [...prev.logs, ...u.logs] : prev.logs,
          output: u.output || prev.output
        }));
      }
    } catch (e: any) {
      if (e.name !== 'AbortError') setState(prev => ({ ...prev, status: 'error', error: e.message }));
    }
  }, []);

  const cancel = useCallback(() => { controllerRef.current?.abort(); setState(prev => ({ ...prev, status: 'cancelled' })); }, []);
  return { ...state, run, cancel };
}

// Usage: run({ app: 'google/veo-3-1-fast', input: { prompt: 'Waves on rocks' } });
// Render <progress value={progress} max={100} />, the logs, and <video src={output.video} controls />.
```

## Components

### File upload with preview
```typescript
function FileUpload({ onUpload }: { onUpload: (uri: string) => void }) {
  const [uploading, setUploading] = useState(false);
  const [preview, setPreview] = useState<string | null>(null);
  const client = inference({ proxyUrl: '/api/inference/proxy' });

  const handleFile = useCallback(async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => setPreview(reader.result as string);
    reader.readAsDataURL(file);
    setUploading(true);
    try { onUpload((await client.uploadFile(file)).uri); } finally { setUploading(false); }
  }, [onUpload]);

  return (
    <div>
      <input type="file" onChange={handleFile} disabled={uploading} />
      {uploading && <span>Uploading...</span>}
      {preview && <img src={preview} alt="Preview" style={{ maxWidth: 200 }} />}
    </div>
  );
}
```

Image analysis: combine `FileUpload` with `useChat('my-org/vision-assistant@latest')`. Store the URI, then call `sendMessage(\`Analyze this image: ${imageUri}\`)`.

### Tool approval dialog
1. Define the tool with `.requireApproval()`.
2. In `onToolCall`, if `call.requiresApproval`, store the call in state and show a dialog.
3. On approve, submit `{ confirmed: true }`. On deny, submit `{ error: 'Denied by user' }`.
```typescript
const confirmTool = tool('confirm_action').describe('Confirm a destructive action').param('action', string('Action to confirm')).requireApproval().build();
const agent = client.agent({ core_app: { ref: 'infsh/claude-sonnet-4@latest' }, tools: [confirmTool] });

await agent.sendMessage(message, {
  onMessage: (msg) => { if (msg.content) setResponse(prev => prev + msg.content); },
  onToolCall: (call) => { if (call.requiresApproval) setPendingTool(call); }
});

const handleApprove = (approved: boolean) => {
  if (!pendingTool) return;
  agent.submitToolResult(pendingTool.id, approved ? { confirmed: true } : { error: 'Denied by user' });
  setPendingTool(null);
};
// Dialog text: {pendingTool.args.action}, with Approve and Deny buttons.
```

## Context provider

Create one client and share it:
```typescript
import { inference, type InferenceClient } from '@inferencesh/sdk';

const InferenceContext = createContext<InferenceClient | null>(null);

export function InferenceProvider({ children }: { children: ReactNode }) {
  const client = useMemo(() => inference({ proxyUrl: '/api/inference/proxy' }), []);
  return <InferenceContext.Provider value={client}>{children}</InferenceContext.Provider>;
}

export function useInferenceClient() {
  const client = useContext(InferenceContext);
  if (!client) throw new Error('useInferenceClient must be used within InferenceProvider');
  return client;
}
```

## Suspense

Wrap the run promise with React `use()`:
```typescript
const client = inference({ proxyUrl: '/api/inference/proxy' });

function createImageResource(prompt: string) {
  const promise = client.run({ app: 'infsh/flux-schnell', input: { prompt } }).then(r => r.output.image);
  return { read: () => use(promise) };
}
function GeneratedImage({ resource }: { resource: ReturnType<typeof createImageResource> }) {
  return <img src={resource.read()} alt="Generated" />;
}
// <Suspense fallback={<div>Generating...</div>}><GeneratedImage resource={resource} /></Suspense>
```

## Error boundary

```typescript
class InferenceErrorBoundary extends Component<{ children: ReactNode; fallback?: ReactNode }, { hasError: boolean; error: Error | null }> {
  state = { hasError: false, error: null as Error | null };
  static getDerivedStateFromError(error: Error) { return { hasError: true, error }; }
  render() {
    if (!this.state.hasError) return this.props.children;
    return this.props.fallback || (
      <div className="error">
        <h2>Something went wrong</h2>
        <p>{this.state.error?.message}</p>
        <button onClick={() => this.setState({ hasError: false, error: null })}>Try again</button>
      </div>
    );
  }
}
```
