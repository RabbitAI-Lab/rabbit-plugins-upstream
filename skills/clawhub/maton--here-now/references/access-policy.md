# here.now access policy

An access policy limits which endpoints here.now connections may call through Maton. Change it only when the user asks; see the Connections section of SKILL.md. Also at https://docs.maton.ai/here-now#permissions.

## Read-only access policy

The rules the Maton console saves when the user picks **Read** for here.now: its 47 read-only endpoints, plus deny rules for the 1 write endpoint a read rule would otherwise match. Endpoints Maton has found to return credentials, start jobs, or spend credits are left out; a few reads that can change state or return a secret depending on their parameters stay in, and their descriptions say how. Save them as `policy.json` and pass `--access-policy-file policy.json` to `maton connection create` or `maton connection update`; trim or extend them when the user wants narrower or wider access.

```bash
maton connection create here-now --access-policy-file policy.json
maton connection update {connection_id} --access-policy-file policy.json
```

```json
{
  "allow": [
    {"method": "GET", "path": "api/v1/analytics"},
    {"method": "GET", "path": "api/v1/publishes/{id}/analytics"},
    {"method": "GET", "path": "api/v1/me/email-change"},
    {"method": "GET", "path": "api/v1/me/payment-methods"},
    {"method": "GET", "path": "api/v1/registrar/check/{id}"},
    {"method": "GET", "path": "api/v1/registrar/domains"},
    {"method": "GET", "path": "api/v1/registrar/payment-method"},
    {"method": "GET", "path": "api/v1/registrar/search"},
    {"method": "GET", "path": "api/v1/registrar/{id}"},
    {"method": "GET", "path": "api/v1/registrar/{id}/records"},
    {"method": "GET", "path": "api/v1/domains"},
    {"method": "GET", "path": "api/v1/domains/{id}"},
    {"method": "GET", "path": "api/v1/handle"},
    {"method": "GET", "path": "api/v1/links"},
    {"method": "GET", "path": "api/v1/links/**"},
    {"method": "GET", "path": "api/v1/mounts"},
    {"method": "GET", "path": "api/v1/mounts/**"},
    {"method": "GET", "path": "api/v1/publish/{id}/primary-domain"},
    {"method": "GET", "path": "api/v1/vanity-urls"},
    {"method": "GET", "path": "api/v1/vanity-urls/domain"},
    {"method": "GET", "path": "api/v1/vanity-urls/subdomain"},
    {"method": "GET", "path": "api/v1/vanity-urls/subdomain/availability"},
    {"method": "GET", "path": "api/v1/drives"},
    {"method": "GET", "path": "api/v1/drives/{id}"},
    {"method": "GET", "path": "api/v1/drives/{id}/files"},
    {"method": "GET", "path": "api/v1/drives/{id}/files/**"},
    {"method": "GET", "path": "api/v1/drives/{id}/tokens"},
    {"method": "GET", "path": "api/v1/folders"},
    {"method": "GET", "path": "api/v1/profile"},
    {"method": "GET", "path": "api/v1/profile/sites"},
    {"method": "GET", "path": "api/v1/publishes/{id}/data/{id}"},
    {"method": "GET", "path": "api/v1/publishes/{id}/data/{id}/{id}"},
    {"method": "GET", "path": "api/v1/publish/{id}"},
    {"method": "GET", "path": "api/v1/publish/{id}/access"},
    {"method": "GET", "path": "api/v1/publish/{id}/files"},
    {"method": "GET", "path": "api/v1/publish/{id}/files/**"},
    {"method": "GET", "path": "api/v1/publish/{id}/versions"},
    {"method": "GET", "path": "api/v1/publishes"},
    {"method": "GET", "path": "api/v1/publishes/search"},
    {"method": "GET", "path": "api/v1/me/variables"},
    {"method": "GET", "path": "api/v1/accounts"},
    {"method": "GET", "path": "api/v1/accounts/subdomain-availability"},
    {"method": "GET", "path": "api/v1/accounts/{id}/domain-rules"},
    {"method": "GET", "path": "api/v1/accounts/{id}/invites"},
    {"method": "GET", "path": "api/v1/accounts/{id}/members"},
    {"method": "GET", "path": "api/v1/accounts/{id}/site-labels"},
    {"method": "GET", "path": "api/v1/me/invites"}
  ],
  "deny": [
    {"method": "GET", "path": "api/v1/drives/default"}
  ]
}
```

## Endpoints

The read endpoints in this policy are listed with descriptions at https://docs.maton.ai/here-now#permissions. To narrow or widen access, change the rules above; a path is relative to the app, and `{id}` matches one path segment.
