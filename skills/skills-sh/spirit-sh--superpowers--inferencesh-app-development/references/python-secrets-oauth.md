# Python: Secrets and OAuth Credentials

## Rules

1. Write `hosts:` for each secret the app sends. The app holds a placeholder; the egress gateway adds the value for hosts the owner allowed. A vault manager can allow declared hosts before any run. Without them, each new host is asked mid-run and the deploy warns.
2. DO NOT log secret values. Use specific names (`OPENAI_API_KEY`, not `API_KEY`). Check them in `setup()` and fail early.
3. Request the minimum credential scope (`readonly` if the app only reads). Say why in `description`. Check that optional credentials exist before use.

## Secrets

Declare in `inf.yml`:
```yaml
secrets:
  - key: OPENAI_API_KEY
    description: OpenAI API key
    optional: false
    hosts: [api.openai.com]
  - key: WEBHOOK_SECRET
    description: Optional webhook secret
    optional: true
  - key: HF_TOKEN
    description: HuggingFace token for gated models
    hosts: [huggingface.co]
```

| Field | Meaning |
|---|---|
| `key` | Env variable name (secrets) or credential id (credentials) |
| `description` | Shown to users |
| `optional` | If false, the app does not run without it |
| `hosts` | Secrets only, string[]. Where the secret goes: `api.example.com`, `db.example.com:5432`, or `.example.com` for all hosts under a domain. Never `*` |

```python
import os, json
from openai import OpenAI
from huggingface_hub import snapshot_download
from google.oauth2 import service_account

class App(BaseApp):
    async def setup(self, config):
        api_key = os.environ.get("OPENAI_API_KEY")
        if not api_key:
            raise ValueError("OPENAI_API_KEY required")
        self.client = OpenAI(api_key=api_key)
        self.model_path = snapshot_download(repo_id="meta-llama/Llama-2-7b", token=os.environ.get("HF_TOKEN"))
```

## OAuth credentials

Use external services (Google Sheets, Drive) for the user.

```yaml
credentials:
  - key: google.sheets
    description: Read/write Google Sheets
    optional: false
  - key: google.drive
    description: Access to Google Drive files
    optional: true
```

Fields: see the secrets table. List valid keys: `belt app credentials list`.

| Key | Access |
|---|---|
| `google.sheets` | Read/write Sheets |
| `google.sheets.readonly` | Read-only Sheets |
| `google.drive` | Drive files |
| `google.sa` | Service account |

```python
# in setup(); OAuth token is refreshed before each run, the app gets no refresh token
self.token = os.environ["GOOGLE_OAUTH_ACCESS_TOKEN"]
self.expires_at = os.environ.get("GOOGLE_OAUTH_TOKEN_EXPIRES_AT")  # RFC 3339
sa_json = os.environ.get("GOOGLE_SA_CREDENTIALS")
if sa_json:
    self.credentials = service_account.Credentials.from_service_account_info(json.loads(sa_json))
```

| | Secrets | Credentials |
|---|---|---|
| User gives | Raw value (API key) | OAuth authorization |
| Refresh | Manual | Automatic |
| Scope control | None | Fine-grained |
| Use for | API keys | OAuth services |
