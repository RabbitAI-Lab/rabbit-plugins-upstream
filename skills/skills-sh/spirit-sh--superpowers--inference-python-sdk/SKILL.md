---
name: inference-python-sdk
description: "Python SDK for inference.sh: run AI apps, build agents, call any model. Package: inferencesh (pip install inferencesh). Sync and async clients, streaming, file uploads. Agents from templates or ad-hoc config, tool builder API, skills, human approval. Use for: Python integration, AI apps, agent development, RAG pipelines, automation. Triggers: python sdk, inferencesh, pip install, python api, python client, async inference, python agent, tool builder python, programmatic ai, python integration, sdk python"
allowed-tools: Bash(pip install inferencesh), Bash(python *)
---

> Install the belt CLI skill: `npx skills add belt-sh/cli`

# Python SDK

Call inference.sh apps and agents from Python with the `inferencesh` package.

## Requirements

- Python 3.8+.
- `pip install inferencesh`. For async: `pip install inferencesh[async]`.
- API key: Settings -> API Keys -> Create API Key.

## Rules

1. Read the API key from the environment (`INFERENCE_API_KEY`). DO NOT hard-code it.
2. If a tool call has `requires_approval`, ask the user before you run it. If the user denies, submit an error result.

## Procedure

### 1. Create a client
```python
import os
from inferencesh import inference

client = inference(api_key=os.environ["INFERENCE_API_KEY"])  # or api_key="inf_your_key"
```

### 2. Run an app
```python
result = client.run({"app": "infsh/flux-1-dev", "input": {"prompt": "A paper boat on a pond"}})
print(result["status"], result["output"])   # "completed", output data

task = client.run({"app": "google/veo-3-1-fast", "input": {"prompt": "Drone over a canyon"}}, wait=False)
client.get_task(task["id"])                   # poll later

for update in client.run({"app": "google/veo-3-1-fast", "input": {"prompt": "Waves at dusk"}}, stream=True):
    print(update["status"])
    if update.get("logs"):
        print(update["logs"][-1])
```

### 3. Pass files
A local path in `input` is uploaded automatically: `{"image": "/path/to/image.png"}`. For manual upload:
```python
from inferencesh import UploadFileOptions

file = client.upload_file("/path/to/image.png",
    UploadFileOptions(filename="custom_name.png", content_type="image/png", public=True))
result = client.run({"app": "image-processor", "input": {"image": file["uri"]}})
```

### 4. Keep a worker warm (sessions)
```python
r = client.run({"app": "my-app", "input": {"action": "init"}, "session": "new", "session_timeout": 300})
client.run({"app": "my-app", "input": {"action": "process"}, "session": r["session_id"]})
```

### 5. Use an agent
Template agent from the workspace:
```python
agent = client.agent("my-team/support-agent@latest")
response = agent.send_message("Hello!")
print(response.text)
agent.reset()          # clear conversation
chat = agent.get_chat()
```
Ad-hoc agent:
```python
from inferencesh import tool, string, number, app_tool

calculator = tool("calculate").describe("Perform a calculation").param("expression", string("Math expression")).build()
image_gen = (app_tool("generate_image", "infsh/flux-1-dev@latest")
    .describe("Generate an image").param("prompt", string("Image description")).build())

agent = client.agent({
    "core_app": {"ref": "anthropic/claude-sonnet-5-5@latest"},
    "system_prompt": "You are a helpful assistant.",
    "tools": [calculator, image_gen],
    "temperature": 0.7,
    "max_tokens": 4096,
    # optional: "internal_tools": config, "skills": [...]
})
```

### 6. Stream replies and handle tool calls
```python
def handle_message(msg):
    if msg.get("content"):
        print(msg["content"], end="", flush=True)

def handle_tool(call):
    if call.requires_approval and not prompt_user(f"Allow {call.name}?"):
        agent.submit_tool_result(call.id, {"error": "Denied by user"})
        return
    agent.submit_tool_result(call.id, execute_tool(call.name, call.args))

agent.send_message("Explain quantum computing", on_message=handle_message, on_tool_call=handle_tool)
```

### 7. Attach files to a message
`files` takes bytes or data URIs:
```python
with open("image.png", "rb") as f:
    agent.send_message("What's in this image?", files=[f.read()])
agent.send_message("Analyze this", files=["data:image/png;base64,iVBORw0KGgo..."])
```

### 8. Add skills to an agent
Each skill has `name`, `description`, and either `content` or `url`:
```python
"skills": [
    {"name": "code-review", "description": "Code review guidelines", "content": "# Code Review\n\n1. Check security..."},
    {"name": "api-docs", "description": "API documentation", "url": "https://example.com/skills/api-docs.md"},
]
```

### 9. Async
```python
from inferencesh import async_inference
import asyncio

async def main():
    client = async_inference(api_key="inf_...")
    result = await client.run({"app": "infsh/flux-1-dev", "input": {"prompt": "A galaxy"}})
    agent = client.agent("my-org/assistant@latest")
    response = await agent.send_message("Hello!")
    async for msg in agent.stream_messages():
        print(msg)

asyncio.run(main())
```

## Reference

### `client.run` fields

| Field | Type | Value |
|---|---|---|
| `app` | string | App id, `namespace/name@version` |
| `input` | dict | Matches the app schema |
| `setup` | dict | Hidden setup configuration |
| `infra` | string | `'cloud'` or `'private'` |
| `session` | string | Session id, or `"new"` |
| `session_timeout` | int | Idle timeout, 1-3600 s |

Keyword options: `wait=False` (return at once), `stream=True` (yield updates).

### Core apps for agents

| App | Ref |
|---|---|
| Claude Sonnet 5.5 | `anthropic/claude-sonnet-5-5@latest` |
| Claude Haiku 5.5 | `anthropic/claude-haiku-5-5@latest` |
| GPT-6.1 Sol | `openai/gpt-6-1-sol@latest` |
| GPT-6 Luna | `openai/gpt-6-luna@latest` |

### Tool builder

| Builder | Runs | Extra methods |
|---|---|---|
| `tool(name)` | In your code | `.display()`, `.require_approval()` |
| `app_tool(name, "infsh/flux-1-dev@latest")` | An inference.sh app | `.input({"num_inference_steps": 20})`, `.require_approval()` |
| `agent_tool(name, "my-org/researcher@v1")` | A sub-agent | - |
| `webhook_tool(name, "https://hooks.slack.com/...")` | An external URL | `.secret("SLACK_SECRET")` |
| `internal_tools()` | Built-ins | `.plan()`, `.memory()`, `.web_search(True)`, `.code_execution(True)`, `.image_generation({"enabled": True, "app_ref": "pruna/flux-dev@latest"})` |

All builders use `.describe()`, `.param(name, type)`, `.build()`. Pass `internal_tools().build()` as `"internal_tools"`.

Parameter types (import from `inferencesh`): `string`, `number`, `integer`, `boolean`, `enum_of(["low", "medium", "high"], desc)`, `array(string("Tag"), desc)`, `obj({...}, desc)`, `optional(type)`.

## Errors

```python
from inferencesh import RequirementsNotMetException

try:
    result = client.run({"app": "my-app", "input": {...}})
except RequirementsNotMetException as e:
    for err in e.errors:
        print(f"  - {err['type']}: {err['key']}")
except RuntimeError as e:
    print(f"Error: {e}")
```

| Symptom | Cause | Action |
|---|---|---|
| `RequirementsNotMetException` | App requirements missing | Read `e.errors` (`type`, `key`) and supply them |
| `RuntimeError` | Task or API failure | Read the message |

## Reference files

| File | Content |
|---|---|
| [references/agent-patterns.md](references/agent-patterns.md) | Multi-agent, RAG, human-in-the-loop |
| [references/tool-builder.md](references/tool-builder.md) | Full tool builder API |
| [references/streaming.md](references/streaming.md) | Progress updates, SSE |
| [references/files.md](references/files.md) | Upload, download, manage files |
| [references/sessions.md](references/sessions.md) | Stateful runs, warm workers |
| [references/async-patterns.md](references/async-patterns.md) | Parallel runs, async/await |

Docs: https://inference.sh/docs/api/sdk-python, https://inference.sh/docs/api/agent-sdk, https://inference.sh/docs/api/infsh-cli (tool builder), https://inference.sh/docs/api/authentication, https://inference.sh/docs/api/sdk/streaming, https://inference.sh/docs/api/sdk/files

## Related skills

```bash
npx skills add spirit-sh/superpowers@inference-javascript-sdk
npx skills add spirit-sh/superpowers@inference-cli
npx skills add spirit-sh/superpowers@llm-model-guide
npx skills add spirit-sh/superpowers@ai-image-generator
```
