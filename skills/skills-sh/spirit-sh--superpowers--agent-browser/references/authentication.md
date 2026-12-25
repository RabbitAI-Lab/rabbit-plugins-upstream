# Authentication Patterns

Log in with forms, OAuth and 2FA, then browse as the logged-in user.

Related: [session-management.md](session-management.md) (sessions), [SKILL.md](../SKILL.md) (quick start).

## Rules

1. DO NOT hardcode credentials. Pass them from environment variables: `"text": "'"$PASSWORD"'"`.
2. Load secrets from a secure source: `export PASSWORD=$(cat /path/to/secure/password)` or `export PASSWORD=$(vault read -field=password secret/app)`.
3. DO NOT log passwords or other secrets. Logging the username is acceptable.
4. Record video only when debugging. Video can capture sensitive data.
5. Close sessions after use: `trap 'belt app run agent-browser --function close --session $SESSION --input "{}" 2>/dev/null' EXIT`
6. Always verify that the login worked (see Verify login).

## Procedure

### Form login
1. Open the login page:
   ```bash
   SESSION=$(belt app run agent-browser --function open --session new --input '{"url": "https://app.example.com/login"}' | jq -r '.session_id')
   # Expected: @e1 [input type="email"], @e2 [input type="password"], @e3 [button] "Sign In"
   ```
2. Fill the fields, submit, wait for the redirect:
   ```bash
   belt app run agent-browser --function interact --session $SESSION --input '{"action": "fill", "ref": "@e1", "text": "user@example.com"}'
   belt app run agent-browser --function interact --session $SESSION --input '{"action": "fill", "ref": "@e2", "text": "'"$PASSWORD"'"}'
   belt app run agent-browser --function interact --session $SESSION --input '{"action": "click", "ref": "@e3"}'
   belt app run agent-browser --function interact --session $SESSION --input '{"action": "wait", "wait_ms": 2000}'
   ```
3. Verify the login (below).

### OAuth / SSO (Google, GitHub, etc.)
1. Open the provider route, for example `https://app.example.com/auth/google`.
2. Wait 3000 ms for the redirect. Take a snapshot and read `elements_text`.
3. Fill the email (`@e1`) and click Next (`@e2`).
4. Wait 2000 ms. Take a new snapshot.
5. Fill the password from `$GOOGLE_PASSWORD` (`@e1`) and click Sign in (`@e2`).
6. Wait 5000 ms for the redirect to the app. Take a snapshot and check `.url`.

Refs change between steps. Use the refs from the latest snapshot.

### 2FA with a TOTP code
```bash
RESULT=$(belt app run agent-browser --function snapshot --session $SESSION --input '{}')
ELEMENTS=$(echo $RESULT | jq -r '.elements_text')
if echo "$ELEMENTS" | grep -qi "verification\|2fa\|authenticator"; then
  TOTP_CODE=$(oathtool --totp -b "$TOTP_SECRET")   # requires oathtool
  belt app run agent-browser --function interact --session $SESSION --input '{"action": "fill", "ref": "@e1", "text": "'"$TOTP_CODE"'"}'
  belt app run agent-browser --function interact --session $SESSION --input '{"action": "click", "ref": "@e2"}'
fi
```

### 2FA by SMS or hardware token
A person must enter the code. Open the session with `"record_video": true` so the user can see the prompt. At the 2FA step, ask for the code:
```bash
echo "2FA code sent. Enter the code:"
read -r CODE
belt app run agent-browser --function interact --session $SESSION --input '{"action": "fill", "ref": "@e1", "text": "'"$CODE"'"}'
```

### Reuse a logged-in session
Sessions keep cookies. Log in once, then pass the same session to later work. To reuse it, do not close it.
```bash
login() {
  SESSION=$(belt app run agent-browser --function open --session new --input '{"url": "https://app.example.com/login"}' | jq -r '.session_id')
  # ... login steps ...
  echo $SESSION
}
do_work() {
  belt app run agent-browser --function interact --session $1 --input '{"action": "goto", "url": "https://app.example.com/dashboard"}'
  belt app run agent-browser --function snapshot --session $1 --input '{}'
}
SESSION=$(login)
do_work $SESSION
```

### Read cookies
```bash
RESULT=$(belt app run agent-browser --function execute --session $SESSION --input '{"code": "document.cookie"}')
COOKIES=$(echo $RESULT | jq -r '.result')
# Resource URLs loaded by the page:
belt app run agent-browser --function execute --session $SESSION --input '{"code": "JSON.stringify(performance.getEntriesByType(\"resource\").map(r => r.name))"}'
```

### Verify login
```bash
URL=$(echo $RESULT | jq -r '.url')
if [[ "$URL" == *"/login"* ]] || [[ "$URL" == *"/signin"* ]]; then
  echo "ERROR: Login failed"; exit 1
fi
ELEMENTS=$(echo $RESULT | jq -r '.elements_text')
if ! echo "$ELEMENTS" | grep -q "Logout\|Dashboard\|Welcome"; then
  echo "ERROR: Not authenticated"; exit 1
fi
```
