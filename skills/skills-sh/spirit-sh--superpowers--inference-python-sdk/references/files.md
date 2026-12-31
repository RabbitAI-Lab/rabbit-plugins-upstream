# File Handling Reference

Upload, pass, download and attach files with the Python SDK.

## Input forms

| Form | How | Upload needed |
|---|---|---|
| Local path | `"image": "/path/to/image.png"` in `input` | No, uploaded automatically |
| Remote URL | `"image": "https://example.com/image.png"` | No |
| Data URI | `f"data:image/png;base64,{b64}"` (`base64.b64encode(f.read()).decode()`) | No |
| Uploaded file | `file["uri"]` from `client.upload_file()` | Yes |

## Manual upload

`client.upload_file()` accepts a path, bytes, or an open file object. It returns a dict with `uri` (for example `inf://files/abc123`), `url` (direct access), `size`, `content_type`.

```python
from inferencesh import inference, UploadFileOptions

client = inference(api_key="inf_...")
file = client.upload_file("/path/to/document.pdf", UploadFileOptions(
    filename="custom_name.pdf",
    content_type="application/pdf",   # MIME type
    path="/documents/reports",        # storage path
    public=True,                      # publicly accessible
))
result = client.run({"app": "image-processor", "input": {"image": file["uri"]}})

with open("image.png", "rb") as f:    # bytes: f.read(); file object: f
    client.upload_file(f.read(), UploadFileOptions(filename="image.png", content_type="image/png"))
```

Several files: upload each, collect the URIs in a list, pass the list.
```python
uris = [client.upload_file(p)["uri"] for p in ["/path/to/file1.png", "/path/to/file2.png"]]
client.run({"app": "multi-file-processor", "input": {"images": uris}})
```

Detect the content type:
```python
import mimetypes
content_type, _ = mimetypes.guess_type(filepath)
client.upload_file(filepath, UploadFileOptions(content_type=content_type or "application/octet-stream"))
```

## Download results

Output file fields hold URLs. Fetch them with any HTTP client.
```python
import requests
result = client.run({"app": "infsh/flux-1-dev", "input": {"prompt": "A lantern in snow"}})
with open("output.png", "wb") as f:
    f.write(requests.get(result["output"]["image"]).content)
```

## Async

```python
import asyncio, aiohttp
from inferencesh import async_inference

async def process_files():
    client = async_inference(api_key="inf_...")
    file = await client.upload_file("/path/to/image.png")
    result = await client.run({"app": "image-processor", "input": {"image": file["uri"]}})
    async with aiohttp.ClientSession() as session:
        async with session.get(result["output"]["url"]) as resp:
            with open("output.png", "wb") as f:
                f.write(await resp.read())

asyncio.run(process_files())
```

## Agent attachments

`files` takes a list of bytes or data URIs.
```python
agent = client.agent("my-org/assistant@latest")
with open("img1.png", "rb") as f1, open("img2.png", "rb") as f2:
    agent.send_message("Compare these images", files=[f1.read(), f2.read()])
agent.send_message("Analyze this document", files=["data:application/pdf;base64,JVBERi0xLj..."])
```

## Large files (chunked upload)

Default chunk: 5 MB.
```python
import os

def upload_large_file(client, filepath, chunk_size=5*1024*1024):
    upload = client.create_multipart_upload(
        filename=os.path.basename(filepath),
        content_type="application/octet-stream",
        size=os.path.getsize(filepath))
    parts, part_number = [], 1
    with open(filepath, "rb") as f:
        while chunk := f.read(chunk_size):
            parts.append(client.upload_part(upload_id=upload["id"], part_number=part_number, data=chunk))
            part_number += 1
    return client.complete_multipart_upload(upload_id=upload["id"], parts=parts)
```

## Temporary files

Write to a `NamedTemporaryFile(suffix=".png", delete=False)`, pass its path, and delete it in `finally`:
```python
import tempfile, os
with tempfile.NamedTemporaryFile(suffix=".png", delete=False) as tmp:
    tmp.write(image_data)
try:
    client.run({"app": "image-processor", "input": {"image": tmp.name}})
finally:
    os.unlink(tmp.name)
```

## Errors

| Symptom | Cause | Action |
|---|---|---|
| `FileUploadError` with "too large" | File exceeds size limit | Use chunked upload or a smaller file |
| `FileUploadError` with "unsupported" | File type not supported | Convert the file |
| Other `FileUploadError` | Upload failed | Read the message |

```python
from inferencesh import FileUploadError
try:
    client.upload_file("/path/to/large_file.bin")
except FileUploadError as e:
    print(f"Upload failed: {e}")
```
