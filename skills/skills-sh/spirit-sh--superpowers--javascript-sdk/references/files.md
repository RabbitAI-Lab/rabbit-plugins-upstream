# File Handling Reference

Upload, pass, download and attach files with `@inferencesh/sdk`.

## Input sources

| Source | Environment | How to pass |
|---|---|---|
| Local path | Node.js | Put the path in `input`. The SDK uploads it automatically. |
| Remote URL | Any | Put the URL in `input`. No upload. |
| Data URI (base64) | Any | `input: { image: 'data:image/png;base64,...' }` |
| Buffer | Node.js | `client.uploadFile(buffer, { filename, contentType })` |
| Stream | Node.js | `client.uploadFile(stream, { filename, contentType, size })` |
| Blob | Browser | `client.uploadFile(blob, { filename, contentType })` |
| File object | Browser | `client.uploadFile(file)` |

```typescript
const client = inference({ apiKey: 'inf_...' });

await client.run({ app: 'image-processor', input: { image: '/path/to/image.png' } });       // auto upload
await client.run({ app: 'image-processor', input: { image: 'https://example.com/image.png' } }); // URL

const b64 = readFileSync('image.png').toString('base64');
await client.run({ app: 'processor', input: { image: `data:image/png;base64,${b64}` } });
```

## Manual upload

```typescript
const file = await client.uploadFile('/path/to/report.pdf', {
  filename: 'custom_name.pdf',     // stored name
  contentType: 'application/pdf',  // MIME type
  path: '/documents/reports',      // storage path
  public: true                     // public access
});
await client.run({ app: 'image-processor', input: { image: file.uri } });
```

Upload result fields:

| Field | Value |
|---|---|
| `uri` | `inf://files/abc123`. Pass this to apps. |
| `url` | Direct access URL |
| `size` | Bytes |
| `contentType` | MIME type |

Several files in parallel:
```typescript
const files = await Promise.all([client.uploadFile('/path/to/a.png'), client.uploadFile('/path/to/b.png')]);
await client.run({ app: 'multi-file-processor', input: { images: files.map(f => f.uri) } });
```

Large file as a stream:
```typescript
import { createReadStream } from 'fs';
import { stat } from 'fs/promises';

const stats = await stat(filepath);
const file = await client.uploadFile(createReadStream(filepath), {
  filename: filepath.split('/').pop(),
  contentType: 'application/octet-stream',
  size: stats.size
});
```

## Browser uploads

In the browser, create the client with `proxyUrl`, not an API key.

```typescript
const client = inference({ proxyUrl: '/api/inference/proxy' });

// File input
const input = document.querySelector<HTMLInputElement>('input[type="file"]');
input.addEventListener('change', async () => {
  const file = input.files?.[0];
  if (file) console.log((await client.uploadFile(file)).uri);
});

// Canvas
document.querySelector('canvas').toBlob(async (blob) => {
  if (blob) await client.uploadFile(blob, { filename: 'canvas.png', contentType: 'image/png' });
});
```

React file input and drop zone:
```typescript
function FileUploader() {
  const [uploading, setUploading] = useState(false);
  async function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try { console.log((await client.uploadFile(file)).uri); } finally { setUploading(false); }
  }
  return <div><input type="file" onChange={handleFile} disabled={uploading} />{uploading && <span>Uploading...</span>}</div>;
}

function DropZone() {
  async function handleDrop(e: React.DragEvent) {
    e.preventDefault();
    for (const file of Array.from(e.dataTransfer.files)) console.log(file.name, (await client.uploadFile(file)).uri);
  }
  return <div onDrop={handleDrop} onDragOver={(e) => e.preventDefault()} style={{ border: '2px dashed #ccc', padding: 20 }}>Drop files here</div>;
}
```

Upload hook with progress (`onProgress` option):
```typescript
function useFileUpload() {
  const [state, setState] = useState({ uploading: false, progress: 0, error: null as string | null, file: null as any });
  const upload = useCallback(async (file: File) => {
    setState({ uploading: true, progress: 0, error: null, file: null });
    try {
      const uploaded = await client.uploadFile(file, { onProgress: (progress) => setState(p => ({ ...p, progress })) });
      setState({ uploading: false, progress: 100, error: null, file: uploaded });
      return uploaded;
    } catch (e: any) {
      setState(p => ({ ...p, uploading: false, error: e.message }));
      throw e;
    }
  }, []);
  return { ...state, upload };
}
```

## Download results

The output holds a URL to the generated file.
```typescript
const result = await client.run({ app: 'infsh/flux-schnell', input: { prompt: 'A pier in fog' } });

// Node.js
const res = await fetch(result.output.image);
writeFileSync('output.png', Buffer.from(await res.arrayBuffer()));

// Browser
const link = document.createElement('a');
link.href = result.output.image;
link.download = 'generated.png';
link.click();
```

## Agent attachments

Pass `files` to `agent.sendMessage`. Each item can be a Buffer, a browser File or Blob, or a data URI.
```typescript
const agent = client.agent('my-org/assistant@latest');
await agent.sendMessage('What is in this image?', { files: [readFileSync('image.png')] });
await agent.sendMessage('Describe this image', { files: [input.files[0]] });
await agent.sendMessage('Analyze this document', { files: ['data:application/pdf;base64,JVBERi0xLj...'] });
await agent.sendMessage('Compare these images', {
  files: [await fetch('image1.png').then(r => r.blob()), await fetch('image2.png').then(r => r.blob())]
});
```

## Content type from extension

```typescript
function getContentType(filename: string): string {
  const types: Record<string, string> = {
    png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp',
    pdf: 'application/pdf', mp4: 'video/mp4', mp3: 'audio/mpeg', wav: 'audio/wav'
  };
  return types[filename.split('.').pop()?.toLowerCase() || ''] || 'application/octet-stream';
}
const uploadWithAutoType = (path: string) =>
  client.uploadFile(path, { contentType: getContentType(path.split('/').pop() || 'file') });
```

## Errors

| Symptom | Cause | Action |
|---|---|---|
| `FileUploadError`, message has `too large` | File exceeds size limit | Use a smaller file |
| `FileUploadError`, message has `unsupported` | File type not supported | Convert the file |
| Other `FileUploadError` | Upload failed | Read `e.message` |
