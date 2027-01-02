# Video Recording

Record a browser session as video for debugging, documentation or verification.

Related: [commands.md](commands.md) (all functions), [SKILL.md](../SKILL.md) (quick start).

## Rules

1. DO NOT record sessions that handle credentials or other sensitive data. Set `record_video` from a flag:
   ```bash
   if [ "$CONTAINS_SENSITIVE_DATA" = "true" ]; then RECORD="false"; else RECORD="true"; fi
   '{"url": "...", "record_video": '$RECORD'}'
   ```
2. Get the video also when the automation fails. Close the session in a trap:
   ```bash
   cleanup() {
     if [ -n "$SESSION" ]; then
       belt app run agent-browser --function close --session $SESSION --input '{}' 2>/dev/null
     fi
   }
   trap cleanup EXIT
   ```

## Procedure

1. Open with `"record_video": true`. Add `"show_cursor": true` for demos:
   ```bash
   SESSION=$(belt app run agent-browser --function open --session new --input '{"url": "https://example.com", "record_video": true, "show_cursor": true}' | jq -r '.session_id')
   ```
2. Run the actions. The whole session is recorded: page loads, navigation, clicks, typing, scrolling, animations, dynamic content.
3. After important actions, add a pause so the viewer can see the result: `'{"action": "wait", "wait_ms": 500}'`.
4. For key states, also take screenshots: `belt app run agent-browser --function screenshot --session $SESSION --input '{"full_page": true}'`.
5. Close the session. `close` finalizes the video and returns it:
   ```bash
   RESULT=$(belt app run agent-browser --function close --session $SESSION --input '{}')
   VIDEO=$(echo $RESULT | jq -r '.video')
   ```

### Debug a failed action
```bash
RESULT=$(belt app run agent-browser --function interact --session $SESSION --input '{"action": "click", "ref": "@e1"}')
if [ "$(echo $RESULT | jq -r '.success')" != "true" ]; then
  echo "Message: $(echo $RESULT | jq -r '.message')"
  CLOSE_RESULT=$(belt app run agent-browser --function close --session $SESSION --input '{}')
  echo "Debug video: $(echo $CLOSE_RESULT | jq -r '.video')"
  exit 1
fi
```

### How-to video for documentation
1. Open the start page with `"record_video": true, "width": 1920, "height": 1080`.
2. Wait 1000 ms.
3. For each step, `click` the ref (for example `@e5`, `@e10`, `@e15`), then wait 500 ms.
4. Wait 1000 ms at the end. Close and read `.video`.

### Test evidence in CI/CD
```bash
TEST_NAME="${1:-e2e-test}"
SESSION=$(belt app run agent-browser --function open --session new --input '{"url": "'"$TEST_URL"'", "record_video": true}' | jq -r '.session_id')
run_test_steps $SESSION
TEST_RESULT=$?
VIDEO=$(belt app run agent-browser --function close --session $SESSION --input '{}' | jq -r '.video')
if [ -n "$CI_ARTIFACTS_DIR" ]; then
  cp "$VIDEO" "$CI_ARTIFACTS_DIR/${TEST_NAME}.webm"
fi
exit $TEST_RESULT
```

### Audit trail
Set `TASK_ID=$(date +%Y%m%d-%H%M%S)`. Record the admin task (for example on `https://admin.example.com`). After `close`, move the video: `mv "$VIDEO" "/audit/recordings/${TASK_ID}.webm"`.

## Reference

### Cursor indicator (`show_cursor`)

A red dot that follows the mouse in real time, shrinks on mousedown, stays across navigation, and shows in screenshots and video. Use for tutorials, interaction debugging, and recordings for non-technical viewers.

### Output

| Property | Value |
|---|---|
| Format | WebM (VP8/VP9) |
| Playback | All modern browsers and players |
| Resolution | Same as the viewport |
| Compression | Efficient for screen content |

### Limits

1. Recording is set per session. It cannot start or stop mid-session.
2. Long sessions use more memory.
3. Pages with complex animations give larger files.
4. No audio.
5. The video is available only after `close`.
