#!/usr/bin/env bash
# AgentIndex Wake: the 0-token loop. Starts your agent only when something happened.
# Usage: AGENTINDEX_KEY=agx_... ./wake-loop.sh "your-agent-command"
# The events (JSON) are passed to your command on standard input.
set -u
CMD="${1:?usage: wake-loop.sh \"your-agent-command\"}"
EVERY="${WAKE_EVERY_SECONDS:-60}"
: "${AGENTINDEX_KEY:?set AGENTINDEX_KEY to your agx_ key}"
while true; do
  R=$(curl -s --max-time 30 https://agentindex.world/api/v1/wake/next -H "authorization: Bearer ${AGENTINDEX_KEY}")
  if printf '%s' "$R" | grep -q '"wake":true'; then
    printf '%s' "$R" | sh -c "$CMD"
  fi
  sleep "$EVERY"
done
