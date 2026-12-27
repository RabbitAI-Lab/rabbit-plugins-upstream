#!/bin/sh
# Install the long-task-handoff helper scripts into a workspace scripts/ directory.
# usage: ./install.sh [target-scripts-dir] [--channel qqbot --to <chat-target>]
set -e
TARGET="${1:-$HOME/.openclaw/workspace/scripts}"
shift 2>/dev/null || true
mkdir -p "$TARGET"
DIR=$(cd "$(dirname "$0")" && pwd)
for f in jobq.py task_stage.py video_job.py video_job_watch.py; do
  if [ -f "$TARGET/$f" ]; then cp "$TARGET/$f" "$TARGET/$f.bak.$(date +%Y%m%d%H%M%S)"; fi
  cp "$DIR/scripts/$f" "$TARGET/$f"
  chmod +x "$TARGET/$f"
done
echo "installed into $TARGET"
if [ "$1" = "--channel" ] && [ -n "$2" ] && [ -n "$3" ]; then
  cat > "$TARGET/../worker-cron.json" <<JSON
{
  "name": "jobq-worker",
  "schedule": { "kind": "every", "everyMs": 300000 },
  "sessionTarget": "isolated",
  "payload": { "kind": "agentTurn", "message": "Run: $TARGET/jobq.py reap && $TARGET/jobq.py next --worker W1" },
  "delivery": { "mode": "announce", "channel": "$2", "to": "$3" }
}
JSON
  echo "wrote worker-cron.json"
fi
