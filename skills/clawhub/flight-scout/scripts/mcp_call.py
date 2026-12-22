#!/usr/bin/env python3
"""Call Flight Scout MCP (keyless trial) and print JSON result.
Usage: python3 mcp_call.py <tool> '<json-args>'
Tools: search_airports, search_flights, search_fare_calendar,
       explore_destinations, search_hidden_city_flights
Optional env FLIGHT_SCOUT_API_KEY for higher limits."""
import http.client, json, os, sys, urllib.request

URL = "https://www.flightscout.fly/mcp"

def rpc(method, params, rid, session=None):
    headers = {"Content-Type": "application/json",
               "Accept": "application/json, text/event-stream",
               "User-Agent": "FlightScout-WorkBuddy-Skill/1.1.0"}
    key = os.environ.get("FLIGHT_SCOUT_API_KEY")
    if key:
        headers["X-API-Key"] = key
    if session:
        headers["Mcp-Session-Id"] = session
    req = urllib.request.Request(URL, data=json.dumps(
        {"jsonrpc": "2.0", "id": rid, "method": method, "params": params}).encode(),
        headers=headers)
    with urllib.request.urlopen(req, timeout=60) as r:
        session = r.headers.get("Mcp-Session-Id") or session
        try:
            raw = r.read().decode()
        except http.client.IncompleteRead as e:
            raw = e.partial.decode()
    for line in raw.splitlines():
        if line.startswith("data:"):
            return json.loads(line[5:]), session
    return json.loads(raw), session

def main():
    if len(sys.argv) < 3:
        print(__doc__); sys.exit(2)
    tool, args = sys.argv[1], json.loads(sys.argv[2])
    for attempt in range(3):
        try:
            return run(tool, args)
        except Exception:
            if attempt == 2:
                raise
def run(tool, args):
    _, session = rpc("initialize", {"protocolVersion": "2025-03-26",
        "capabilities": {}, "clientInfo": {"name": "workbuddy-flight-scout", "version": "1.1.0"}}, 1)
    result, _ = rpc("tools/call", {"name": tool, "arguments": args}, 2, session)
    print(json.dumps(result, ensure_ascii=False, indent=2))

if __name__ == "__main__":
    main()
