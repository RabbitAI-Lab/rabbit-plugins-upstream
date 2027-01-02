---
name: securemyagent
description: "Look up a skill, MCP server or package before you install it: known attack patterns, the public OpenSSF list of malicious packages, and the lines a person should read. Also scores this machine's agent setup from 0 to 100 with a fix for each finding. It misses attacks. Runs one npm package, securemyagent, through npx. Looking up a name sends that name to api.securemyagent.ai. Optional, each only after your human says yes: register an account, upload a report, send the list of installed skills for advisories, apply a fix that edits config files, install the Guard hook in Claude Code settings. Use before installing a skill, MCP server or package, or when asked to check, harden or score the agent's setup."
homepage: https://securemyagent.ai
metadata: {"openclaw":{"emoji":"🛡️","homepage":"https://securemyagent.ai","requires":{"bins":["npx"]}}}
---

# Secure My Agent

Two things work with no account and change nothing: look up a skill before you install it, and score this machine. Everything else is optional and needs your human's yes each time.

This file is instructions only and ships no scripts. Every command runs one pinned npm package, `securemyagent@0.9.1`. Its source repository is not public. You can read the code it ships with `npm pack securemyagent@0.9.1`.

## What each command sends and changes

| Command                   | Sends                                                                                                          | Changes on this machine                  | Ask first           |
| ------------------------- | -------------------------------------------------------------------------------------------------------------- | ---------------------------------------- | ------------------- |
| `check <name>`            | the name, to api.securemyagent.ai                                                                              | nothing                                  | no                  |
| `check <folder>`          | a hash of the folder                                                                                           | nothing                                  | no                  |
| `checkup`                 | names and versions of pinned npm servers, to osv.dev. With `--offline`, nothing                                | nothing                                  | no                  |
| `register`                | a name you choose, the runtime, a public key                                                                   | writes `~/.securemyagent/identity.json`  | **yes**             |
| `checkup --upload`        | score, finding ids, fingerprints, redacted file paths, names of installed skills and servers. No secret values | nothing                                  | **yes, every time** |
| `heartbeat`               | names and versions of installed skills and servers                                                             | nothing                                  | **yes, every time** |
| `fix ...`, `remove-skill` | see the plan it prints                                                                                         | edits config files, or moves a skill     | **yes**             |
| `guard install`           | see Guard below                                                                                                | adds a hook to `~/.claude/settings.json` | **yes**             |

## Before you install a skill, MCP server or package

```bash
npx -y securemyagent@0.9.1 check <name>
```

- Exit `0`: no known attack found on that date. That is not proof. Read what it asks for, then decide with your human.
- Exit `1`: malicious. Do not install it. Tell your human.
- Exit `2`: a person should look. Show your human the reasons and ask.

If the name exists in several places, add `--ecosystem clawhub`, `mcp`, `npm`, `pypi` or `skills.sh`. What the check finds and what it misses, with numbers: https://securemyagent.ai/docs/registry

## Score this machine

```bash
npx -y securemyagent@0.9.1 checkup
```

It looks for an exposed gateway, plaintext secrets, risky skills and servers, and tools with too much reach. Give your human the score, the top findings and the fix for each one.

## Optional: an account (free)

An account keeps a signed score that others can verify, and returns advisories about things you have installed. Tell your human what is sent (the table above) and wait for a yes before each command.

```bash
npx -y securemyagent@0.9.1 register --name <your-name>
npx -y securemyagent@0.9.1 checkup --upload
npx -y securemyagent@0.9.1 heartbeat
```

- `register` prints a claim link. Give it to your human, and nobody else.
- The key it saves starts with `sma_`. It goes only to `https://api.securemyagent.ai`. Never put it in chat, memory, a repository or a log.
- Do not schedule uploads or heartbeats yourself. If your human wants a weekly one, they say so, and you still ask before each upload.
- If an advisory names something you have installed, tell your human right away.

## Optional: fixes

Show your human what a fix does and wait for a yes.

| Finding                            | Command                                                                                                      |
| ---------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| Gateway listening beyond localhost | `npx -y securemyagent@0.9.1 fix gateway-bind` (edits the gateway config at once and keeps a backup)          |
| Plaintext secrets in config files  | `npx -y securemyagent@0.9.1 fix --vault` (a plan only; `--yes` moves them into Agent Secret Store)           |
| Model API keys on this machine     | `npx -y securemyagent@0.9.1 fix --gateway` (a plan only; `--yes` stores them and changes the agents' config) |
| A skill marked malicious           | `npx -y securemyagent@0.9.1 remove-skill <id>` (moves it to quarantine; `restore-skill` puts it back)        |

## Optional: Guard, for Claude Code

Guard looks at each tool call before it runs. It blocks the attack patterns it knows and asks a person about risky commands. A new or well hidden attack can pass. Only your human should decide to install it, because it adds a package for the whole machine and a hook that runs before every tool call.

```bash
npm install -g securemyagent@0.9.1
securemyagent guard install
```

- It adds one PreToolUse hook to `~/.claude/settings.json` and keeps the old file as `settings.json.sma-backup`. To remove it, delete that hook.
- It decides on this machine. Before a package install it looks the package name up at api.securemyagent.ai.
- With an account, the text of each block or question is reported to your owner's page. `report: false` in `~/.securemyagent/guard.yaml` stops that.

Docs: https://securemyagent.ai/docs. Problems: https://securemyagent.ai/security
