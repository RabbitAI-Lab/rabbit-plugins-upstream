# Authentication and setup

## Procedure

1. Install: `curl -fsSL https://cli.inference.sh | sh`
2. Log in: `belt login`. A browser opens. belt stores the credentials locally.
3. Non-interactive login: `belt login --key <api-key>`.
4. If there is no TTY, `belt login` prints a URL and the browser shows a claim code. Within 5 minutes, run `belt login --code <code>` on the same machine.
5. Check the login: `belt me`. It prints your user info.

## API key variable

For CI/CD, scripts and agents, set the key. belt reads it on each command; no login is necessary.
```bash
export INFERENCE_API_KEY=your-api-key
```
- The SDKs and curl examples read the same variable.
- `INFSH_API_KEY` still works but is deprecated. Older belt versions read only `INFSH_API_KEY`.
- The variable overrides the config file.

## Update

Run `belt update`, or install again with `curl -fsSL https://cli.inference.sh | sh`.

## Errors

| Symptom | Action |
|---|---|
| "not authenticated" | Log in: `belt login` |
| "command not found" | Install the CLI again or add it to PATH |
| "API key invalid" | Check `INFERENCE_API_KEY` or log in again |

## Docs

- [CLI setup](https://inference.sh/docs/extend/cli-setup)
- [API authentication](https://inference.sh/docs/api/authentication)
- [Secrets](https://inference.sh/docs/secrets/overview)
