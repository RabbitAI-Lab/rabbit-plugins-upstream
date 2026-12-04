# Hostex access policy

An access policy limits which endpoints Hostex connections may call through Maton. Change it only when the user asks; see the Connections section of SKILL.md. Also at https://docs.maton.ai/hostex#permissions.

## Read-only access policy

The rules the Maton console saves when the user picks **Read** for Hostex: its 33 read-only endpoints. Endpoints Maton has found to return credentials, start jobs, or spend credits are left out; a few reads that can change state or return a secret depending on their parameters stay in, and their descriptions say how. Save them as `policy.json` and pass `--access-policy-file policy.json` to `maton connection create` or `maton connection update`; trim or extend them when the user wants narrower or wider access.

```bash
maton connection create hostex --access-policy-file policy.json
maton connection update {connection_id} --access-policy-file policy.json
```

```json
{
  "allow": [
    {"method": "GET", "path": "v3/accounts/me"},
    {"method": "GET", "path": "v3/automation/actions"},
    {"method": "GET", "path": "v3/availabilities"},
    {"method": "GET", "path": "v3/channel_accounts"},
    {"method": "GET", "path": "v3/channel_accounts/booking/promotions"},
    {"method": "GET", "path": "v3/listings"},
    {"method": "GET", "path": "v3/expense_items"},
    {"method": "GET", "path": "v3/expense_methods"},
    {"method": "GET", "path": "v3/income_items"},
    {"method": "GET", "path": "v3/income_methods"},
    {"method": "GET", "path": "v3/transactions"},
    {"method": "GET", "path": "v3/knowledge_bases"},
    {"method": "GET", "path": "v3/knowledge_bases/{id}"},
    {"method": "GET", "path": "v3/listings/airbnb/price_and_rules"},
    {"method": "POST", "path": "v3/listings/calendar"},
    {"method": "GET", "path": "v3/listings/vrbo/price_and_rules"},
    {"method": "GET", "path": "v3/pricing_ratios"},
    {"method": "GET", "path": "v3/conversations"},
    {"method": "GET", "path": "v3/conversations/{id}"},
    {"method": "GET", "path": "v3/conversations/{id}/special_offers"},
    {"method": "GET", "path": "v3/groups"},
    {"method": "GET", "path": "v3/properties"},
    {"method": "GET", "path": "v3/tags"},
    {"method": "GET", "path": "v3/reservation_tags"},
    {"method": "GET", "path": "v3/custom_channels"},
    {"method": "GET", "path": "v3/reservations"},
    {"method": "GET", "path": "v3/reservations/{id}/custom_fields"},
    {"method": "GET", "path": "v3/reservations/{id}/guests"},
    {"method": "GET", "path": "v3/reviews"},
    {"method": "GET", "path": "v3/room_types"},
    {"method": "GET", "path": "v3/staffs"},
    {"method": "GET", "path": "v3/tasks"},
    {"method": "GET", "path": "v3/webhooks"}
  ],
  "deny": []
}
```

## Endpoints

The read endpoints in this policy are listed with descriptions at https://docs.maton.ai/hostex#permissions. To narrow or widen access, change the rules above; a path is relative to the app, and `{id}` matches one path segment.
