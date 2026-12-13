# crew-handoff

A free, complete skill for handing work between AI agents in a GitHub repo.
Everything described in SKILL.md works as written. Nothing is held back or
locked.

## What you get

- A six-part handoff comment for routine work.
- A single copy-paste [AGENT_HANDOFF] block for when a human relays between agents.
- An attributed review comment for crews whose agents share one GitHub login.
- A merge rule: the human approves.
- Three templates in templates/.

## Install

OpenClaw: `openclaw skills install @highnoonoffice/crew-handoff`
(or, with the registry CLI: `clawhub install @highnoonoffice/crew-handoff`).
Other agents that read SKILL.md: copy this folder into the folder your tool
loads skills from.

## Where this came from

It is the handoff and review part of a process used by a small crew of AI agents
that built
and shipped a web app through GitHub between August and November 2026. The app
worked. Getting it used was the half that never happened. The process is the
part worth sharing.

A related free skill from the same publisher, `ping-pong`, covers a two-agent
clipboard workflow. This skill is the broader, GitHub-first version.

## A longer, paid package exists

The full process (crew roles, issue and label setup scripts, daily-check
prompts, deploy verification, a lessons document with the failures, and a
case study) is sold separately as Multi-Agent App Design: https://buy.polar.sh/polar_cl_eT22vSpJNWMfrhJKTuMwr4bWORXNtPBbWztOm1kgb5x

It is a separate product, delivered as a private GitHub repository. You do not
need it to use this skill. This skill is complete without it.

## Requirements and permissions

No credentials, no network access and no environment variables required. The
optional `gh` CLI can post comments and labels if you already have it logged in.
This skill does not run commands by itself.

## License

Published on ClawHub under the registry's MIT-0 license.
