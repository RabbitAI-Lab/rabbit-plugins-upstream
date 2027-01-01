# Agent Patterns

Agent patterns for the Python SDK. All examples start with:

```python
from inferencesh import inference, tool, app_tool, agent_tool, internal_tools, string
client = inference(api_key="inf_...")
```

## Multi-agent orchestration

Wrap sub-agents as tools. The orchestrator calls them.

```python
researcher = (agent_tool("research", "my-org/researcher@latest")
    .describe("Research a topic thoroughly").param("topic", string("Topic to research")).build())
writer = (agent_tool("write", "my-org/writer@latest")
    .describe("Write content based on research")
    .param("outline", string("Content outline")).param("research", string("Research findings")).build())

orchestrator = client.agent({
    "core_app": {"ref": "infsh/claude-sonnet-4@latest"},
    "system_prompt": "Orchestrator. 1. Gather information with the research tool. 2. Create content with the write tool.",
    "tools": [researcher, writer],
})
orchestrator.send_message("Create a blog post about AI agents")
```

## RAG (retrieval-augmented generation)

Give the agent a search app tool. Tell it to search when unsure and to cite sources.

```python
search = (app_tool("search", "tavily/search-assistant@latest")
    .describe("Search the web for current information").param("query", string("Search query")).build())

rag_agent = client.agent({
    "core_app": {"ref": "infsh/claude-sonnet-4@latest"},
    "system_prompt": "For recent events or uncertain facts, use the search tool. Always cite sources.",
    "tools": [search],
})
```

## Code execution

```python
coder = client.agent({
    "core_app": {"ref": "infsh/claude-sonnet-4@latest"},
    "system_prompt": "Python coding assistant. Write code, execute it to verify, show the output.",
    "internal_tools": internal_tools().code_execution(True).build(),
})
coder.send_message("Calculate the first 20 Fibonacci numbers")
```

## Human-in-the-loop

Mark sensitive tools with `.require_approval()`. Ask the user before execution. If the user denies, submit an error result.

```python
delete_file = (tool("delete_file").describe("Delete a file from the filesystem")
    .param("path", string("File path to delete")).require_approval().build())

def handle_tool(call):
    if call.requires_approval:
        print(f"Agent wants to: {call.name} {call.args}")
        if input("Allow? (y/n): ").lower() != "y":
            agent.submit_tool_result(call.id, {"error": "Operation denied by user"})
            return
    agent.submit_tool_result(call.id, execute_operation(call.name, call.args))

agent = client.agent({"core_app": {"ref": "infsh/claude-sonnet-4@latest"}, "tools": [delete_file]})
agent.send_message("Clean up temporary files in /tmp/myapp", on_tool_call=handle_tool)
```

## Conversation memory

Save `agent.get_chat()` to JSON. To restore, replay the user messages.

```python
import json

def save_chat(agent, path):
    with open(path, "w") as f:
        json.dump(agent.get_chat(), f)

def load_chat(agent, path):
    try:
        with open(path) as f:
            for msg in json.load(f)["messages"]:
                if msg["role"] == "user":
                    agent.send_message(msg["content"])
    except FileNotFoundError:
        pass

agent = client.agent("my-org/assistant@latest")
load_chat(agent, "conversation.json")
agent.send_message("Continue where we left off")
save_chat(agent, "conversation.json")
```

## Streaming with progress output

Write `msg["content"]` to stdout in `on_message`. Print tool start and end in `on_tool_call`.

```python
import sys

def stream_handler(msg):
    if msg.get("content"):
        sys.stdout.write(msg["content"]); sys.stdout.flush()

def tool_handler(call):
    print(f"\nUsing tool: {call.name}")
    agent.submit_tool_result(call.id, execute_tool(call.name, call.args))
    print("Tool completed")

agent.send_message("Generate a report on market trends", on_message=stream_handler, on_tool_call=tool_handler)
```

## Error recovery

Retry `RuntimeError` with exponential backoff (1 s, 2 s, ...). DO NOT retry `RequirementsNotMetException`; re-raise it.

```python
import time
from inferencesh import RequirementsNotMetException

def robust_run(config, max_retries=3):
    for attempt in range(max_retries):
        try:
            return client.run(config)
        except RequirementsNotMetException as e:
            print(f"Missing requirements: {e.errors}")
            raise
        except RuntimeError:
            if attempt == max_retries - 1:
                raise
            time.sleep(2 ** attempt)

robust_run({"app": "infsh/flux-1-dev", "input": {"prompt": "A misty valley"}})
```

## Batch processing

Run items in parallel with the async client. Limit concurrency with a semaphore (example: max 5).

```python
import asyncio
from inferencesh import async_inference

async def process_batch(items):
    client = async_inference(api_key="inf_...")
    sem = asyncio.Semaphore(5)

    async def one(item):
        async with sem:
            return await client.run({"app": "infsh/flux-1-dev", "input": {"prompt": item}})

    return await asyncio.gather(*[one(i) for i in items])

results = asyncio.run(process_batch(["A mountain sunrise", "A city at night", "A forest path"]))
```
