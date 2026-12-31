# Neon access policy

An access policy limits which endpoints Neon connections may call through Maton. Change it only when the user asks; see the Connections section of SKILL.md. Also at https://docs.maton.ai/neon#permissions.

## Read-only access policy

The rules the Maton console saves when the user picks **Read** for Neon: its 71 read-only endpoints. Endpoints Maton has found to return credentials, start jobs, or spend credits are left out; a few reads that can change state or return a secret depending on their parameters stay in, and their descriptions say how. Save them as `policy.json` and pass `--access-policy-file policy.json` to `maton connection create` or `maton connection update`; trim or extend them when the user wants narrower or wider access.

```bash
maton connection create neon --access-policy-file policy.json
maton connection update {connection_id} --access-policy-file policy.json
```

```json
{
  "allow": [
    {"method": "GET", "path": "api/v2/projects/{id}/branches/{id}/ai_gateway"},
    {"method": "GET", "path": "api/v2/api_keys"},
    {"method": "GET", "path": "api/v2/projects/{id}/branches/{id}/auth"},
    {"method": "GET", "path": "api/v2/projects/{id}/branches/{id}/auth/allow_localhost"},
    {"method": "GET", "path": "api/v2/projects/{id}/branches/{id}/auth/domains"},
    {"method": "GET", "path": "api/v2/projects/{id}/branches/{id}/auth/email_and_password"},
    {"method": "GET", "path": "api/v2/projects/{id}/branches/{id}/auth/oauth-provider/clients"},
    {"method": "GET", "path": "api/v2/projects/{id}/branches/{id}/auth/oauth-provider/clients/{id}"},
    {"method": "GET", "path": "api/v2/projects/{id}/branches/{id}/auth/plugins/oauth-provider"},
    {"method": "GET", "path": "api/v2/projects/{id}/branches/{id}/auth/plugins/phone-number"},
    {"method": "GET", "path": "api/v2/projects/{id}/branches/{id}/auth/webhooks"},
    {"method": "GET", "path": "api/v2/projects/{id}/auth/domains"},
    {"method": "GET", "path": "api/v2/projects/{id}/auth/integrations"},
    {"method": "GET", "path": "api/v2/projects/{id}/branches"},
    {"method": "GET", "path": "api/v2/projects/{id}/branches/count"},
    {"method": "GET", "path": "api/v2/projects/{id}/branches/{id}"},
    {"method": "GET", "path": "api/v2/projects/{id}/branches/{id}/anonymized_status"},
    {"method": "GET", "path": "api/v2/projects/{id}/branches/{id}/compare_schema"},
    {"method": "GET", "path": "api/v2/projects/{id}/branches/{id}/databases"},
    {"method": "GET", "path": "api/v2/projects/{id}/branches/{id}/databases/{id}"},
    {"method": "GET", "path": "api/v2/projects/{id}/branches/{id}/endpoints"},
    {"method": "GET", "path": "api/v2/projects/{id}/branches/{id}/masking_rules"},
    {"method": "GET", "path": "api/v2/projects/{id}/branches/{id}/roles"},
    {"method": "GET", "path": "api/v2/projects/{id}/branches/{id}/roles/{id}"},
    {"method": "GET", "path": "api/v2/projects/{id}/branches/{id}/schema"},
    {"method": "GET", "path": "api/v2/projects/{id}/branches/{id}/buckets"},
    {"method": "GET", "path": "api/v2/projects/{id}/branches/{id}/buckets/{id}/objects"},
    {"method": "GET", "path": "api/v2/projects/{id}/branches/{id}/buckets/{id}/objects/{id}/download"},
    {"method": "GET", "path": "api/v2/consumption_history/projects"},
    {"method": "GET", "path": "api/v2/consumption_history/v2/branches"},
    {"method": "GET", "path": "api/v2/consumption_history/v2/projects"},
    {"method": "GET", "path": "api/v2/projects/{id}/branches/{id}/data-api/{id}"},
    {"method": "GET", "path": "api/v2/projects/{id}/endpoints"},
    {"method": "GET", "path": "api/v2/projects/{id}/endpoints/{id}"},
    {"method": "GET", "path": "api/v2/projects/{id}/branches/{id}/custom-domains"},
    {"method": "GET", "path": "api/v2/projects/{id}/branches/{id}/functions"},
    {"method": "GET", "path": "api/v2/projects/{id}/branches/{id}/functions/{id}"},
    {"method": "GET", "path": "api/v2/projects/{id}/branches/{id}/triggers"},
    {"method": "GET", "path": "api/v2/projects/{id}/branches/{id}/triggers/{id}"},
    {"method": "GET", "path": "api/v2/projects/{id}/branches/{id}/logs/fields"},
    {"method": "GET", "path": "api/v2/projects/{id}/branches/{id}/logs/fields/{id}/values"},
    {"method": "GET", "path": "api/v2/projects/{id}/operations"},
    {"method": "GET", "path": "api/v2/projects/{id}/operations/{id}"},
    {"method": "GET", "path": "api/v2/organizations/{id}"},
    {"method": "GET", "path": "api/v2/organizations/{id}/api_keys"},
    {"method": "GET", "path": "api/v2/organizations/{id}/billing/spending_limit"},
    {"method": "GET", "path": "api/v2/organizations/{id}/invitations"},
    {"method": "GET", "path": "api/v2/organizations/{id}/members"},
    {"method": "GET", "path": "api/v2/organizations/{id}/members/{id}"},
    {"method": "GET", "path": "api/v2/organizations/{id}/vpc/region/{id}/vpc_endpoints"},
    {"method": "GET", "path": "api/v2/organizations/{id}/vpc/region/{id}/vpc_endpoints/{id}"},
    {"method": "GET", "path": "api/v2/organizations/{id}/vpc/vpc_endpoints"},
    {"method": "GET", "path": "api/v2/projects"},
    {"method": "GET", "path": "api/v2/projects/count"},
    {"method": "GET", "path": "api/v2/projects/shared"},
    {"method": "GET", "path": "api/v2/projects/{id}"},
    {"method": "GET", "path": "api/v2/projects/{id}/advisors"},
    {"method": "GET", "path": "api/v2/projects/{id}/available_preload_libraries"},
    {"method": "GET", "path": "api/v2/projects/{id}/jwks"},
    {"method": "GET", "path": "api/v2/projects/{id}/members"},
    {"method": "GET", "path": "api/v2/projects/{id}/permissions"},
    {"method": "GET", "path": "api/v2/projects/{id}/vpc_endpoints"},
    {"method": "GET", "path": "api/v2/projects/{id}/branches/{id}/realtime"},
    {"method": "GET", "path": "api/v2/regions"},
    {"method": "GET", "path": "api/v2/regions/{id}/vpc_endpoint_services"},
    {"method": "GET", "path": "api/v2/projects/{id}/branches/{id}/backup_schedule"},
    {"method": "GET", "path": "api/v2/projects/{id}/snapshots"},
    {"method": "GET", "path": "api/v2/projects/{id}/branches/{id}/storage"},
    {"method": "GET", "path": "api/v2/auth"},
    {"method": "GET", "path": "api/v2/users/me"},
    {"method": "GET", "path": "api/v2/users/me/organizations"}
  ],
  "deny": []
}
```

## Endpoints

The read endpoints in this policy are listed with descriptions at https://docs.maton.ai/neon#permissions. To narrow or widen access, change the rules above; a path is relative to the app, and `{id}` matches one path segment.
