# Mem0 access policy

An access policy limits which endpoints Mem0 connections may call through Maton. Change it only when the user asks; see the Connections section of SKILL.md. Also at https://docs.maton.ai/mem0#permissions.

## Read-only access policy

The rules the Maton console saves when the user picks **Read** for Mem0: its 36 read-only endpoints. Endpoints Maton has found to return credentials, start jobs, or spend credits are left out; a few reads that can change state or return a secret depending on their parameters stay in, and their descriptions say how. Save them as `policy.json` and pass `--access-policy-file policy.json` to `maton connection create` or `maton connection update`; trim or extend them when the user wants narrower or wider access.

```bash
maton connection create mem0 --access-policy-file policy.json
maton connection update {connection_id} --access-policy-file policy.json
```

```json
{
  "allow": [
    {"method": "GET", "path": "api/v1/orgs/organizations/"},
    {"method": "GET", "path": "api/v1/orgs/organizations/{id}/"},
    {"method": "GET", "path": "api/v1/orgs/organizations/{id}/members/"},
    {"method": "GET", "path": "api/v1/orgs/organizations/{id}/projects/"},
    {"method": "GET", "path": "api/v1/orgs/organizations/{id}/projects/{id}/"},
    {"method": "GET", "path": "api/v1/orgs/organizations/{id}/projects/{id}/dream/activity/"},
    {"method": "GET", "path": "api/v1/orgs/organizations/{id}/projects/{id}/dream/config/"},
    {"method": "GET", "path": "api/v1/orgs/organizations/{id}/projects/{id}/dream/memory/{id}/sources/"},
    {"method": "POST", "path": "api/v1/orgs/organizations/{id}/projects/{id}/dream/preview/"},
    {"method": "GET", "path": "api/v1/orgs/organizations/{id}/projects/{id}/dream/runs/"},
    {"method": "GET", "path": "api/v1/orgs/organizations/{id}/projects/{id}/dream/runs/{id}/memories/"},
    {"method": "GET", "path": "api/v1/orgs/organizations/{id}/projects/{id}/dream/stats/"},
    {"method": "GET", "path": "api/v1/orgs/organizations/{id}/projects/{id}/members/"},
    {"method": "GET", "path": "api/v1/webhooks/projects/{id}/"},
    {"method": "GET", "path": "v1/entities/"},
    {"method": "GET", "path": "v1/entities/filters/"},
    {"method": "GET", "path": "v1/event/{id}/"},
    {"method": "GET", "path": "v1/events/"},
    {"method": "POST", "path": "v1/exports/get/"},
    {"method": "GET", "path": "v1/memories/"},
    {"method": "GET", "path": "v1/memories/events/"},
    {"method": "POST", "path": "v1/memories/search/"},
    {"method": "GET", "path": "v1/memories/{id}/"},
    {"method": "GET", "path": "v1/memories/{id}/history/"},
    {"method": "GET", "path": "v1/memories/{id}/{id}/"},
    {"method": "GET", "path": "v1/ping/"},
    {"method": "GET", "path": "v1/stats/"},
    {"method": "POST", "path": "v1/summary/"},
    {"method": "GET", "path": "v2/entities/{id}/{id}/"},
    {"method": "GET", "path": "v2/entities/{id}/{id}/profile/"},
    {"method": "POST", "path": "v2/memories/"},
    {"method": "POST", "path": "v2/memories/search/"},
    {"method": "GET", "path": "v2/profiles/jobs/{id}/"},
    {"method": "GET", "path": "v2/profiles/settings/"},
    {"method": "POST", "path": "v3/memories/"},
    {"method": "POST", "path": "v3/memories/search/"}
  ],
  "deny": []
}
```

## Endpoints

The read endpoints in this policy are listed with descriptions at https://docs.maton.ai/mem0#permissions. To narrow or widen access, change the rules above; a path is relative to the app, and `{id}` matches one path segment.
