# Streaming Reference

Read live task updates (Server-Sent Events) with the Python SDK.

## Task status flow

```
RECEIVED (1) → QUEUED (2) → SCHEDULED (3) → PREPARING (4)
→ SERVING (5) → SETTING_UP (6) → RUNNING (7) → UPLOADING (8)
→ COMPLETED (10), FAILED (11), or CANCELLED (12)
```

## Update fields

| Field | Content |
|---|---|
| `id` | Task id |
| `status` | `"queued"`, `"running"`, `"completed"`, `"failed"`, ... |
| `output` | Final output (on `completed`) |
| `error` | Error (on `failed`) |
| `logs` | List of new log lines |
| `partial_output` | Partial results |
| `progress` | `{"current": n, "total": m}` |

## Procedure

1. Pass `stream=True` and loop over the updates:
   ```python
   from inferencesh import inference
   client = inference(api_key="inf_...")

   all_logs = []
   for update in client.run({"app": "google/veo-3-1-fast", "input": {"prompt": "Clouds over a ridge"}}, stream=True):
       status = update.get("status")
       all_logs.extend(update.get("logs") or [])
       if update.get("partial_output"):
           print("Partial:", update["partial_output"])
       if update.get("progress"):
           p = update["progress"]; print(f"\r{p['current'] / p['total'] * 100:.1f}%", end="")
       if status == "completed":
           print("Output:", update.get("output")); break
       if status == "failed":
           print("Error:", update.get("error")); break
   ```
2. To enforce a client-side timeout, record `time.time()` before the loop. Break when the elapsed time exceeds the limit (example: 300 s).
3. To cancel, break out of the loop and call `client.cancel_task(task_id)` in `finally`:
   ```python
   task_id = None
   try:
       for update in client.run(config, stream=True):
           task_id = update.get("id")
           if should_cancel():
               break
   finally:
       if task_id:
           client.cancel_task(task_id)
   ```
4. To retry dropped connections, pass `StreamingOptions`:
   ```python
   from inferencesh import StreamingOptions
   options = StreamingOptions(max_retries=3, retry_delay=1.0, chunk_size=1024)  # retry_delay in s
   for update in client.run(config, stream=True, options=options):
       print(update)
   ```

## Async and parallel streams

```python
import asyncio
from inferencesh import async_inference

async def run_parallel():
    client = async_inference(api_key="inf_...")
    configs = [{"app": "infsh/flux-1-dev", "input": {"prompt": p}} for p in ["A mountain", "An ocean", "A forest"]]

    async def stream_one(config, index):
        async for update in client.run(config, stream=True):
            print(f"[{index}] {update['status']}")
            if update.get("status") == "completed":
                return update.get("output")

    return await asyncio.gather(*[stream_one(c, i) for i, c in enumerate(configs)])

results = asyncio.run(run_parallel())
```

## Agent streaming

`on_message` receives text chunks in `content`. Messages with `type == "thinking"` carry reasoning. `on_tool_call` must submit a result.

```python
agent = client.agent("my-org/assistant@latest")

def on_message(msg):
    if msg.get("type") == "thinking":
        print(f"\n[Thinking: {msg.get('content')}]")
    elif msg.get("content"):
        print(msg["content"], end="", flush=True)

def on_tool_call(call):
    print(f"\n[Calling tool: {call.name}]")
    agent.submit_tool_result(call.id, execute_tool(call.name, call.args))

agent.send_message("Explain quantum entanglement", on_message=on_message, on_tool_call=on_tool_call)
```

## Stream processor (duration and log count)

```python
import time

class StreamProcessor:
    def __init__(self):
        self.logs, self.start_time, self.end_time = [], None, None

    def process(self, update):          # returns True when done
        self.start_time = self.start_time or time.time()
        self.logs.extend(update.get("logs") or [])
        if update.get("status") in ["completed", "failed"]:
            self.end_time = time.time()
            return True
        return False

    @property
    def duration(self):
        return self.end_time - self.start_time if self.start_time and self.end_time else None

processor = StreamProcessor()
for update in client.run(config, stream=True):
    if processor.process(update):
        break
print(f"Duration: {processor.duration:.2f}s, logs: {len(processor.logs)}")
```
