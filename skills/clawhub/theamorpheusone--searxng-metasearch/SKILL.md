---
name: searxng-metasearch
version: 0.1.0
description: Self-hosted key-free web search (SearXNG) behind OpenClaw's web_search tool. Zero API keys, zero cost, runs as a rootless systemd user service.
homepage: https://github.com/searxng/searxng
metadata: {"openclaw":{"category":"search","requires":["python3","git"],"provides":["web_search"]}}
---

# SearXNG Metasearch for OpenClaw

Give OpenClaw a free, unlimited, key-free `web_search` via a self-hosted SearXNG instance. No API keys to rotate, no rate-limit tiers, no bill. Built from a verified setup on a rootless arm64 Linux gateway (no sudo, no Docker).

> Built on the `rootless-service-setup` patterns (verified 2026-12).

## Why

- **Zero keys:** SearXNG is a metasearch aggregator — it queries public engines for you. No signup, no billing.
- **Rootless:** no root, no apt, no Docker. Source build + Python venv + systemd user unit. Works on a Pi.
- **Persistent:** systemd *user* service with `linger` survives reboots without root.
- **Native fit:** the `@openclaw/searxng-plugin` wires it straight into OpenClaw's `web_search` tool, so any agent/subagent gets live search.

## When to use

- Host has no root / no Docker but agents need web search.
- You want a free primary search provider and a key-based provider (Brave, etc.) only as backup.

## Setup (rootless)

### 1. Build from source

```bash
git clone https://github.com/searxng/searxng /openclaw/team/searxng-src
python3 -m venv /openclaw/team/searxng-venv
/openclaw/team/searxng-venv/bin/pip install -r /openclaw/team/searxng-src/requirements.txt
```

### 2. Generate a secret (avoids redaction-mangling)

```bash
python3 - <<'EOF'
import secrets
print(secrets.token_hex(32))
EOF
```

Copy the output; you'll put it in `SEARXNG_SECRET`. (Do NOT inline `$(openssl rand ...)` — file tools may redact it.)

### 3. Write the systemd user unit

`searxng.service` (copy to `~/.config/systemd/user/`):

```ini
[Unit]
Description=SearXNG metasearch for OpenClaw web_search (self-hosted, key-free)
After=network-online.target
Wants=network-online.target

[Service]
Type=simple
WorkingDirectory=/openclaw/team/searxng-src
ExecStart=/openclaw/team/searxng-venv/bin/python -m searx.webapp
Environment=SEARXNG_PORT=8888
Environment=SEARXNG_BIND_ADDRESS=127.0.0.1
Environment=SEARXNG_SECRET=<your-generated-secret>
Restart=on-failure
RestartSec=5

[Install]
WantedBy=default.target
```

Enable linger (no root needed) and start:

```bash
loginctl enable-linger $USER
systemctl --user daemon-reload
systemctl --user enable --now searxng.service
```

### 3b. Verify it actually serves (not just HTTP 200)

```bash
curl -s "http://127.0.0.1:8888/search?q=test&format=json" | head -c 200
```

You should see JSON with a `results` array. Check the body, not the status code.

> Tip: run the service in the foreground once before installing the unit, so a misconfigured unit won't restart-loop silently.

### 4. Wire into OpenClaw

```bash
openclaw plugins install @openclaw/searxng-plugin
openclaw config set tools.web.search.provider searxng
# point the plugin at the local instance:
openclaw config set tools.web.search.searxng.baseUrl http://127.0.0.1:8888
openclaw mcp reload   # or restart the gateway as your setup requires
```

Confirm with `openclaw config get tools.web.search`.

## Caveats

- **Reboot persistence** depends on `linger` being on. Verify: `loginctl show-user $USER | grep linger=yes`.
- **`SEARXNG_BIND_ADDRESS=127.0.0.1`** keeps it local-only. Don't bind 0.0.0.0 unless you mean it.
- Some upstream Docker repos go deprecated; source install is the durable path.
- Occasional `ResultContainer` warnings in the log are cosmetic upstream noise; a non-empty JSON `results` array is the health signal.

## Safety

- Loopback-only. No public exposure. No API key to leak. The only secret is `SEARXNG_SECRET`, which guards the local instance — keep it out of anything shared.
