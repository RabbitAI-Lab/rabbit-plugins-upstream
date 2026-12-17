# Figma access policy

An access policy limits which endpoints Figma connections may call through Maton. Change it only when the user asks; see the Connections section of SKILL.md. Also at https://docs.maton.ai/figma#permissions.

## Read-only access policy

The rules the Maton console saves when the user picks **Read** for Figma: its 31 read-only endpoints. Endpoints Maton has found to return credentials, start jobs, or spend credits are left out; a few reads that can change state or return a secret depending on their parameters stay in, and their descriptions say how. Save them as `policy.json` and pass `--access-policy-file policy.json` to `maton connection create` or `maton connection update`; trim or extend them when the user wants narrower or wider access.

```bash
maton connection create figma --access-policy-file policy.json
maton connection update {connection_id} --access-policy-file policy.json
```

```json
{
  "allow": [
    {"method": "GET", "path": "v1/activity_logs"},
    {"method": "GET", "path": "v1/ai_usage/daily"},
    {"method": "GET", "path": "v1/analytics/libraries/{id}/component/actions"},
    {"method": "GET", "path": "v1/analytics/libraries/{id}/component/usages"},
    {"method": "GET", "path": "v1/analytics/libraries/{id}/style/actions"},
    {"method": "GET", "path": "v1/analytics/libraries/{id}/style/usages"},
    {"method": "GET", "path": "v1/analytics/libraries/{id}/variable/actions"},
    {"method": "GET", "path": "v1/analytics/libraries/{id}/variable/usages"},
    {"method": "GET", "path": "v1/files/{id}/comments"},
    {"method": "GET", "path": "v1/files/{id}/comments/{id}/reactions"},
    {"method": "GET", "path": "v1/component_sets/{id}"},
    {"method": "GET", "path": "v1/files/{id}/component_sets"},
    {"method": "GET", "path": "v1/teams/{id}/component_sets"},
    {"method": "GET", "path": "v1/components/{id}"},
    {"method": "GET", "path": "v1/files/{id}/components"},
    {"method": "GET", "path": "v1/teams/{id}/components"},
    {"method": "GET", "path": "v1/files/{id}/dev_resources"},
    {"method": "POST", "path": "v1/developer_logs"},
    {"method": "GET", "path": "v1/files/{id}"},
    {"method": "GET", "path": "v1/files/{id}/images"},
    {"method": "GET", "path": "v1/files/{id}/meta"},
    {"method": "GET", "path": "v1/files/{id}/nodes"},
    {"method": "GET", "path": "v1/images/{id}"},
    {"method": "GET", "path": "v1/oembed"},
    {"method": "GET", "path": "v1/payments"},
    {"method": "GET", "path": "v1/files/{id}/styles"},
    {"method": "GET", "path": "v1/styles/{id}"},
    {"method": "GET", "path": "v1/teams/{id}/styles"},
    {"method": "GET", "path": "v1/teams/{id}"},
    {"method": "GET", "path": "v1/me"},
    {"method": "GET", "path": "v1/files/{id}/versions"}
  ],
  "deny": []
}
```

## Endpoints

The read endpoints in this policy are listed with descriptions at https://docs.maton.ai/figma#permissions. To narrow or widen access, change the rules above; a path is relative to the app, and `{id}` matches one path segment.
