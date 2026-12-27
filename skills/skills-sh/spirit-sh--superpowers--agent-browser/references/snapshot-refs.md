# Snapshot and Refs

A snapshot lists interactive elements with short `@e` refs. This keeps the context small.

Related: [commands.md](commands.md) (all functions), [SKILL.md](../SKILL.md) (quick start).

## Token cost

| Method | Flow | Tokens |
|---|---|---|
| Full DOM | HTML -> parse -> CSS selector -> action | approx. 3000-5000 |
| agent-browser | Compact snapshot -> `@e` refs -> action | approx. 200-400 |

## Rules

1. Refs become invalid when the page changes. Run `snapshot` again after:
   1. Navigation: link clicks, form submits, `goto`.
   2. Dynamic content: AJAX loads, modals, tab switches.
   3. DOM changes made by JavaScript.
2. `interact` returns a new snapshot in its output. Use it instead of a separate `snapshot` call when possible.
3. Use refs only from the latest snapshot. After navigation, an old `@e1` can point to a different element.
4. Check `success` before the next step.

## Procedure

1. Take a snapshot:
   ```bash
   belt app run agent-browser --function snapshot --session $SESSION --input '{}'
   ```
2. Read `elements_text`. It is usually enough to select the element:
   ```
   @e1 [a] "Home" href="/"
   @e4 [button] "Sign In"
   @e5 [input type="email"] placeholder="Email"
   @e6 [input type="password"] placeholder="Password"
   @e7 [button type="submit"] "Log In"
   @e8 [input type="checkbox"] name="remember"
   ```
3. Act on refs:
   ```bash
   '{"action": "click", "ref": "@e4"}'
   '{"action": "fill", "ref": "@e5", "text": "user@example.com"}'
   '{"action": "fill", "ref": "@e6", "text": "password123"}'
   '{"action": "click", "ref": "@e7"}'
   '{"action": "check", "ref": "@e8"}'
   ```
4. Check the result:
   ```bash
   RESULT=$(belt app run agent-browser --function interact --session $SESSION --input '{"action": "click", "ref": "@e5"}')
   SUCCESS=$(echo $RESULT | jq -r '.success')
   if [ "$SUCCESS" != "true" ]; then
     echo "Click failed: $(echo $RESULT | jq -r '.message')"
     # Re-snapshot and retry
   fi
   ```
   On success, take the refs for the next step from `$RESULT.snapshot`.

Ref change after navigation:
```bash
belt app run agent-browser --function snapshot --session $SESSION --input '{}'
# @e1 [button] "Next"
belt app run agent-browser --function interact --session $SESSION --input '{"action": "click", "ref": "@e1"}'
belt app run agent-browser --function snapshot --session $SESSION --input '{}'
# @e1 [h1] "Page 2"  <- a different element
```

## Reference

### `elements` (structured output)

```json
[{"ref": "@e1", "desc": "@e1 [a] \"Home\" href=\"/\"", "tag": "a", "text": "Home", "role": null, "name": null, "href": "/", "input_type": null}]
```

### Notation

```
@e1 [tag type="value"] "text content" name="attr"
 |    |   |             |              +- other attributes
 |    |   |             +- visible text
 |    |   +- key attributes
 |    +- HTML tag
 +- unique ref ID
```

```
@e1 [button] "Submit"
@e2 [input type="email"]
@e4 [a] "Link Text" href="/page"
@e5 [select]
@e6 [textarea] placeholder="Message"
@e7 [input type="file"]
@e8 [input type="checkbox"] checked
@e9 [input type="radio"] selected
@e10 [button type="submit"] "Send"
```

### Captured elements

- Links (`<a href>`)
- Buttons (`<button>`, `[role="button"]`)
- Inputs (`<input>`, `<textarea>`, `<select>`)
- Clickable elements (`[onclick]`, `[tabindex]`)
- ARIA roles (`[role="link"]`, `[role="checkbox"]`, etc.)

Hidden and non-interactive elements are removed. Max 50 elements per snapshot.

## Errors

| Symptom | Cause | Action |
|---|---|---|
| `Unknown ref: @e15. Run 'snapshot' to get current elements.` | Page changed, refs are old | Run `snapshot`, use the new refs |
| Element missing: not visible | Outside the viewport | `'{"action": "scroll", "direction": "down", "scroll_amount": 500}'` |
| Element missing: not interactive | Not captured | `execute` with `'{"code": "document.querySelector(\".hidden-btn\").click()"}'` |
| Element missing: in an iframe | iframes are not supported | Use `execute` with JavaScript |
| Element missing: dynamic | Not loaded yet | `'{"action": "wait", "wait_ms": 2000}'` |
| More than 50 elements | Snapshot limit | Scroll to the target, use JavaScript, or open a more specific page |
| Ref hits the wrong element | Page structure changed | Run `snapshot`, then confirm the target with a screenshot |
