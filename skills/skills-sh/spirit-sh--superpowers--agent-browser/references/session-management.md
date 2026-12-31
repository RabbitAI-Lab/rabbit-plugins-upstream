# Session Management

Sessions keep browser state between calls and allow parallel browsing.

Related: [authentication.md](authentication.md) (login patterns), [SKILL.md](../SKILL.md) (quick start).

## Rules

1. Create a session with `--session new`. Store the `session_id` in a variable once. DO NOT parse it again for each call.
2. Close each session as soon as the task is done. Server resources are limited. `close` also returns the video, if any.
3. Use one session per task (for example `LOGIN_SESSION`, `SCRAPE_SESSION`). One session for a linked workflow (login -> navigate -> extract -> close) is acceptable.
4. Give session variables names that state their purpose. Avoid `S1`, `S2`.

## Procedure

1. Start a session:
   ```bash
   RESULT=$(belt app run agent-browser --function open --session new --input '{"url": "https://example.com"}')
   SESSION_ID=$(echo $RESULT | jq -r '.session_id')
   ```
2. Pass the ID to every later call:
   ```bash
   belt app run agent-browser --function open --session $SESSION_ID --input '{"url": "https://example.com/page2"}'
   belt app run agent-browser --function interact --session $SESSION_ID --input '{"action": "click", "ref": "@e1"}'
   belt app run agent-browser --function screenshot --session $SESSION_ID --input '{}'
   ```
3. Close it, also on error, with a trap:
   ```bash
   #!/bin/bash
   set -e
   cleanup() {
     belt app run agent-browser --function close --session $SESSION_ID --input '{}' 2>/dev/null || true
   }
   trap cleanup EXIT
   SESSION_ID=$(belt app run agent-browser --function open --session new --input '{"url": "https://example.com"}' | jq -r '.session_id')
   # ... automation ...
   ```
4. If a session can be expired after long inactivity, check it and start a new one:
   ```bash
   RESULT=$(belt app run agent-browser --function snapshot --session $SESSION_ID --input '{}' 2>&1)
   if echo "$RESULT" | grep -q "session not found"; then
     SESSION_ID=$(belt app run agent-browser --function open --session new --input '{"url": "https://example.com"}' | jq -r '.session_id')
   fi
   ```

### Parallel sessions

```bash
SESSION1=$(belt app run agent-browser --function open --session new --input '{"url": "https://site1.com"}' | jq -r '.session_id')
SESSION2=$(belt app run agent-browser --function open --session new --input '{"url": "https://site2.com"}' | jq -r '.session_id')
belt app run agent-browser --function screenshot --session $SESSION1 --input '{}' &
belt app run agent-browser --function screenshot --session $SESSION2 --input '{}' &
wait
belt app run agent-browser --function close --session $SESSION1 --input '{}'
belt app run agent-browser --function close --session $SESSION2 --input '{}'
```
Use for: A/B comparison of pages, multi-site scraping, load tests with many users, cross-region tests with one proxy per session.

## Reference

Each session is an isolated browser context.

| Persists between calls | Does not persist |
|---|---|
| Cookies (login state, preferences) | Sessions after a server restart |
| LocalStorage, SessionStorage | Automatic session recovery (none) |
| IndexedDB | Video: available only until `close` |
| History (back, forward) | |
| Current page and DOM | |
| Video recording buffer | |
