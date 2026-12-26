# Odoo access policy

An access policy limits which endpoints Odoo connections may call through Maton. Change it only when the user asks; see the Connections section of SKILL.md. Also at https://docs.maton.ai/odoo#permissions.

## Read-only access policy

The rules the Maton console saves when the user picks **Read** for Odoo: its 17 read-only endpoints. Endpoints Maton has found to return credentials, start jobs, or spend credits are left out; a few reads that can change state or return a secret depending on their parameters stay in, and their descriptions say how. Save them as `policy.json` and pass `--access-policy-file policy.json` to `maton connection create` or `maton connection update`; trim or extend them when the user wants narrower or wider access.

```bash
maton connection create odoo --access-policy-file policy.json
maton connection update {connection_id} --access-policy-file policy.json
```

```json
{
  "allow": [
    {"method": "GET", "path": "doc-bearer/index.json"},
    {"method": "GET", "path": "doc-bearer/{model}"},
    {"method": "POST", "path": "json/2/res.users/context_get"},
    {"method": "POST", "path": "json/2/{model}/search_read"},
    {"method": "POST", "path": "json/2/{model}/search"},
    {"method": "POST", "path": "json/2/{model}/search_count"},
    {"method": "POST", "path": "json/2/{model}/read"},
    {"method": "POST", "path": "json/2/{model}/web_search_read"},
    {"method": "POST", "path": "json/2/{model}/web_read"},
    {"method": "POST", "path": "json/2/{model}/read_group"},
    {"method": "POST", "path": "json/2/{model}/formatted_read_group"},
    {"method": "POST", "path": "json/2/{model}/name_search"},
    {"method": "POST", "path": "json/2/{model}/fields_get"},
    {"method": "POST", "path": "json/2/{model}/default_get"},
    {"method": "POST", "path": "json/2/{model}/get_views"},
    {"method": "POST", "path": "json/2/{model}/get_metadata"},
    {"method": "POST", "path": "json/2/{model}/has_access"}
  ],
  "deny": []
}
```

## Endpoints

The read endpoints in this policy are listed with descriptions at https://docs.maton.ai/odoo#permissions. To narrow or widen access, change the rules above; a path is relative to the app, and `{id}` matches one path segment.
