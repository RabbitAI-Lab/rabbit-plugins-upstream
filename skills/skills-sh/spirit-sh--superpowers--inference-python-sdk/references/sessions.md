# Sessions Reference

Keep one worker warm across several `client.run` calls.

A session removes the cold start on later calls. It keeps state (context, loaded models, cached data) and reuses initialized resources.

## Rules

1. Set the shortest `session_timeout` that fits the job. Long sessions keep billing.
2. Catch "session not found" errors. Create a new session and retry.
3. If the work is done, close the session explicitly.
4. DO NOT send parallel requests to one session. The worker handles them one at a time.

## Procedure

1. Create a session. Set `session` to `"new"` and an idle timeout (1-3600 s):
   ```python
   from inferencesh import inference
   client = inference(api_key="inf_...")

   result = client.run({"app": "my-app", "input": {"action": "init"}, "session": "new", "session_timeout": 300})
   session_id = result["session_id"]
   ```
2. Send later calls with the same id:
   ```python
   client.run({"app": "my-app", "input": {"action": "process", "data": "..."}, "session": session_id})
   ```
3. Close it with an app action, for example `{"action": "cleanup"}`. The session ends after that call.

Lifecycle: create (`"new"`) -> worker starts and initializes the app -> calls reuse the worker (`session_id`) -> idle timeout or explicit close -> worker stops.

## Use cases

| Use case | First call `input` | Later call `input` | Timeout |
|---|---|---|---|
| Model loading (`ml-inference`) | `{"action": "load_model", "model": "large-model-v2"}` | `{"action": "predict", "data": item}` | 600 |
| Browser automation (`browser-automation`) | `{"action": "start", "url": "https://example.com"}` | `{"action": "click", "selector": "#login-btn"}`, `{"action": "type", "selector": "#username", "text": "user@example.com"}`, `{"action": "screenshot"}` | 300 |
| Chat with memory (`chat-with-memory`) | `{"action": "init", "system": "You are a helpful assistant."}` | `{"message": msg}`; reply in `result['output']['response']` | 1800 (30 min) |
| Data pipeline (`data-processor`) | `{"action": "load", "dataset": "large_dataset.parquet"}` | `{"action": "analyze", "type": t}` for `summary`, `correlations`, `outliers`, `trends` | 900 |

## Session recovery

If a call fails with a session error, drop the id, create a new session, and retry once.

```python
class SessionManager:
    def __init__(self, client, app, timeout=300):
        self.client, self.app, self.timeout, self.session_id = client, app, timeout, None

    def ensure_session(self):
        if self.session_id is None:
            r = self.client.run({"app": self.app, "input": {"action": "init"},
                                 "session": "new", "session_timeout": self.timeout})
            self.session_id = r["session_id"]
        return self.session_id

    def run(self, input_data):
        try:
            return self.client.run({"app": self.app, "input": input_data, "session": self.ensure_session()})
        except Exception as e:
            if "session" not in str(e).lower():
                raise
            self.session_id = None
            return self.client.run({"app": self.app, "input": input_data, "session": self.ensure_session()})

manager = SessionManager(client, "my-app", timeout=600)
manager.run({"action": "process", "data": "..."})
```

There is no status call. A session is active while in use. An expired session returns an error that contains "session not found".

## Async

Await calls one by one. Requests on one session run in sequence on the same worker.

```python
import asyncio
from inferencesh import async_inference

async def session_workflow():
    client = async_inference(api_key="inf_...")
    r = await client.run({"app": "my-app", "input": {"action": "init"}, "session": "new", "session_timeout": 300})
    sid = r["session_id"]
    return [await client.run({"app": "my-app", "input": {"action": "process", "id": i}, "session": sid})
            for i in range(10)]

asyncio.run(session_workflow())
```
