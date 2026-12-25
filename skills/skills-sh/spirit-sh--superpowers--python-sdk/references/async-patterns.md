# Async Patterns Reference

Use the async client of the Python SDK. All examples assume:

```python
import asyncio
from inferencesh import async_inference

client = async_inference(api_key="inf_...")
run = lambda item: client.run({"app": "processor", "input": {"data": item}})
```

## Basic call

```python
async def main():
    result = await client.run({"app": "infsh/flux-1-dev", "input": {"prompt": "A red kite"}})
    print(result["output"])

asyncio.run(main())
```

## Parallel and limited concurrency

1. For independent requests, create all coroutines and `asyncio.gather` them.
2. To cap concurrency, wrap each call in an `asyncio.Semaphore(n)`.

```python
prompts = ["A mountain landscape", "An ocean sunset", "A forest path", "A city skyline"]
results = await asyncio.gather(*[client.run({"app": "infsh/flux-1-dev", "input": {"prompt": p}}) for p in prompts])

async def controlled_concurrency(items, max_concurrent=5):    # e.g. 100 items, max 5 at a time
    sem = asyncio.Semaphore(max_concurrent)
    async def one(item):
        async with sem:
            return await run(item)
    return await asyncio.gather(*[one(i) for i in items])
```

## Streaming and agents

```python
async for update in client.run({"app": "google/veo-3-1-fast", "input": {"prompt": "Rain on a window"}}, stream=True):
    print(update["status"])
    if update.get("status") == "completed":
        output = update.get("output"); break

agent = client.agent("my-org/assistant@latest")
response = await agent.send_message("Hello!")
print(response.text)

async def on_message(msg):
    if msg.get("content"):
        print(msg["content"], end="", flush=True)
await agent.send_message("Tell me a story", on_message=on_message)
```

## Producer-consumer

The producer puts one `None` per consumer to signal the end.

```python
async def producer_consumer(items, n_consumers=3):
    queue, results = asyncio.Queue(), []

    async def producer():
        for item in items:
            await queue.put(item)
        for _ in range(n_consumers):
            await queue.put(None)

    async def consumer(cid):
        while (item := await queue.get()) is not None:
            results.append((item, await run(item)))

    await asyncio.gather(producer(), *[consumer(i) for i in range(1, n_consumers + 1)])
    return results
```

## Timeout and retry

```python
try:
    result = await asyncio.wait_for(client.run({"app": "slow-app", "input": {"data": "..."}}), timeout=30.0)  # s
except asyncio.TimeoutError:
    result = None

import random
async def retry_with_backoff(client, config, max_retries=3):
    for attempt in range(max_retries):
        try:
            return await client.run(config)
        except Exception:
            if attempt == max_retries - 1:
                raise
            await asyncio.sleep((2 ** attempt) + random.random())   # exponential backoff + jitter
```

## Batch with progress bar

```python
from tqdm.asyncio import tqdm

async def batch_with_progress(items):
    sem = asyncio.Semaphore(10)
    async def one(item):
        async with sem:
            return await run(item)
    return [await c for c in tqdm.as_completed([one(i) for i in items], desc="Processing")]
```

## Error aggregation

Catch per item. Return success and failure lists.

```python
async def process_with_errors(items):
    async def safe(item):
        try:
            return {"success": True, "item": item, "result": await run(item)}
        except Exception as e:
            return {"success": False, "item": item, "error": str(e)}
    results = await asyncio.gather(*[safe(i) for i in items])
    return [r for r in results if r["success"]], [r for r in results if not r["success"]]
```

## Async generator (yield as completed, max 10 pending)

```python
async def stream_results(items):
    pending = set()
    for item in items:
        task = asyncio.create_task(run(item)); task.item = item; pending.add(task)
        if len(pending) >= 10:
            done, pending = await asyncio.wait(pending, return_when=asyncio.FIRST_COMPLETED)
            for t in done:
                yield t.item, await t
    while pending:
        done, pending = await asyncio.wait(pending, return_when=asyncio.FIRST_COMPLETED)
        for t in done:
            yield t.item, await t
```

## Context manager

```python
class AsyncInferenceSession:
    def __init__(self, api_key):
        self.api_key, self.client = api_key, None
    async def __aenter__(self):
        self.client = async_inference(api_key=self.api_key)
        return self.client
    async def __aexit__(self, exc_type, exc_val, exc_tb):
        pass   # cleanup if needed

async with AsyncInferenceSession("inf_...") as c:
    print(await c.run({"app": "my-app", "input": {"data": "..."}}))
```

## Web frameworks

Create one client at module level. Return `result["output"]["url"]`.

FastAPI:
```python
from fastapi import FastAPI
app = FastAPI()

@app.post("/generate")
async def generate(prompt: str):
    result = await client.run({"app": "infsh/flux-1-dev", "input": {"prompt": prompt}})
    return {"image": result["output"]["url"]}
```

aiohttp:
```python
from aiohttp import web

async def handle_generate(request):
    data = await request.json()
    result = await client.run({"app": "infsh/flux-1-dev", "input": {"prompt": data["prompt"]}})
    return web.json_response({"image": result["output"]["url"]})

app = web.Application()
app.router.add_post('/generate', handle_generate)
```
