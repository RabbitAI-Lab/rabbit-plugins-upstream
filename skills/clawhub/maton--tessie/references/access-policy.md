# Tessie access policy

An access policy limits which endpoints Tessie connections may call through Maton. Change it only when the user asks; see the Connections section of SKILL.md. Also at https://docs.maton.ai/tessie#permissions.

## Read-only access policy

The rules the Maton console saves when the user picks **Read** for Tessie: its 24 read-only endpoints. Endpoints Maton has found to return credentials, start jobs, or spend credits are left out; a few reads that can change state or return a secret depending on their parameters stay in, and their descriptions say how. Save them as `policy.json` and pass `--access-policy-file policy.json` to `maton connection create` or `maton connection update`; trim or extend them when the user wants narrower or wider access.

```bash
maton connection create tessie --access-policy-file policy.json
maton connection update {connection_id} --access-policy-file policy.json
```

```json
{
  "allow": [
    {"method": "GET", "path": "{id}/drivers"},
    {"method": "GET", "path": "{id}/roles"},
    {"method": "GET", "path": "{id}/fleet_telemetry_config"},
    {"method": "GET", "path": "battery_health"},
    {"method": "GET", "path": "charging_invoices"},
    {"method": "GET", "path": "vehicles"},
    {"method": "GET", "path": "{id}/battery"},
    {"method": "GET", "path": "{id}/battery_health"},
    {"method": "GET", "path": "{id}/charges"},
    {"method": "GET", "path": "{id}/consumption_since_charge"},
    {"method": "GET", "path": "{id}/drives"},
    {"method": "GET", "path": "{id}/firmware_alerts"},
    {"method": "GET", "path": "{id}/idles"},
    {"method": "GET", "path": "{id}/last_idle_state"},
    {"method": "GET", "path": "{id}/location"},
    {"method": "GET", "path": "{id}/map"},
    {"method": "GET", "path": "{id}/path"},
    {"method": "GET", "path": "{id}/plate"},
    {"method": "GET", "path": "{id}/release_notes/{id}"},
    {"method": "GET", "path": "{id}/state"},
    {"method": "GET", "path": "{id}/states"},
    {"method": "GET", "path": "{id}/status"},
    {"method": "GET", "path": "{id}/tire_pressure"},
    {"method": "GET", "path": "{id}/weather"}
  ],
  "deny": []
}
```

## Endpoints

The read endpoints in this policy are listed with descriptions at https://docs.maton.ai/tessie#permissions. To narrow or widen access, change the rules above; a path is relative to the app, and `{id}` matches one path segment.
