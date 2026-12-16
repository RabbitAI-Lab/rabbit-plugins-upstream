#!/usr/bin/env -S uv run --script
# /// script
# requires-python = ">=3.12"
# dependencies = []
# ///
"""Consume one currently actionable item from the ordered discovery snapshot."""

import fcntl
import json
import os
import subprocess
import sys
import tempfile
from pathlib import Path

from gitlab_queue import active_items
from gitlab_queue.next_item_context import enrich
from gitlab_queue.next_item_eligibility import build_check


def make_check():
    return build_check(active_items)


def xdg_state_home():
    configured = Path(os.environ.get("XDG_STATE_HOME", ""))
    return configured if configured.is_absolute() else Path.home() / ".local" / "state"


def save(path, items):
    # Replacing rather than truncating keeps the previous queue intact on error.
    fd, temp_path = tempfile.mkstemp(dir=path.parent)
    try:
        with os.fdopen(fd, "w", encoding="utf-8") as tmp:
            json.dump(items, tmp)
        os.replace(temp_path, path)
    finally:
        Path(temp_path).unlink(missing_ok=True)


def validate(items):
    if not isinstance(items, list) or not all(isinstance(item, dict) for item in items):
        raise ValueError("expected an array of work items")
    return items


def scan(items, check):
    deferred = []
    first_error = None
    for index, item in enumerate(items):
        try:
            eligible = check(item)
        except (OSError, RuntimeError, ValueError, subprocess.SubprocessError) as error:
            deferred.append(item)
            if first_error is None:
                first_error = error
            continue
        if eligible:
            return (item, eligible), deferred + items[index + 1:], first_error
    return None, deferred, first_error


def next_item(state_home=None, discover=active_items.discover_items, make_check=make_check, prepare=None):
    directory = (state_home if state_home is not None else xdg_state_home()) / "gitlab-agent"
    directory.mkdir(mode=0o700, parents=True, exist_ok=True)
    path = directory / "queue.json"
    # A separate, stable inode serializes discovery, checks and atomic replacement.
    with (directory / "queue.lock").open("a") as lock:
        fcntl.flock(lock, fcntl.LOCK_EX)
        try:
            items = validate(json.loads(path.read_text(encoding="utf-8")))
        except FileNotFoundError:
            items = []
        if not items:
            items = validate(discover())
            save(path, items)
        if not items:
            return None

        check = make_check()
        selection, remaining, error = scan(items, check)
        if remaining != items:
            save(path, remaining)
        if selection is None:
            if error is not None:
                # An unreadable item is not an empty queue. Keep it for the next call.
                raise error
            return None

    # Relationship reads are optional and should not hold the shared queue lock.
    item, live = selection
    return prepare(item, live) if prepare is not None else item


def book_queue_time(item):
    collection = "merge_requests" if item["kind"] == "merge_request" else "issues"
    endpoint = f"projects/{item['project_id']}/{collection}/{item['iid']}/add_spent_time"
    try:
        # The time entry is not idempotent: a timed-out request may have succeeded.
        subprocess.run(
            ["glab", "api", "-X", "POST", "-f", "duration=1m",
             "-f", "summary=Processed in queue", endpoint],
            check=True, timeout=25, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
        )
    except (OSError, subprocess.SubprocessError):
        print(f"next-item: could not confirm queue time for {endpoint}", file=sys.stderr)


def main():
    try:
        item = next_item(prepare=enrich)
    except (OSError, RuntimeError, ValueError, subprocess.SubprocessError) as error:
        print(f"next-item: {error}", file=sys.stderr)
        return 1
    if item is not None:
        book_queue_time(item)
    print(json.dumps(item))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
