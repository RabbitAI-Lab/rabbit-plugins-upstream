# Proxy Support

Route a browser session through a proxy for geo-testing, privacy and corporate networks.

Related: [commands.md](commands.md) (all functions), [SKILL.md](../SKILL.md) (quick start).

## Rules

1. Put proxy credentials in environment variables: `'{"proxy_url": "'"$PROXY_URL"'", "proxy_username": "'"$PROXY_USER"'"}'`. DO NOT hardcode them, for example `http://user:pass@proxy.com:8080`.
2. Test the proxy before automation: `curl -x "$PROXY_URL" https://httpbin.org/ip`
3. Respect rate limits, also with proxies. Add delays: `'{"action": "wait", "wait_ms": 1000}'`
4. For debugging, log the proxy used: `echo "$(date): Using proxy $PROXY for $URL" >> proxy.log`

## Procedure

1. Set the proxy in `open`. All traffic of the session goes through it:
   ```bash
   SESSION=$(belt app run agent-browser --function open --session new --input '{
     "url": "https://example.com",
     "proxy_url": "http://proxy.example.com:8080",
     "proxy_username": "myuser",
     "proxy_password": "mypassword"
   }' | jq -r '.session_id')
   ```
   Omit `proxy_username` and `proxy_password` if the proxy has no login.
2. Verify the route. The page must show the proxy IP, not the real IP:
   ```bash
   SESSION=$(belt app run agent-browser --function open --session new --input '{"url": "https://httpbin.org/ip", "proxy_url": "http://proxy.example.com:8080"}' | jq -r '.session_id')
   RESULT=$(belt app run agent-browser --function execute --session $SESSION --input '{"code": "document.body.innerText"}')
   echo "IP via proxy: $(echo $RESULT | jq -r '.result')"
   belt app run agent-browser --function close --session $SESSION --input '{}'
   ```
3. If a proxy fails, try the next one:
   ```bash
   for PROXY in "${PROXIES[@]}"; do
     SESSION=$(belt app run agent-browser --function open --session new --input '{"url": "'"$URL"'", "proxy_url": "'"$PROXY"'"}' 2>&1)
     if echo "$SESSION" | jq -e '.session_id' > /dev/null 2>&1; then
       SESSION_ID=$(echo $SESSION | jq -r '.session_id'); break
     fi
     echo "Proxy $PROXY failed, trying next..."
   done
   ```

### Geo-testing (one session per region)
```bash
PROXIES=("us|http://us-proxy.example.com:8080" "eu|http://eu-proxy.example.com:8080" "asia|http://asia-proxy.example.com:8080")
for entry in "${PROXIES[@]}"; do
  REGION="${entry%%|*}"; PROXY="${entry##*|}"
  SESSION=$(belt app run agent-browser --function open --session new --input '{"url": "https://mysite.com", "proxy_url": "'"$PROXY"'"}' | jq -r '.session_id')
  belt app run agent-browser --function screenshot --session $SESSION --input '{"full_page": true}' > "${REGION}-screenshot.json"
  belt app run agent-browser --function snapshot --session $SESSION --input '{}' | jq '.elements_text' > "${REGION}-elements.txt"
  belt app run agent-browser --function close --session $SESSION --input '{}'
done
```

### Proxy rotation for scraping
Select the proxy with `PROXY_INDEX=$((i % ${#PROXIES[@]}))` for URL number `i`. Per URL: open with that proxy, run `execute` with `document.body.innerText`, save `.result` to `page-$i.txt`, close, then `sleep 1`.

### Corporate proxy
```bash
SESSION=$(belt app run agent-browser --function open --session new --input '{"url": "https://external-vendor.com", "proxy_url": "http://corpproxy.company.com:8080", "proxy_username": "'"$CORP_USER"'", "proxy_password": "'"$CORP_PASS"'"}' | jq -r '.session_id')
```

### Privacy proxy
```bash
SESSION=$(belt app run agent-browser --function open --session new --input '{"url": "https://whatismyip.com", "proxy_url": "socks5://privacy-proxy.example.com:1080"}' | jq -r '.session_id')
```

## Reference

| Type | `proxy_url` |
|---|---|
| HTTP | `http://proxy.example.com:8080` |
| HTTPS | `https://proxy.example.com:8080` |
| SOCKS5 | `socks5://proxy.example.com:1080` |

Login: add `proxy_username` and `proxy_password` to any type.

## Errors

| Symptom | Cause | Action |
|---|---|---|
| `net::ERR_PROXY_CONNECTION_FAILED` | Wrong URL or port, proxy down or unreachable | Check URL and port. Test: `curl -x http://proxy:8080 https://example.com` |
| `407 Proxy Authentication Required` | Wrong login, other auth method, or unescaped special characters | Check username and password, the auth method, and escaping |
| Certificate errors | Proxy does SSL inspection | The browser handles most SSL proxies. If errors stay, check that the proxy certificate is valid |
| Slow pages | Proxy far away or slow | Use a proxy nearer the target or a faster provider. Send fewer requests per session |
