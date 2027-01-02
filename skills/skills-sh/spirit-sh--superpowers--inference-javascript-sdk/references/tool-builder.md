# Tool Builder Reference

Define agent tools with the `@inferencesh/sdk` builder functions.

## Parameter types

| Function | Type | Example |
|---|---|---|
| `string(desc)` | String | `string('Full name of the user')` |
| `number(desc)` | Float | `number('Score from 0 to 1')` |
| `integer(desc)` | Integer | `integer('Item count')` |
| `boolean(desc)` | Boolean | `boolean('Feature on or off')` |
| `enumOf(values, desc)` | One of a list | `enumOf(['low', 'medium', 'high', 'critical'], 'Priority')` |
| `array(item, desc)` | List | `array(string('Tag'), 'Tags')` |
| `obj(fields, desc)` | Object | see below |
| `optional(type)` | Not required | `optional(string('Nickname'))` |

```typescript
import { array, obj, string, integer, optional } from '@inferencesh/sdk';

const items = array(obj({ name: string('Item name'), qty: integer('Quantity') }), 'Line items');
const address = obj({
  street: string('Street'), city: string('City'), state: string('State code'),
  zip: optional(string('ZIP code'))
}, 'Mailing address');
```

## Tool types

| Builder | Runs | Import |
|---|---|---|
| `tool(name)` | In your code (client tool) | `tool` |
| `appTool(name, appRef)` | An inference.sh app | `appTool` |
| `agentTool(name, agentRef)` | Another agent | `agentTool` |
| `webhookTool(name, url)` | An external HTTP endpoint | `webhookTool` |

```typescript
import { tool, appTool, agentTool, webhookTool, string, integer } from '@inferencesh/sdk';

// Client tool. Third argument of .param() is the default value.
const sendEmail = tool('send_email')
  .display('Send Email')
  .describe('Sends an email')
  .param('to', string('Recipient address'))
  .param('subject', string('Subject'))
  .param('body', string('Body'))
  .param('priority', integer('Priority 1-5'), 3)
  .requireApproval()
  .build();

// App tool with hidden setup and default input
const translate = appTool('translate', 'infsh/translator@latest')
  .describe('Translate text')
  .param('text', string('Source text'))
  .param('targetLang', string('Target language code'))
  .setup({ model: 'advanced', preserveFormatting: true })
  .input({ sourceLang: 'auto' })
  .build();
const generate = appTool('generate_image', 'infsh/flux-schnell@latest')
  .describe('Generate an image from a prompt')
  .param('prompt', string('Image description'))
  .build();

// Agent tools
const researcher = agentTool('research', 'my-org/researcher@v1')
  .describe('Research a topic')
  .param('topic', string('Topic'))
  .param('depth', string('brief, moderate, comprehensive'))
  .build();
const coder = agentTool('write_code', 'my-org/coder@latest')
  .param('task', string('Coding task'))
  .param('language', string('Programming language'))
  .build();

// Webhook tools. .secret() uses a stored secret for auth.
const slack = webhookTool('notify_slack', 'https://hooks.slack.com/services/...')
  .param('channel', string('Channel name'))
  .param('message', string('Message text'))
  .build();
const github = webhookTool('create_issue', 'https://api.github.com/repos/org/repo/issues')
  .describe('Create a GitHub issue')
  .secret('GITHUB_TOKEN')
  .param('title', string('Issue title'))
  .param('body', string('Issue body'))
  .build();
```

## Builder methods

| Method | Applies to | Effect |
|---|---|---|
| `.describe(text)` | All | Set the description |
| `.display(name)` | All | Set the display name |
| `.param(name, type, default?)` | All | Add a parameter |
| `.requireApproval()` | All | Require human approval |
| `.build()` | All | Build the tool |
| `.setup(config)` | App tool | Hidden setup configuration |
| `.input(defaults)` | App tool | Default input values |
| `.secret(name)` | Webhook tool | Use a stored secret for auth |

## Internal tools

```typescript
import { internalTools } from '@inferencesh/sdk';

const config = internalTools()
  .plan()
  .memory()
  .webSearch(true)
  .codeExecution(true)
  .imageGeneration({ enabled: true, appRef: 'infsh/flux@latest' })
  .build();
```

| Method | Effect |
|---|---|
| `.plan()` | Task breakdown and planning |
| `.memory()` | Information storage |
| `.webSearch(enabled)` | Web search on or off |
| `.codeExecution(enabled)` | Code execution on or off |
| `.imageGeneration(config)` | Image generation settings |

## Handle tool calls

1. Pass `onToolCall` to `agent.sendMessage`.
2. Dispatch on `call.name`. Read arguments from `call.args`.
3. Send the result with `agent.submitToolResult(call.id, result)`.
4. If the tool is unknown, submit `{ error: ... }`.
5. If `call.requiresApproval` is true, ask the user first. If the user refuses, submit `{ error: 'Denied by user' }` and stop.

```typescript
import * as readline from 'readline';

async function promptUser(question: string): Promise<boolean> {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  return new Promise(resolve => rl.question(question, a => { rl.close(); resolve(a.toLowerCase() === 'y'); }));
}

await agent.sendMessage('Clean the temp folder', {
  onToolCall: async (call) => {
    if (call.requiresApproval) {
      console.log(`Tool: ${call.name}`, JSON.stringify(call.args));
      if (!(await promptUser('Approve? (y/n): '))) {
        agent.submitToolResult(call.id, { error: 'Denied by user' });
        return;
      }
    }
    if (call.name === 'greet') agent.submitToolResult(call.id, `Hello, ${call.args.name}!`);
    else agent.submitToolResult(call.id, await executeTool(call.name, call.args));
  }
});
```

App tools and webhook tools run automatically after approval. Only client tools need your code to produce a result.

### Widget results

To render a UI widget, submit `action` and `formData`:
```typescript
agent.submitToolResult(call.id, {
  action: { type: 'confirm' },
  formData: { orderId: '12345', items: ['Widget A', 'Widget B'], total: 99.99 }
});
```

## Types

```typescript
import type { AgentTool, ToolCall, ToolResult, ParamType } from '@inferencesh/sdk';

const typedTool: AgentTool = tool('my_tool').describe('Typed tool').param('input', string('Input')).build();
function handleToolCall(call: ToolCall): ToolResult { return { success: true, data: call.args }; }
```

## Full agent example

```typescript
const client = inference({ apiKey: 'inf_...' });

const imageGen = appTool('generate_image', 'infsh/flux-schnell@latest')
  .param('prompt', string('Image description'))
  .param('style', enumOf(['realistic', 'artistic', 'cartoon'], 'Image style'))
  .setup({ quality: 'high' })
  .input({ steps: 20 })
  .requireApproval()
  .build();

const slack = webhookTool('notify', 'https://hooks.slack.com/...').param('message', string('Message')).build();

const agent = client.agent({
  core_app: { ref: 'infsh/claude-sonnet-4@latest' },
  system_prompt: 'You are an assistant with several tools.',
  tools: [calculator, imageGen, slack],
  internal_tools: internalTools().webSearch(true).codeExecution(true).build(),
  temperature: 0.7
});
```

## Browser tools

Rules for browser code:
1. DO NOT put API keys in browser tool definitions.
2. Point a `webhookTool` at your own server route. Keep secrets on the server.

```typescript
const apiTool = webhookTool('call_api', '/api/my-endpoint')
  .describe('Call server-side API')
  .param('data', obj({ action: string('Action'), payload: optional(string('Payload')) }))
  .build();

// app/api/my-endpoint/route.ts
export async function POST(req: Request) {
  const { data } = await req.json();
  const result = await fetch(process.env.EXTERNAL_API_URL, {
    headers: { Authorization: `Bearer ${process.env.API_SECRET}` },
    body: JSON.stringify(data)
  });
  return Response.json(await result.json());
}
```
