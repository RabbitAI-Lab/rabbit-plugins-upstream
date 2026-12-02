# Vapi access policy

An access policy limits which endpoints Vapi connections may call through Maton. Change it only when the user asks; see the Connections section of SKILL.md. Also at https://docs.maton.ai/vapi#permissions.

## Read-only access policy

The rules the Maton console saves when the user picks **Read** for Vapi: its 59 read-only endpoints. Endpoints Maton has found to return credentials, start jobs, or spend credits are left out; a few reads that can change state or return a secret depending on their parameters stay in, and their descriptions say how. Save them as `policy.json` and pass `--access-policy-file policy.json` to `maton connection create` or `maton connection update`; trim or extend them when the user wants narrower or wider access.

```bash
maton connection create vapi --access-policy-file policy.json
maton connection update {connection_id} --access-policy-file policy.json
```

```json
{
  "allow": [
    {"method": "POST", "path": "analytics"},
    {"method": "GET", "path": "assistant"},
    {"method": "GET", "path": "assistant/{id}"},
    {"method": "GET", "path": "reporting/board"},
    {"method": "GET", "path": "reporting/board/default/metrics-overview"},
    {"method": "GET", "path": "reporting/board/{id}"},
    {"method": "GET", "path": "call/{id}/assistant-recording"},
    {"method": "GET", "path": "call/{id}/call-logs"},
    {"method": "GET", "path": "call/{id}/customer-recording"},
    {"method": "GET", "path": "call/{id}/mono-recording"},
    {"method": "GET", "path": "call/{id}/pcap"},
    {"method": "GET", "path": "call/{id}/stereo-recording"},
    {"method": "GET", "path": "call/{id}/video-recording"},
    {"method": "GET", "path": "campaign"},
    {"method": "GET", "path": "campaign/{id}"},
    {"method": "GET", "path": "v2/campaign"},
    {"method": "GET", "path": "v2/campaign/{id}"},
    {"method": "GET", "path": "v2/campaign/{id}/contacts"},
    {"method": "GET", "path": "chat"},
    {"method": "GET", "path": "chat/{id}"},
    {"method": "GET", "path": "eval"},
    {"method": "GET", "path": "eval/run"},
    {"method": "GET", "path": "eval/run/{id}"},
    {"method": "GET", "path": "eval/{id}"},
    {"method": "GET", "path": "file"},
    {"method": "GET", "path": "file/{id}"},
    {"method": "GET", "path": "reporting/insight"},
    {"method": "POST", "path": "reporting/insight/preview"},
    {"method": "GET", "path": "reporting/insight/{id}"},
    {"method": "GET", "path": "v2/knowledge-base"},
    {"method": "GET", "path": "v2/knowledge-base/{id}"},
    {"method": "GET", "path": "v2/knowledge-base/{id}/file"},
    {"method": "GET", "path": "observability/scorecard"},
    {"method": "GET", "path": "observability/scorecard/{id}"},
    {"method": "GET", "path": "provider/{id}/{id}"},
    {"method": "GET", "path": "provider/{id}/{id}/{id}"},
    {"method": "GET", "path": "eval/simulation/personality"},
    {"method": "GET", "path": "eval/simulation/personality/{id}"},
    {"method": "GET", "path": "eval/simulation/run"},
    {"method": "GET", "path": "eval/simulation/run/{id}"},
    {"method": "GET", "path": "eval/simulation/run/{id}/item"},
    {"method": "GET", "path": "eval/simulation/run/{id}/item/{id}"},
    {"method": "GET", "path": "eval/simulation/scenario"},
    {"method": "GET", "path": "eval/simulation/scenario/{id}"},
    {"method": "GET", "path": "eval/simulation/suite"},
    {"method": "GET", "path": "eval/simulation/suite/{id}"},
    {"method": "GET", "path": "eval/simulation"},
    {"method": "GET", "path": "eval/simulation/concurrency"},
    {"method": "GET", "path": "eval/simulation/{id}"},
    {"method": "GET", "path": "squad"},
    {"method": "GET", "path": "squad/{id}"},
    {"method": "GET", "path": "structured-output"},
    {"method": "GET", "path": "structured-output/{id}"},
    {"method": "GET", "path": "tool"},
    {"method": "GET", "path": "tool/{id}"},
    {"method": "GET", "path": "traffic-allocations"},
    {"method": "GET", "path": "traffic-allocations/latest"},
    {"method": "GET", "path": "traffic-allocations/metrics"},
    {"method": "GET", "path": "traffic-allocations/{id}"}
  ],
  "deny": []
}
```

## Endpoints

The read endpoints in this policy are listed with descriptions at https://docs.maton.ai/vapi#permissions. To narrow or widen access, change the rules above; a path is relative to the app, and `{id}` matches one path segment.
