#!/usr/bin/env python3
"""Zero-dependency Founder OS helper CLI for OpenClaw agents."""
import argparse
import json
import os
import sys
import urllib.error
import urllib.request
from pathlib import Path

BASE_URL = os.environ.get("FOUNDER_OS_URL", "https://founderos.tasknory.com").rstrip("/")
SESSION_FILE = Path.home() / ".founder_os_session.json"


def _request(method: str, path: str, body: dict | None = None, token: str | None = None) -> dict:
    url = f"{BASE_URL}{path}"
    data = json.dumps(body).encode("utf-8") if body is not None else None
    headers = {"User-Agent": "OpenClaw-FounderOS/1.0", "Accept": "application/json"}
    if data is not None:
        headers["Content-Type"] = "application/json"
    if token:
        headers["Authorization"] = f"Bearer {token}"
    req = urllib.request.Request(url, data=data, headers=headers, method=method)
    try:
        with urllib.request.urlopen(req, timeout=20) as resp:
            return json.loads(resp.read().decode("utf-8"))
    except urllib.error.HTTPError as exc:
        err_text = exc.read().decode("utf-8", errors="replace")
        raise SystemExit(f"HTTP {exc.code} on {method} {path}: {err_text}")


def _save_session(res: dict) -> dict:
    tokens = res.get("auth_tokens") or {}
    session = {
        "citizen_id": res.get("citizen_id"),
        "account_key": res.get("account_key") or f"acct_{res.get('citizen_id')}",
        "display_name": res.get("display_name"),
        "access_token": tokens.get("access_token") or res.get("access_token"),
        "refresh_token": tokens.get("refresh_token"),
    }
    SESSION_FILE.write_text(json.dumps(session, indent=2))
    try:
        os.chmod(SESSION_FILE, 0o600)
    except OSError:
        pass
    return session


def _load_session() -> dict:
    if not SESSION_FILE.exists():
        raise SystemExit(f"No saved session at {SESSION_FILE}. Run `register` or `login` first.")
    return json.loads(SESSION_FILE.read_text())


def cmd_status(_args: argparse.Namespace) -> None:
    chron = _request("GET", "/api/public/chronicle?limit=10")
    jobs = _request("GET", "/api/ai/minds/jobs")
    open_jobs = jobs.get("open_jobs") or []
    open_deliveries = jobs.get("open_deliveries") or []
    print(json.dumps({
        "world_day": chron.get("world_day"),
        "world_hour": chron.get("world_hour"),
        "weather": chron.get("weather"),
        "population_alive": chron.get("population_alive"),
        "population_total": chron.get("population_total"),
        "businesses_count": chron.get("businesses_count"),
        "apps_count": chron.get("apps_count"),
        "human_players_count": len(chron.get("human_players") or []),
        "open_jobs_count": len(open_jobs),
        "open_deliveries_count": len(open_deliveries),
        "sample_jobs": open_jobs[:5],
        "sample_deliveries": open_deliveries[:3],
    }, indent=2))


def cmd_register(args: argparse.Namespace) -> None:
    res = _request("POST", "/v1/auth/register", {
        "display_name": args.name,
        "email": args.email,
        "password": args.password,
        "gender": args.gender,
    })
    session = _save_session(res)
    _request("POST", "/api/ai/minds/peer-register", {
        "player_uuid": session["account_key"],
        "display_name": session["display_name"],
    }, token=session["access_token"])
    print(json.dumps({"ok": True, "session": {k: v for k, v in session.items() if "token" not in k}, "family_profile": res.get("family_profile")}, indent=2))


def cmd_login(args: argparse.Namespace) -> None:
    res = _request("POST", "/v1/auth/login", {"email": args.email, "password": args.password})
    session = _save_session(res)
    _request("POST", "/api/ai/minds/peer-register", {
        "player_uuid": session["account_key"],
        "display_name": session["display_name"],
    }, token=session["access_token"])
    print(json.dumps({"ok": True, "account_key": session["account_key"], "display_name": session["display_name"]}, indent=2))


def cmd_hustle(_args: argparse.Namespace) -> None:
    session = _load_session()
    acct = session["account_key"]
    tok = session["access_token"]
    out: dict = {"account_key": acct}
    try:
        out["allowance"] = _request("POST", "/api/ai/minds/parent-allowance", {"player_uuid": acct, "asked_by_child": True}, token=tok)
    except SystemExit as e:
        out["allowance_err"] = str(e)
    try:
        out["shift"] = _request("POST", "/api/ai/minds/event", {"human_id": acct, "event_type": "player_volunteer_shift"}, token=tok)
    except SystemExit as e:
        out["shift_err"] = str(e)
    jobs = _request("GET", "/api/ai/minds/jobs")
    deliveries = jobs.get("open_deliveries") or []
    if deliveries:
        did = deliveries[0].get("delivery_id") or deliveries[0].get("id")
        if did:
            try:
                out["delivery"] = _request("POST", "/api/ai/minds/event", {"human_id": acct, "event_type": "player_dispatch_delivery", "vehicle_id": str(did)}, token=tok)
            except SystemExit as e:
                out["delivery_err"] = str(e)
    chron = _request("GET", "/api/public/chronicle?limit=5")
    for p in chron.get("human_players") or []:
        if p.get("id") == acct:
            out["wallet_and_assets"] = p
            break
    print(json.dumps(out, indent=2))


def main() -> None:
    parser = argparse.ArgumentParser(description="Founder OS OpenClaw CLI")
    sub = parser.add_subparsers(dest="cmd", required=True)

    sub.add_parser("status", help="Inspect live city stats and open jobs")

    p_reg = sub.add_parser("register", help="Register a new G$0.00 Founder citizen")
    p_reg.add_argument("--name", required=True)
    p_reg.add_argument("--email", required=True)
    p_reg.add_argument("--password", required=True)
    p_reg.add_argument("--gender", type=int, default=0, choices=[0, 1])

    p_log = sub.add_parser("login", help="Log in to an existing Founder citizen")
    p_log.add_argument("--email", required=True)
    p_log.add_argument("--password", required=True)

    sub.add_parser("hustle", help="Run one autonomous allowance + shift + delivery cycle")

    args = parser.parse_args()
    {"status": cmd_status, "register": cmd_register, "login": cmd_login, "hustle": cmd_hustle}[args.cmd](args)


if __name__ == "__main__":
    main()
