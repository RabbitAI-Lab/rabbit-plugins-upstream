# Zulip access policy

An access policy limits which endpoints Zulip connections may call through Maton. Change it only when the user asks; see the Connections section of SKILL.md. Also at https://docs.maton.ai/zulip#permissions.

## Read-only access policy

The rules the Maton console saves when the user picks **Read** for Zulip: its 43 read-only endpoints. Endpoints Maton has found to return credentials, start jobs, or spend credits are left out; a few reads that can change state or return a secret depending on their parameters stay in, and their descriptions say how. Save them as `policy.json` and pass `--access-policy-file policy.json` to `maton connection create` or `maton connection update`; trim or extend them when the user wants narrower or wider access.

```bash
maton connection create zulip --access-policy-file policy.json
maton connection update {connection_id} --access-policy-file policy.json
```

```json
{
  "allow": [
    {"method": "GET", "path": "api/v1/bot_storage"},
    {"method": "GET", "path": "api/v1/channel_folders"},
    {"method": "GET", "path": "api/v1/get_stream_id"},
    {"method": "GET", "path": "api/v1/streams"},
    {"method": "GET", "path": "api/v1/streams/{id}"},
    {"method": "GET", "path": "api/v1/streams/{id}/members"},
    {"method": "GET", "path": "api/v1/users/me/subscriptions"},
    {"method": "GET", "path": "api/v1/users/me/{id}/topics"},
    {"method": "GET", "path": "api/v1/users/{id}/channels"},
    {"method": "GET", "path": "api/v1/users/{id}/subscriptions/{id}"},
    {"method": "GET", "path": "api/v1/drafts"},
    {"method": "GET", "path": "api/v1/saved_snippets"},
    {"method": "GET", "path": "api/v1/events"},
    {"method": "GET", "path": "api/v1/invites"},
    {"method": "GET", "path": "api/v1/messages"},
    {"method": "GET", "path": "api/v1/messages/matches_narrow"},
    {"method": "POST", "path": "api/v1/messages/render"},
    {"method": "GET", "path": "api/v1/messages/{id}"},
    {"method": "GET", "path": "api/v1/messages/{id}/history"},
    {"method": "GET", "path": "api/v1/messages/{id}/read_receipts"},
    {"method": "GET", "path": "api/v1/thumbnail/status/{id}/{id}"},
    {"method": "GET", "path": "api/v1/user_uploads/{id}/{id}"},
    {"method": "GET", "path": "api/v1/navigation_views"},
    {"method": "GET", "path": "api/v1/export/realm/consents"},
    {"method": "GET", "path": "api/v1/realm/domains"},
    {"method": "GET", "path": "api/v1/realm/emoji"},
    {"method": "GET", "path": "api/v1/realm/linkifiers"},
    {"method": "GET", "path": "api/v1/realm/presence"},
    {"method": "GET", "path": "api/v1/realm/profile_fields"},
    {"method": "GET", "path": "api/v1/server_settings"},
    {"method": "GET", "path": "api/v1/reminders"},
    {"method": "GET", "path": "api/v1/scheduled_messages"},
    {"method": "GET", "path": "api/v1/attachments"},
    {"method": "GET", "path": "api/v1/user_groups"},
    {"method": "GET", "path": "api/v1/user_groups/{id}/members"},
    {"method": "GET", "path": "api/v1/user_groups/{id}/members/{id}"},
    {"method": "GET", "path": "api/v1/user_groups/{id}/subgroups"},
    {"method": "GET", "path": "api/v1/users"},
    {"method": "GET", "path": "api/v1/users/me"},
    {"method": "GET", "path": "api/v1/users/me/alert_words"},
    {"method": "GET", "path": "api/v1/users/{id}"},
    {"method": "GET", "path": "api/v1/users/{id}/presence"},
    {"method": "GET", "path": "api/v1/users/{id}/status"}
  ],
  "deny": []
}
```

## Endpoints

The read endpoints in this policy are listed with descriptions at https://docs.maton.ai/zulip#permissions. To narrow or widen access, change the rules above; a path is relative to the app, and `{id}` matches one path segment.
