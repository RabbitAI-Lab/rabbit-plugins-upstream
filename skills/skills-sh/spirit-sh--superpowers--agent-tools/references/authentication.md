# Authentication & Setup

1. Install: `curl -fsSL https://cli.inference.sh | sh`
2. Log in: `belt login`. A browser opens. belt stores the credentials locally.
3. Verify: `belt me` prints the user info.
4. For CI/CD or scripts, set the key:
   ```bash
   export INFERENCE_API_KEY=your-api-key
   ```
   The SDKs and curl examples read the same variable. It overrides the config file. `INFSH_API_KEY` is deprecated but works; older belt versions read only `INFSH_API_KEY`.
5. Update: `belt update`, or run the install command again.

## Errors

| Error | Action |
|---|---|
| "not authenticated" | Log in: `belt login` |
| "command not found" | Install again or add the binary to PATH |
| "API key invalid" | Check `INFERENCE_API_KEY` or log in again |

## Documentation

https://inference.sh/docs/extend/cli-setup, https://inference.sh/docs/api/authentication, https://inference.sh/docs/secrets/overview
