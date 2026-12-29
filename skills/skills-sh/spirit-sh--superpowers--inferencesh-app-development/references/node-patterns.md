# Node.js: Debugging, Optimization, Cancellation

## Errors

| Symptom | Action |
|---|---|
| `ERR_MODULE_NOT_FOUND` | Set `"type": "module"` in `package.json`. Write file extensions in imports: `import { helper } from "./helper.js";` (ESM needs `.js`). List all dependencies in `package.json`, for example `"@inferencesh/app": "^0.1.2"`, `"zod": "^3.23.0"` |
| "Cannot use import statement outside a module" | Add `"type": "module"` to `package.json` |
| Heap out of memory | Increase `resources.ram` in inf.yml (for example `8`). Stream large data. Drop references so GC can collect |
| Memory leak | Clear large temporary data after each request |
| Wrong paths | Use `path.join` (`join("models", "config", "settings.json")` from `node:path`), not string concatenation |
| Version conflicts | Pin exact versions in `package.json`, for example `"sharp": "0.33.2"` |
| Native module fails (`sharp`, `canvas`) | Add the system library to `packages.txt`, for example `libvips-dev` |
| Need more detail | `console.log` in `setup()` and `run()`. `console.error` goes to stderr, which goes to the kernel logs |

Temp output files: write under `tmpdir()`, return with `File.fromPath()`:
```javascript
import { File } from "@inferencesh/app";
import { writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const outputPath = join(tmpdir(), "result.txt");
writeFileSync(outputPath, "output data");
return { file: File.fromPath(outputPath) };
```

## Performance

Stream progress for long work with an async generator. The user sees results at once:
```javascript
async *run(inputData) {
  for (const chunk of inputData.items) {
    const result = await this.processChunk(chunk);
    yield { partial: result, progress: chunk.index / inputData.items.length };
  }
}
```

Stream large files. DO NOT load them fully into memory:
```javascript
import { createReadStream, createWriteStream } from "node:fs";
import { pipeline } from "node:stream/promises";

const input = createReadStream(inputData.file.path);
const output = createWriteStream("/tmp/result.bin");
await pipeline(input, transformStream, output);
return { file: File.fromPath("/tmp/result.bin") };
```

Free memory after a request: set large buffers to `null` (`this.tempBuffer = null;`). If Node runs with `--expose-gc`, call `if (global.gc) global.gc();`.

Errors: log, then throw a clear error:
```javascript
try {
  return { result: await this.process(inputData) };
} catch (e) {
  console.error(`Processing failed: ${e.message}`);
  throw new Error(`Failed to process: ${e.message}`);
}
```

Run independent items in parallel:
```javascript
const results = await Promise.all(inputData.items.map((item) => this.processItem(item)));
return { results };
```

Before deploy, check: imports resolve; `setup()` initializes resources; `run()` handles a test input; no hardcoded file paths; large data is streamed.

## Cancellation

```javascript
export class App {
  constructor() { this.cancelFlag = false; }

  async onCancel() {
    this.cancelFlag = true;
    return true;
  }

  async *run(inputData) {
    this.cancelFlag = false;
    for (let i = 0; i < 100; i++) {
      if (this.cancelFlag) break;
      yield await this.heavyComputation(i);
    }
  }
}
```

The kernel also sets `this.context.cancelRequested`:
```javascript
if (this.context.cancelRequested) {
  yield { result: `Cancelled at step ${i}`, is_final: true };
  return;
}
```

1. Check the flag at the start of each loop iteration.
2. Before exit, close connections, delete temp files, free resources.
3. Keep `onCancel` fast. Only set a flag or signal an event.
4. If the app does not respond to `onCancel` within the timeout (default 30 s), it is killed.
