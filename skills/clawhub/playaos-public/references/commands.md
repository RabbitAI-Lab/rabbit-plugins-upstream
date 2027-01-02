# PlayaOS CLI: public command reference

The CLI is an optional fallback for `@playaos/cli` 0.1.0. Prefer the MCP server described in
`SKILL.md`.

## Environment variables

| Variable | Required | Default | Description |
|----------|----------|---------|-------------|
| `PLAYAOS_USER_KEY` | Only for the write commands below | none | Personal key (`pk_user_*`) from https://playaos.app/dashboard/developer |
| `PLAYAOS_API_URL` | No | `https://api.playaos.app` | API origin. Write commands send the key to this host, so set it only to a server you trust |

## Read commands (no key)

### `playaos packing list`

The curated public packing list, grouped by category. It takes no flags.

### `playaos packing catalog [--category <category>]`

Community packing items with their ids and vote scores. Categories match exactly and are
lowercase, for example `comfort`.

### `playaos directory list [--community <slug>] [--q <query>]`

Camps with a public PlayaOS profile. `--q` is a fuzzy name search.

### `playaos marketplace search [--category <category>] [--q <query>] [--limit <n>] [--offset <n>]`

Public listings. `--q` searches the text. `--limit` defaults to 50 (maximum 100).

## Write commands (need `PLAYAOS_USER_KEY`)

These act as the user's account. Show the exact change and get a clear yes before running one.
Never put the key on the command line or in chat.

```sh
playaos marketplace post --category <category> --title <title> --body <body> --reply-email <email> \
  [--price <whole dollars>] [--location <location>] [--subcategory <subcategory>]
playaos packing vote --item <catalogItemId> --up      # or --down
playaos packing add --name <name> --category <category> [--qty <n>]
```

A listing is public. A vote can be changed but not stacked. `--qty` defaults to 1.

## Not available here

- Burning Man events and art moved to the MCP server. Use `playaos_list_events` and
  `playaos_list_art`.
- Camp operations need a camp key and the separate `playaos` skill.

## Output

Success goes to stdout:

```json
{ "ok": true, "data": {} }
```

Failure goes to stderr. `status` and `retryAfter` are present only when they apply:

```json
{ "ok": false, "error": { "code": "rate_limit", "message": "Too many requests", "status": 429, "retryAfter": 30 } }
```

| Exit code | Meaning | Action |
|-----------|---------|--------|
| 0 | Success | Parse stdout |
| 1 | Network or API error | Tell the user |
| 2 | Usage error or missing key | Fix the command, or ask the user to set the key |
| 3 | Not authorized (401 or 403) | Ask the user to check their stored key |
| 4 | Not found (404) | Check the id |
| 5 | Rate limited (429) | Wait `retryAfter` seconds, then retry a read once |
