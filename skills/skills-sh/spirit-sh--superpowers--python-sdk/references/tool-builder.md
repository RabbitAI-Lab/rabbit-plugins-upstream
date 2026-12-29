# Tool Builder Reference

Build agent tools with the Python SDK.

## Parameter types

Import all from `inferencesh`.

| Type | Example |
|---|---|
| `string` | `string("The user's full name")` |
| `number` (float) | `number("Score between 0 and 1")` |
| `integer` | `integer("Number of items")` |
| `boolean` | `boolean("Whether feature is enabled")` |
| `enum_of` | `enum_of(["low", "medium", "high", "critical"], "Task priority level")` |
| `array` | `array(string("Tag name"), "List of tags")` |
| `obj` | `obj({"city": string("City name"), "zip": optional(string("ZIP code"))}, "Mailing address")` |
| `optional` | `optional(string("User's nickname"))` |

Arrays can hold objects: `array(obj({"name": string("Item name"), "qty": integer("Quantity")}), "List of items")`.

## Tool types

`tool(name)` runs in your code. `app_tool(name, app_ref)` calls an inference.sh app. `agent_tool(name, agent_ref)` delegates to another agent. `webhook_tool(name, url)` calls an external HTTP endpoint.

```python
from inferencesh import tool, app_tool, agent_tool, webhook_tool, string, integer

send_email = (tool("send_email").display("Send Email").describe("Sends an email to a recipient")
    .param("to", string("Recipient")).param("subject", string("Subject"))
    .param("body", string("Body")).param("priority", integer("Priority 1-5"), default=3)
    .require_approval().build())

generate = (app_tool("generate_image", "infsh/flux-schnell@latest")
    .describe("Generate an image from a text prompt").param("prompt", string("Image description")).build())

translate = (app_tool("translate", "infsh/translator@latest")
    .describe("Translate text between languages")
    .param("text", string("Text to translate")).param("target_lang", string("Target language code"))
    .setup({"model": "advanced", "preserve_formatting": True}).input({"source_lang": "auto"})
    .build())

researcher = (agent_tool("research", "my-org/researcher@v1").describe("Research a topic in depth")
    .param("topic", string("Topic")).param("depth", string("brief, moderate, comprehensive")).build())
coder = (agent_tool("write_code", "my-org/coder@latest").describe("Write code to solve a problem")
    .param("task", string("Task")).param("language", string("Language")).build())

slack = (webhook_tool("notify_slack", "https://hooks.slack.com/services/...").describe("Send a message to Slack")
    .param("channel", string("Channel")).param("message", string("Text")).build())
github = (webhook_tool("create_issue", "https://api.github.com/repos/org/repo/issues")
    .describe("Create a GitHub issue").secret("GITHUB_TOKEN")
    .param("title", string("Title")).param("body", string("Body")).build())
```

## Builder methods

| Method | Applies to | Effect |
|---|---|---|
| `.describe(text)` | All | Tool description |
| `.display(name)` | All | Display name |
| `.param(name, type, default=None)` | All | Add a parameter |
| `.require_approval()` | All | Human approval before execution |
| `.build()` | All | Build the tool |
| `.setup(config)` | App tools | Hidden setup configuration |
| `.input(defaults)` | App tools | Default input values |
| `.secret(name)` | Webhook tools | Stored secret for auth |

## Internal tools

| Method | Effect |
|---|---|
| `.plan()` | Task breakdown and planning |
| `.memory()` | Information storage |
| `.web_search(enabled)` | Web search on/off |
| `.code_execution(enabled)` | Code execution on/off |
| `.image_generation(config)` | Image generation config |

```python
from inferencesh import internal_tools

config = (internal_tools().plan().memory().web_search(True).code_execution(True)
    .image_generation({"enabled": True, "app_ref": "infsh/flux@latest"}).build())
```

## Handle tool calls

1. If `call.requires_approval` is true, ask the user first. If denied, submit `{"error": "Denied by user"}` and stop.
2. Dispatch on `call.name`. Read arguments from `call.args`. Unknown tool: return an error.
3. Submit the result with `agent.submit_tool_result(call.id, result)`.

```python
def handle_tool(call):
    if call.requires_approval:
        print(f"Tool: {call.name}\nArgs: {call.args}")
        if input("Approve? (y/n): ").lower() != "y":
            agent.submit_tool_result(call.id, {"error": "Denied by user"})
            return
    if call.name == "greet":
        result = f"Hello, {call.args['name']}!"
    elif call.name == "calculate":
        result = eval(call.args["expression"])
    else:
        result = {"error": f"Unknown tool: {call.name}"}
    agent.submit_tool_result(call.id, result)

agent.send_message("Greet John", on_tool_call=handle_tool)
```

Widget result (structured data for a UI widget):
```python
if call.name == "confirm_order":
    agent.submit_tool_result(call.id, {
        "action": {"type": "confirm"},
        "form_data": {"order_id": "12345", "items": ["Widget A", "Widget B"], "total": 99.99},
    })
```

## Full example

```python
from inferencesh import inference, tool, app_tool, webhook_tool, string, enum_of, internal_tools

client = inference(api_key="inf_...")

calculator = (tool("calculate").display("Calculator").describe("Perform mathematical calculations")
    .param("expression", string("Math expression to evaluate")).build())
image_gen = (app_tool("generate_image", "infsh/flux-schnell@latest").describe("Generate an image from text")
    .param("prompt", string("Image description"))
    .param("style", enum_of(["realistic", "artistic", "cartoon"], "Image style"))
    .setup({"quality": "high"}).input({"steps": 20}).require_approval().build())
slack = (webhook_tool("notify", "https://hooks.slack.com/...").describe("Send Slack notification")
    .param("message", string("Message to send")).build())

agent = client.agent({
    "core_app": {"ref": "infsh/claude-sonnet-4@latest"},
    "system_prompt": "You are a helpful assistant.",
    "tools": [calculator, image_gen, slack],
    "internal_tools": internal_tools().web_search(True).code_execution(True).build(),
    "temperature": 0.7,
})

def handle_tool(call):
    if call.name == "calculate":
        try:
            agent.submit_tool_result(call.id, {"result": eval(call.args["expression"])})
        except Exception as e:
            agent.submit_tool_result(call.id, {"error": str(e)})
    elif call.requires_approval:
        if input(f"Allow {call.name}? (y/n): ").lower() != "y":
            agent.submit_tool_result(call.id, {"error": "Denied"})
        # approved: the app or webhook tool runs itself

agent.send_message("Calculate 15% tip on $85, then notify Slack", on_tool_call=handle_tool)
```
