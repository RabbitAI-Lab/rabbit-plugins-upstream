# Node.js App Logic (inference.js)

`inference.js` holds the Zod schemas and the app class.

## Structure

```javascript
import { z } from "zod";
import { File, textMeta } from "@inferencesh/app";

export const AppSetup = z.object({          // a change re-runs setup
  modelId: z.string().default("gpt2").describe("Model to load"),
  precision: z.string().default("fp16").describe("Model precision"),
});
export const RunInput = z.object({
  prompt: z.string().describe("What to generate"),
  style: z.string().default("modern").describe("Style"),
});
export const RunOutput = z.object({ result: z.string().describe("Generated output") });

export class App {
  async setup(config) { this.model = await loadModel(config.modelId); } // validated against AppSetup, defaults filled
  async run(inputData) { return { result: "done" }; }                   // validated against RunInput
  async unload() {}                                                      // shutdown
  async onCancel() { this.cancelFlag = true; return true; }              // user cancel; MUST return fast
}
```

## Zod types

| Type | Zod |
|---|---|
| String | `z.string()` |
| Number (int or float) | `z.number()` |
| Boolean | `z.boolean()` |
| Array | `z.array(z.string())` |
| Optional (nullable) | `z.string().optional()` |
| Default value | `z.string().default("hi")` |
| Enum | `z.enum(["a", "b"])` |
| Nested object | `z.object({...})` |

## One-of inputs

For one of several inputs (for example text or a file), require one with `refine`:
```javascript
export const RunInput = z.object({
  texts: z.array(z.string()).optional().describe("Texts to process."),
  textsFile: z.any().optional().describe("File with one text per line."),
}).refine(
  (data) => data.texts || data.textsFile,
  { message: "Either texts or textsFile must be provided" }
);
```
- Zod has no `json_schema_extra`. Add `x-promoted` by post-processing the generated JSON schema (or a schema transform in inf.yml).
- `.refine()` applies the `anyOf` rule at validation time.
- The Python SDK handles `anyOf` + `x-promoted` UI better (see the Python reference).

## Files

Use `File` from `@inferencesh/app`. The engine uploads local output paths to the CDN.
```javascript
import { File } from "@inferencesh/app";
import { readFileSync, writeFileSync } from "node:fs";

async run(inputData) {
  const input = await File.from(inputData.imageUrl);   // download, local path
  const data = readFileSync(input.path);
  const outputPath = "/tmp/output.png";
  writeFileSync(outputPath, processedData);
  return { file: File.fromPath(outputPath) };
}
```
- `File.fromPath()` is sync and does not download. `toJSON()` gives `{ path, content_type, size, filename }`.
- `File.from()` is async. It downloads and caches URLs, or resolves local paths.

## Multi-function apps

Export `{PascalName}Input` and `{PascalName}Output` per method:
```javascript
export const RunInput = z.object({ name: z.string().default("World") });
export const RunOutput = z.object({ message: z.string() });
export const ReverseInput = z.object({ text: z.string() });
export const ReverseOutput = z.object({ reversedText: z.string() });

export class App {
  async run(inputData) { return { message: `Hello, ${inputData.name}!` }; }
  async reverse(inputData) { return { reversedText: inputData.text.split("").reverse().join("") }; }
}
```
- A method becomes a function if it is public (no `_` prefix), has matching schema exports, and is not a lifecycle method (`setup`, `unload`, `onCancel`, `constructor`).
- Call it with `"function": "reverse"` in the request body.
- Without `function`, `run` runs. To change it, set `default_function: greet` in `inf.yml`.
