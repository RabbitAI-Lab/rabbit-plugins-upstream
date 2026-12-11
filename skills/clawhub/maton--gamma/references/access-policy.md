# Gamma access policy

An access policy limits which endpoints Gamma connections may call through Maton. Change it only when the user asks; see the Connections section of SKILL.md. Also at https://docs.maton.ai/gamma#permissions.

## Read-only access policy

The rules the Maton console saves when the user picks **Read** for Gamma: its 17 read-only endpoints. Endpoints Maton has found to return credentials, start jobs, or spend credits are left out; a few reads that can change state or return a secret depending on their parameters stay in, and their descriptions say how. Save them as `policy.json` and pass `--access-policy-file policy.json` to `maton connection create` or `maton connection update`; trim or extend them when the user wants narrower or wider access.

```bash
maton connection create gamma --access-policy-file policy.json
maton connection update {connection_id} --access-policy-file policy.json
```

```json
{
  "allow": [
    {"method": "GET", "path": "v1.0/agent/edits/{id}"},
    {"method": "GET", "path": "v1.0/agent/generations/{id}"},
    {"method": "GET", "path": "v1.0/gammas/{id}/analytics"},
    {"method": "GET", "path": "v1.0/gammas/{id}/analytics/cards"},
    {"method": "GET", "path": "v1.0/gammas/{id}/analytics/viewers"},
    {"method": "GET", "path": "v1.0/gammas/{id}/analytics/viewers/{id}"},
    {"method": "GET", "path": "v1.0/generations/{id}"},
    {"method": "GET", "path": "v1.0/images/{id}"},
    {"method": "GET", "path": "v1.0/exports/{id}"},
    {"method": "GET", "path": "v1.0/gammas"},
    {"method": "GET", "path": "v1.0/gammas/search"},
    {"method": "GET", "path": "v1.0/gammas/{id}"},
    {"method": "GET", "path": "v1.0/gammas/{id}/comments"},
    {"method": "GET", "path": "v1.0/templates/search"},
    {"method": "GET", "path": "v1.0/folders"},
    {"method": "GET", "path": "v1.0/me"},
    {"method": "GET", "path": "v1.0/themes"}
  ],
  "deny": []
}
```

## Endpoints

The read endpoints in this policy are listed with descriptions at https://docs.maton.ai/gamma#permissions. To narrow or widen access, change the rules above; a path is relative to the app, and `{id}` matches one path segment.
