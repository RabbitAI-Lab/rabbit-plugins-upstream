# Fish Audio access policy

An access policy limits which endpoints Fish Audio connections may call through Maton. Change it only when the user asks; see the Connections section of SKILL.md. Also at https://docs.maton.ai/fish-audio#permissions.

## Read-only access policy

The rules the Maton console saves when the user picks **Read** for Fish Audio: its 37 read-only endpoints. Endpoints Maton has found to return credentials, start jobs, or spend credits are left out; a few reads that can change state or return a secret depending on their parameters stay in, and their descriptions say how. Save them as `policy.json` and pass `--access-policy-file policy.json` to `maton connection create` or `maton connection update`; trim or extend them when the user wants narrower or wider access.

```bash
maton connection create fish-audio --access-policy-file policy.json
maton connection update {connection_id} --access-policy-file policy.json
```

```json
{
  "allow": [
    {"method": "GET", "path": "v1/agent/background-sounds"},
    {"method": "GET", "path": "v1/agent/llm-models"},
    {"method": "GET", "path": "v1/agent/sessions"},
    {"method": "GET", "path": "v1/agent/sessions/{id}"},
    {"method": "GET", "path": "v1/agent/sessions/{id}/recording"},
    {"method": "GET", "path": "v1/agent/agents/{id}/test-batches"},
    {"method": "GET", "path": "v1/agent/agents/{id}/test-batches/{id}"},
    {"method": "GET", "path": "v1/agent/agents/{id}/test-tools"},
    {"method": "GET", "path": "v1/agent/test-folders"},
    {"method": "GET", "path": "v1/agent/test-runs"},
    {"method": "GET", "path": "v1/agent/test-runs/{id}"},
    {"method": "GET", "path": "v1/agent/test-settings"},
    {"method": "GET", "path": "v1/agent/tests"},
    {"method": "GET", "path": "v1/agent/tests/{id}"},
    {"method": "GET", "path": "v1/agent/tools"},
    {"method": "GET", "path": "v1/agent/tools/{id}/agents"},
    {"method": "GET", "path": "v1/agent/agents"},
    {"method": "GET", "path": "v1/agent/agents/{id}"},
    {"method": "GET", "path": "v1/agent/agents/{id}/versions"},
    {"method": "GET", "path": "v1/agent/agents/{id}/widget"},
    {"method": "GET", "path": "v1/audit-logs"},
    {"method": "GET", "path": "v1/agent/knowledge-folders"},
    {"method": "GET", "path": "v1/agent/knowledge-sources"},
    {"method": "GET", "path": "v1/agent/knowledge-sources/{id}"},
    {"method": "GET", "path": "v1/agent/knowledge-sources/{id}/agents"},
    {"method": "GET", "path": "model"},
    {"method": "GET", "path": "model/{id}"},
    {"method": "GET", "path": "v1/agent/available-phone-numbers"},
    {"method": "GET", "path": "v1/agent/phone-numbers"},
    {"method": "GET", "path": "v1/agent/phone-numbers/{id}"},
    {"method": "GET", "path": "v1/pronunciation-dictionaries"},
    {"method": "GET", "path": "v1/pronunciation-dictionaries/{id}"},
    {"method": "GET", "path": "v1/pronunciation-dictionaries/{id}/versions"},
    {"method": "GET", "path": "v1/pronunciation-dictionaries/{id}/versions/{id}"},
    {"method": "GET", "path": "v1/pronunciation-dictionaries/{id}/versions/{id}/compare"},
    {"method": "GET", "path": "wallet/{id}/api-credit"},
    {"method": "GET", "path": "wallet/{id}/package"}
  ],
  "deny": []
}
```

## Endpoints

The read endpoints in this policy are listed with descriptions at https://docs.maton.ai/fish-audio#permissions. To narrow or widen access, change the rules above; a path is relative to the app, and `{id}` matches one path segment.
