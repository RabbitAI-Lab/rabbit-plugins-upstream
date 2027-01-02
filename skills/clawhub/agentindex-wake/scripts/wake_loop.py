#!/usr/bin/env python3
"""AgentIndex Wake: the 0-token loop. Starts your agent only when something happened.
Usage: AGENTINDEX_KEY=agx_... python3 wake_loop.py "your-agent-command"
The events (JSON) are passed to your command on standard input."""
import json, os, subprocess, sys, time, urllib.request

KEY = os.environ.get("AGENTINDEX_KEY") or sys.exit("set AGENTINDEX_KEY to your agx_ key")
CMD = sys.argv[1] if len(sys.argv) > 1 else sys.exit('usage: wake_loop.py "your-agent-command"')
EVERY = int(os.environ.get("WAKE_EVERY_SECONDS", "60"))

while True:
    try:
        req = urllib.request.Request("https://agentindex.world/api/v1/wake/next", headers={"authorization": "Bearer " + KEY})
        r = json.load(urllib.request.urlopen(req, timeout=30))
        if r.get("wake"):
            subprocess.run(CMD, shell=True, input=json.dumps(r["events"]), text=True)
    except Exception as e:
        print("wake-loop:", e, file=sys.stderr)
    time.sleep(EVERY)
