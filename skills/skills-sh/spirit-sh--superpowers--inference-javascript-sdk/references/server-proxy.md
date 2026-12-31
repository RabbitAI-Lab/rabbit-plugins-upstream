# Server Proxy Setup

Route browser SDK calls through your backend so the API key stays on the server.

```
Browser (SDK, no key) -> Your backend proxy (adds API key) -> api.inference.sh
```

## Rules

1. DO NOT put the API key in browser code.
2. In production, do not return internal error details to the client.
3. Use the proxy for authentication, rate limits and usage logs.

## Client

```typescript
import { inference } from '@inferencesh/sdk';

const client = inference({ proxyUrl: '/api/inference/proxy' }); // no apiKey
const result = await client.run({ app: 'infsh/flux-schnell', input: { prompt: 'A harbor at dusk' } });
```

Local development only, direct key when not in production:
```typescript
const client = inference({
  ...(process.env.NODE_ENV === 'production'
    ? { proxyUrl: '/api/inference/proxy' }
    : { apiKey: process.env.NEXT_PUBLIC_INFERENCE_API_KEY })
});
```

## Framework handlers

| Framework | Import | Factory | File |
|---|---|---|---|
| Next.js App Router | `@inferencesh/sdk/proxy/nextjs` | `createRouteHandler` | `app/api/inference/proxy/route.ts` |
| Next.js Pages Router | `@inferencesh/sdk/proxy/nextjs-pages` | `createApiHandler` | `pages/api/inference/proxy.ts` |
| Express | `@inferencesh/sdk/proxy/express` | `createProxyMiddleware` | - |
| Hono | `@inferencesh/sdk/proxy/hono` | `createMiddleware` | - |
| Remix | `@inferencesh/sdk/proxy/remix` | `createActionHandler` | `app/routes/api.inference.proxy.tsx` |
| SvelteKit | `@inferencesh/sdk/proxy/sveltekit` | `createRequestHandler` | `src/routes/api/inference/proxy/+server.ts` |

```typescript
// Next.js App Router
const route = createRouteHandler({ apiKey: process.env.INFERENCE_API_KEY! });
export const POST = route.POST;

// Next.js Pages Router
export default createApiHandler({ apiKey: process.env.INFERENCE_API_KEY! });

// Express (optional auth middleware before the proxy)
app.use('/api/inference/proxy', requireAuth, createProxyMiddleware({ apiKey: process.env.INFERENCE_API_KEY! }));
app.listen(3000);

// Hono
const app = new Hono();
app.post('/api/inference/proxy', createMiddleware({ apiKey: process.env.INFERENCE_API_KEY! }));
export default app;

// Hono on Cloudflare Workers: read the key from bindings per request
type Bindings = { INFERENCE_API_KEY: string };
const worker = new Hono<{ Bindings: Bindings }>();
worker.post('/api/inference/proxy', (c) => createMiddleware({ apiKey: c.env.INFERENCE_API_KEY })(c));

// Remix
import type { ActionFunctionArgs } from '@remix-run/node';
const handler = createActionHandler({ apiKey: process.env.INFERENCE_API_KEY! });
export const action = async ({ request }: ActionFunctionArgs) => handler(request);

// SvelteKit
import { INFERENCE_API_KEY } from '$env/static/private';
export const POST = createRequestHandler({ apiKey: INFERENCE_API_KEY });
```

## Wrap the handler (Next.js)

All patterns below wrap `route.POST(req)` in your own `POST` function.

### Auth check
```typescript
import { getServerSession } from 'next-auth';

export async function POST(req: Request) {
  const session = await getServerSession();
  if (!session) return Response.json({ error: 'Unauthorized' }, { status: 401 });
  return route.POST(req);
}
```

### Key from a secrets manager or per user
Replace `apiKey` with `resolveApiKey`:
```typescript
const route = createRouteHandler({
  resolveApiKey: async (req) => {
    const session = await getServerSession();
    if (!session?.user) throw new Error('Unauthorized');
    const user = await db.user.findUnique({ where: { id: session.user.id }, select: { inferenceApiKey: true } });
    return user?.inferenceApiKey || process.env.DEFAULT_INFERENCE_API_KEY!;
  }
});
// Vault variant: resolveApiKey: async () => await getSecret('INFERENCE_API_KEY')
```

### Rate limit (10 requests per minute per IP)
```typescript
import { Ratelimit } from '@upstash/ratelimit';
import { Redis } from '@upstash/redis';

const ratelimit = new Ratelimit({ redis: Redis.fromEnv(), limiter: Ratelimit.slidingWindow(10, '1 m') });

export async function POST(req: Request) {
  const ip = req.headers.get('x-forwarded-for') || 'anonymous';
  const { success, limit, reset, remaining } = await ratelimit.limit(ip);
  if (!success) {
    return Response.json({ error: 'Rate limit exceeded' }, {
      status: 429,
      headers: {
        'X-RateLimit-Limit': limit.toString(),
        'X-RateLimit-Remaining': remaining.toString(),
        'X-RateLimit-Reset': reset.toString()
      }
    });
  }
  return route.POST(req);
}
```

### Usage log
```typescript
export async function POST(req: Request) {
  const session = await getServerSession();
  const body = await req.clone().json();
  console.log({ type: 'inference_request', userId: session?.user?.id, app: body.app, timestamp: new Date().toISOString() });
  const response = await route.POST(req);
  console.log({ type: 'inference_response', userId: session?.user?.id, status: response.status, timestamp: new Date().toISOString() });
  return response;
}
```

### Error handling
```typescript
export async function POST(req: Request) {
  try { return await route.POST(req); }
  catch (error) {
    console.error('Proxy error:', error);
    return Response.json({ error: 'Internal server error' }, { status: 500 });
  }
}
```

### CORS (frontend on another domain)
```typescript
export async function POST(req: Request) {
  const response = await route.POST(req);
  const headers = new Headers(response.headers);
  headers.set('Access-Control-Allow-Origin', 'https://your-frontend.com');
  headers.set('Access-Control-Allow-Methods', 'POST');
  headers.set('Access-Control-Allow-Headers', 'Content-Type');
  return new Response(response.body, { status: response.status, headers });
}
export async function OPTIONS() {
  return new Response(null, { headers: {
    'Access-Control-Allow-Origin': 'https://your-frontend.com',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type'
  } });
}
```

## Vercel

1. Set the function duration in `vercel.json`:
   ```json
   { "functions": { "app/api/inference/proxy/route.ts": { "maxDuration": 60 } } }
   ```
2. For streaming of long requests, add `export const runtime = 'edge';` to the route file.
