# Profile Platform API Reference

Resolve creator profile overviews across supported platforms.

These tools act on a **connected Profile channel** in your Posttu workspace — unlike the public `posttu-scraper` skill, they operate on the authenticated account itself. Requirements:

- A connected Profile channel (connect it in the Posttu dashboard first).
- An API key or OAuth token granted the listed scopes (`profile:read` for reads, `profile:write` for mutations).

For REST, use the listed method and path on `https://posttu.com` with `Authorization: Bearer <token>`. Use query parameters for GET. Never substitute a write for a lookup.

## Tools (1)

## Profile

### `profile_overview`

Resolve a cross-platform profile overview. Resolves a creator profile across supported platforms, returning identity, avatar, bio, external URL and platform-specific custom data.

- Scope: `profile:read`
- REST: `POST /api/v1/profile/overview`
- Params: `platform` (Required), `externalSenderId` (Optional), `username` (Optional), `channelId` (Optional)
