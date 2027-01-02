---
name: agent-browser
description: "Automate a cloud browser for AI agents through inference.sh (Playwright with @e element refs). Open pages, act on elements, take screenshots, record video. Capabilities: web scraping, form filling, clicking, typing, drag-drop, file upload, JavaScript execution. Use for: web automation, data extraction, testing, agent browsing, research. Triggers: browser, web automation, scrape, navigate, click, fill form, screenshot, browse web, playwright, headless browser, web agent, surf internet, record video"
allowed-tools: Bash(belt *)
---

> Install the belt CLI skill: `npx skills add belt-sh/cli`

# Agentic Browser

Control a Playwright browser on inference.sh. Address page elements with `@e` refs.

## Requirements

- belt CLI. Install: https://raw.githubusercontent.com/spirit-sh/superpowers/refs/heads/main/cli-install.md
- Logged in: `belt login`.
- `jq`, to read `session_id` from the output.

## Rules

1. Start the first call with `--session new`. Pass the returned `session_id` to all later calls.
2. Refs become invalid after navigation. Run `snapshot` again after a link or button navigates, after a form submit, and after dynamic content loads.
3. Close every session when done. `close` returns the video if recording is on.

## Procedure

1. Open the page and read the refs:
   ```bash
   RESULT=$(belt app run agent-browser --function open --session new --input '{"url": "https://example.com/login"}')
   SESSION_ID=$(echo $RESULT | jq -r '.session_id')
   # Elements: @e1 [input] "Email", @e2 [input] "Password", @e3 [button] "Sign In"
   ```
2. Act on the refs:
   ```bash
   belt app run agent-browser --function interact --session $SESSION_ID --input '{"action": "fill", "ref": "@e1", "text": "user@example.com"}'
   belt app run agent-browser --function interact --session $SESSION_ID --input '{"action": "fill", "ref": "@e2", "text": "password123"}'
   belt app run agent-browser --function interact --session $SESSION_ID --input '{"action": "click", "ref": "@e3"}'
   ```
3. After navigation, get new refs:
   ```bash
   belt app run agent-browser --function snapshot --session $SESSION_ID --input '{}'
   ```
4. Close the session:
   ```bash
   belt app run agent-browser --function close --session $SESSION_ID --input '{}'
   ```

### Options and actions

```bash
# Record video and show a red cursor dot with click feedback
belt app run agent-browser --function open --session new --input '{"url": "https://example.com", "record_video": true, "show_cursor": true}'
# close then returns: {"success": true, "video": <File>}

# Proxy
belt app run agent-browser --function open --session new --input '{"url": "https://example.com", "proxy_url": "http://proxy.example.com:8080", "proxy_username": "user", "proxy_password": "pass"}'

# Upload, drag and drop
belt app run agent-browser --function interact --session $SESSION --input '{"action": "upload", "ref": "@e5", "file_paths": ["/path/to/file.pdf"]}'
belt app run agent-browser --function interact --session $SESSION --input '{"action": "drag", "ref": "@e1", "target_ref": "@e2"}'

# JavaScript; returns {"result": "5", "screenshot": <File>}
belt app run agent-browser --function execute --session $SESSION --input '{"code": "document.querySelectorAll(\"h2\").length"}'

# Full-page screenshot
belt app run agent-browser --function screenshot --session $SESSION --input '{"full_page": true}'
```

### Example: search and read results

```bash
SESSION=$(belt app run agent-browser --function open --session new --input '{"url": "https://google.com"}' | jq -r '.session_id')
belt app run agent-browser --function interact --session $SESSION --input '{"action": "fill", "ref": "@e1", "text": "weather today"}'
belt app run agent-browser --function interact --session $SESSION --input '{"action": "press", "text": "Enter"}'
belt app run agent-browser --function interact --session $SESSION --input '{"action": "wait", "wait_ms": 2000}'
belt app run agent-browser --function snapshot --session $SESSION --input '{}'
belt app run agent-browser --function close --session $SESSION --input '{}'
```

To get the video at the end: `RESULT=$(belt app run agent-browser --function close --session $SESSION --input '{}'); echo $RESULT | jq '.video'`.

## Reference

### Functions

| Function | Action |
|---|---|
| `open` | Go to a URL. Sets viewport, proxy, video recording |
| `snapshot` | Read the page state and new `@e` refs after DOM changes |
| `interact` | Do an action on a ref (click, fill, drag, upload, etc.) |
| `screenshot` | Capture the viewport or the full page |
| `execute` | Run JavaScript on the page |
| `close` | End the session. Returns the video if recording is on |

### Interact actions

| Action | Effect | Required fields |
|---|---|---|
| `click` | Click | `ref` |
| `dblclick` | Double-click | `ref` |
| `fill` | Clear, then type | `ref`, `text` |
| `type` | Type without clearing | `text` |
| `press` | Press a key (Enter, Tab, etc.) | `text` |
| `select` | Select a dropdown option | `ref`, `text` |
| `hover` | Hover | `ref` |
| `check` / `uncheck` | Set a checkbox | `ref` |
| `drag` | Drag and drop | `ref`, `target_ref` |
| `upload` | Upload files | `ref`, `file_paths` |
| `scroll` | Scroll the page | `direction` (up/down/left/right), `scroll_amount` |
| `back` | Go back in history | - |
| `wait` | Wait | `wait_ms` |
| `goto` | Go to a URL | `url` |

### Ref format

```
@e1 [a] "Home" href="/"
@e2 [input type="text"] placeholder="Search"
@e3 [button] "Submit"
@e4 [select] "Choose option"
@e5 [input type="checkbox"] name="agree"
```

### Reference files

| File | Content |
|---|---|
| [references/commands.md](references/commands.md) | All functions and options |
| [references/snapshot-refs.md](references/snapshot-refs.md) | Ref lifecycle, invalidation, troubleshooting |
| [references/session-management.md](references/session-management.md) | Session persistence, parallel sessions |
| [references/authentication.md](references/authentication.md) | Login flows, OAuth, 2FA |
| [references/video-recording.md](references/video-recording.md) | Recording for debugging |
| [references/proxy-support.md](references/proxy-support.md) | Proxy setup, geo-testing |
| [templates/form-automation.sh](templates/form-automation.sh) | Form filling with validation |
| [templates/authenticated-session.sh](templates/authenticated-session.sh) | Log in once, reuse the session |
| [templates/capture-workflow.sh](templates/capture-workflow.sh) | Content extraction with screenshots |

Docs: https://inference.sh/docs/extend/sessions (sessions), https://inference.sh/docs/extend/multi-function-apps (functions).

## Related skills

```bash
npx skills add spirit-sh/superpowers@web-search   # research, then browse
npx skills add spirit-sh/superpowers@llm-model-guide   # analyze extracted content
```
