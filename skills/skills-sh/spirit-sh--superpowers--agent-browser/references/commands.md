# Command Reference

All agent-browser functions and fields. See also [SKILL.md](../SKILL.md).

## Base command

```bash
belt app run agent-browser --function <function> --session <session_id|new> --input '<json>'
```

`--function`: `open`, `snapshot`, `interact`, `screenshot`, `execute` or `close`. `--session`: ID from an earlier call, or `new`. `--input`: JSON for the function.

## open

Starts every session: sets up the browser and loads the URL.

```bash
belt app run agent-browser --function open --session new --input '{"url": "https://example.com", "width": 1280, "height": 720}'
```

| Field | Type | Default | Value |
|---|---|---|---|
| `url` | string | required | Target URL |
| `width` | int | 1280 | Viewport width, px |
| `height` | int | 720 | Viewport height, px |
| `user_agent` | string | null | Custom user agent |
| `record_video` | bool | false | Record video; returned by `close` |
| `show_cursor` | bool | false | Cursor indicator in screenshots and video |
| `proxy_url` | string | null | URL of the proxy |
| `proxy_username` | string | null | Proxy username |
| `proxy_password` | string | null | Proxy password |

Output: `session_id`, `url`, `title`, `elements` (array), `elements_text` (for example `@e1 [a] "More information..." href="..."`), `screenshot` (File).

## snapshot

Reads the page state and new `@e` refs. Run it after navigation or DOM changes. Output: same fields as `open`.

```bash
belt app run agent-browser --function snapshot --session $SESSION_ID --input '{}'
```

## interact

```bash
belt app run agent-browser --function interact --session $SESSION_ID --input '{"action": "click", "ref": "@e1"}'
```

Fields: `action` (string), `ref` (string, `@e1`), `text` (string: fill, type, press, select), `direction` (`up`, `down`, `left`, `right`), `scroll_amount` (int, px, default 400), `wait_ms` (int, ms), `url` (string, for `goto`), `target_ref` (string, drop target for `drag`), `file_paths` (array, for `upload`).

| Action | Required fields | Effect |
|---|---|---|
| `click` | `ref` | Click once |
| `dblclick` | `ref` | Double click |
| `fill` | `ref`, `text` | Clear the input, then type |
| `type` | `text` | Type without clearing |
| `press` | `text` | Press a key (Enter, Tab, Escape, etc.) |
| `select` | `ref`, `text` | Select a dropdown option by label |
| `hover` | `ref` | Hover |
| `check` | `ref` | Check a checkbox |
| `uncheck` | `ref` | Uncheck a checkbox |
| `drag` | `ref`, `target_ref` | Drag from `ref` to `target_ref` |
| `upload` | `ref`, `file_paths` | Upload files to a file input |
| `scroll` | `direction` | Scroll; optional `scroll_amount` |
| `back` | - | Go back in history |
| `wait` | `wait_ms` | Wait |
| `goto` | `url` | Go to another URL |

Output: `success`, `action`, `message` (null on success), `screenshot`, and `snapshot` (`url`, `title`, `elements`, `elements_text`).

## screenshot

Field: `full_page` (bool, default false) captures the full scrollable page.

```bash
belt app run agent-browser --function screenshot --session $SESSION_ID --input '{"full_page": true}'
```
Output: `{"screenshot": "<File>", "width": 1280, "height": 720}`

## execute

Runs the JavaScript in `code` (string) on the page.

```bash
belt app run agent-browser --function execute --session $SESSION_ID --input '{"code": "document.title"}'
```
Output: `{"result": "Example Domain", "error": null, "screenshot": "<File>"}`

```bash
'{"code": "document.querySelectorAll(\"a\").length"}'
'{"code": "document.querySelector(\"h1\").textContent"}'
'{"code": "Array.from(document.querySelectorAll(\"a\")).map(a => a.href)"}'
'{"code": "window.scrollTo(0, document.body.scrollHeight)"}'
'{"code": "getComputedStyle(document.body).backgroundColor"}'
```

## close

Ends the session. Returns the video if recording was on.

```bash
belt app run agent-browser --function close --session $SESSION_ID --input '{}'
```
Output: `{"success": true, "video": "<File or null>"}`

## Keys for press

Key names: `Enter`, `Tab`, `Escape`, `Backspace`, `Delete`, `ArrowUp`, `ArrowDown`, `ArrowLeft`, `ArrowRight`. Modifier keys: `Control`, `Shift`, `Alt`, `Meta`.

Join keys with `+` (select all, copy, previous field):
```bash
'{"action": "press", "text": "Control+a"}'
'{"action": "press", "text": "Control+c"}'
'{"action": "press", "text": "Shift+Tab"}'
```

## Errors

A failed action returns `success: false` and the error in `message`, for example `"Unknown ref: @e99. Run 'snapshot' to get current elements."`. `screenshot` and `snapshot` are still returned.

| Message | Cause | Action |
|---|---|---|
| `Unknown ref: @eN` | Ref does not exist | Run `snapshot` |
| `'text' required for fill action` | Field missing | Add `text` |
| `'target_ref' required for drag action` | Drop target missing | Add `target_ref` |
| `Timeout 5000ms exceeded` | Element not found or not clickable | Run `snapshot` and check the element |
