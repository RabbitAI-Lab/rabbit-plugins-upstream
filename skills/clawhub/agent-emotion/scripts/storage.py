"""Standalone SQLite storage for Agent Emotion profiles and turn audit logs."""

from __future__ import annotations

import json
import os
import sqlite3
from datetime import UTC, datetime
from pathlib import Path
from typing import Any

from emotion_engine import EMOTION_DIMS, RELATIONAL_DIMS, get_preset


def get_agent_emotion_home() -> Path:
    """Resolve user-scoped runtime home (~/.agent-emotion or AGENT_EMOTION_HOME)."""
    override = os.environ.get("AGENT_EMOTION_HOME", "").strip()
    return Path(override).expanduser().resolve() if override else (Path.home() / ".agent-emotion")


def get_default_db_path() -> Path:
    return get_agent_emotion_home() / "agent_emotion.db"


def get_default_model_dir() -> Path:
    return get_agent_emotion_home() / "models" / "hemo-stimulus-mdeberta-v3-int8"


def _utc_now_iso() -> str:
    return datetime.now(UTC).isoformat()


def _parse_iso(ts: str) -> datetime:
    dt = datetime.fromisoformat(ts)
    if dt.tzinfo is None:
        dt = dt.replace(tzinfo=UTC)
    return dt


class EmotionProfileStore:
    """SQLite persistence layer for named emotion profiles and per-turn history."""

    def __init__(self, db_path: str | Path | None = None) -> None:
        self.db_path = Path(db_path) if db_path is not None else get_default_db_path()
        self.db_path.parent.mkdir(parents=True, exist_ok=True)
        self._init_schema()

    def _connect(self) -> sqlite3.Connection:
        conn = sqlite3.connect(str(self.db_path))
        conn.row_factory = sqlite3.Row
        conn.execute("PRAGMA foreign_keys = ON;")
        return conn

    def _init_schema(self) -> None:
        with self._connect() as conn:
            conn.executescript(
                """
                CREATE TABLE IF NOT EXISTS profiles (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    name TEXT NOT NULL UNIQUE COLLATE NOCASE,
                    description TEXT NOT NULL DEFAULT '',
                    preset TEXT NOT NULL DEFAULT 'balanced',
                    baseline_json TEXT NOT NULL,
                    state_json TEXT NOT NULL,
                    relational_json TEXT NOT NULL DEFAULT '{"bond_intimacy": 0.15, "guardedness": 0.10, "romantic_pull": 0.05}',
                    is_default INTEGER NOT NULL DEFAULT 0,
                    turn_count INTEGER NOT NULL DEFAULT 0,
                    last_assistant_text TEXT NOT NULL DEFAULT '',
                    created_at TEXT NOT NULL,
                    updated_at TEXT NOT NULL
                );

                CREATE TABLE IF NOT EXISTS emotion_events (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    profile_id INTEGER NOT NULL,
                    turn_index INTEGER NOT NULL,
                    user_text TEXT NOT NULL,
                    prev_assistant_text TEXT NOT NULL DEFAULT '',
                    hours_since_last_turn REAL NOT NULL DEFAULT 0.0,
                    stimulus_json TEXT NOT NULL,
                    state_before_json TEXT NOT NULL,
                    state_after_json TEXT NOT NULL,
                    relational_after_json TEXT NOT NULL DEFAULT '{"bond_intimacy": 0.15, "guardedness": 0.10, "romantic_pull": 0.05}',
                    drive_code TEXT NOT NULL,
                    detected_lang TEXT NOT NULL,
                    explanation_lang TEXT NOT NULL,
                    explanation_text TEXT NOT NULL,
                    guidance_text TEXT NOT NULL,
                    created_at TEXT NOT NULL,
                    FOREIGN KEY (profile_id) REFERENCES profiles(id) ON DELETE CASCADE
                );

                CREATE INDEX IF NOT EXISTS idx_events_profile_turn
                    ON emotion_events(profile_id, turn_index DESC);
                """
            )
            # Non-destructive migration for existing databases created before 3-dim slow ledger
            prof_cols = {
                row[1] for row in conn.execute("PRAGMA table_info(profiles)").fetchall()
            }
            if "relational_json" not in prof_cols:
                conn.execute(
                    """
                    ALTER TABLE profiles ADD COLUMN relational_json TEXT NOT NULL
                    DEFAULT '{"bond_intimacy": 0.15, "guardedness": 0.10, "romantic_pull": 0.05}'
                    """
                )
                # Backfill each legacy profile using its own preset's initial_relational
                for row in conn.execute("SELECT id, preset FROM profiles").fetchall():
                    try:
                        rel_init = get_preset(str(row["preset"])).initial_relational
                    except ValueError:
                        rel_init = get_preset("balanced").initial_relational
                    conn.execute(
                        "UPDATE profiles SET relational_json = ? WHERE id = ?",
                        (json.dumps(rel_init, ensure_ascii=False), int(row["id"])),
                    )
            ev_cols = {
                row[1] for row in conn.execute("PRAGMA table_info(emotion_events)").fetchall()
            }
            if "relational_after_json" not in ev_cols:
                conn.execute(
                    """
                    ALTER TABLE emotion_events ADD COLUMN relational_after_json TEXT NOT NULL
                    DEFAULT '{"bond_intimacy": 0.15, "guardedness": 0.10, "romantic_pull": 0.05}'
                    """
                )
                conn.execute(
                    """
                    UPDATE emotion_events
                    SET relational_after_json = COALESCE(
                        (SELECT p.relational_json FROM profiles p WHERE p.id = emotion_events.profile_id),
                        relational_after_json
                    )
                    """
                )

    @staticmethod
    def _row_to_profile(row: sqlite3.Row) -> dict[str, Any]:
        return {
            "id": int(row["id"]),
            "name": str(row["name"]),
            "description": str(row["description"]),
            "preset": str(row["preset"]),
            "baseline": json.loads(row["baseline_json"]),
            "state": json.loads(row["state_json"]),
            "relational": json.loads(row["relational_json"]),
            "is_default": bool(row["is_default"]),
            "turn_count": int(row["turn_count"]),
            "last_assistant_text": str(row["last_assistant_text"]),
            "created_at": str(row["created_at"]),
            "updated_at": str(row["updated_at"]),
        }

    def count_profiles(self) -> int:
        with self._connect() as conn:
            row = conn.execute("SELECT COUNT(*) AS cnt FROM profiles").fetchone()
            return int(row["cnt"]) if row else 0

    def list_profiles(self) -> list[dict[str, Any]]:
        with self._connect() as conn:
            rows = conn.execute(
                "SELECT * FROM profiles ORDER BY is_default DESC, updated_at DESC, id ASC"
            ).fetchall()
            return [self._row_to_profile(r) for r in rows]

    def get_profile(self, name: str | None = None) -> dict[str, Any] | None:
        with self._connect() as conn:
            if name and name.strip():
                row = conn.execute(
                    "SELECT * FROM profiles WHERE name = ? COLLATE NOCASE",
                    (name.strip(),),
                ).fetchone()
            else:
                row = conn.execute(
                    "SELECT * FROM profiles WHERE is_default = 1 LIMIT 1"
                ).fetchone()
                if row is None:
                    row = conn.execute(
                        "SELECT * FROM profiles ORDER BY updated_at DESC, id ASC LIMIT 1"
                    ).fetchone()
            return self._row_to_profile(row) if row is not None else None

    def create_profile(
        self,
        *,
        name: str,
        preset: str = "balanced",
        description: str = "",
        set_default: bool = False,
    ) -> tuple[dict[str, Any], bool]:
        """Create a new Emotion Profile.

        If this is the very first profile in the database, it is ALWAYS set as the default profile.
        Returns `(profile_dict, became_default)`.
        """
        clean_name = name.strip()
        if not clean_name:
            raise ValueError("Profile name must not be empty.")
        spec = get_preset(preset)
        now = _utc_now_iso()
        baseline_json = json.dumps(spec.baseline, ensure_ascii=False)
        state_json = json.dumps(spec.baseline, ensure_ascii=False)
        relational_json = json.dumps(spec.initial_relational, ensure_ascii=False)

        with self._connect() as conn:
            existing = conn.execute(
                "SELECT id FROM profiles WHERE name = ? COLLATE NOCASE",
                (clean_name,),
            ).fetchone()
            if existing is not None:
                raise ValueError(f"Profile '{clean_name}' already exists.")

            total = int(conn.execute("SELECT COUNT(*) FROM profiles").fetchone()[0])
            make_default = True if total == 0 else bool(set_default)
            if make_default:
                conn.execute("UPDATE profiles SET is_default = 0 WHERE is_default = 1")

            cur = conn.execute(
                """
                INSERT INTO profiles (
                    name, description, preset, baseline_json, state_json, relational_json,
                    is_default, turn_count, last_assistant_text, created_at, updated_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, 0, '', ?, ?)
                """,
                (
                    clean_name,
                    description.strip(),
                    spec.name,
                    baseline_json,
                    state_json,
                    relational_json,
                    1 if make_default else 0,
                    now,
                    now,
                ),
            )
            row = conn.execute("SELECT * FROM profiles WHERE id = ?", (cur.lastrowid,)).fetchone()
            assert row is not None
            return self._row_to_profile(row), make_default

    def set_default_profile(self, name: str) -> dict[str, Any]:
        clean_name = name.strip()
        with self._connect() as conn:
            row = conn.execute(
                "SELECT * FROM profiles WHERE name = ? COLLATE NOCASE",
                (clean_name,),
            ).fetchone()
            if row is None:
                raise KeyError(f"Profile '{clean_name}' not found.")
            conn.execute("UPDATE profiles SET is_default = 0 WHERE is_default = 1")
            conn.execute("UPDATE profiles SET is_default = 1 WHERE id = ?", (row["id"],))
            updated = conn.execute("SELECT * FROM profiles WHERE id = ?", (row["id"],)).fetchone()
            assert updated is not None
            return self._row_to_profile(updated)

    def reset_profile(
        self, name: str | None = None, *, include_relational: bool = False
    ) -> dict[str, Any]:
        prof = self.get_profile(name)
        if prof is None:
            raise KeyError("No matching profile found to reset.")
        now = _utc_now_iso()
        spec = get_preset(prof["preset"])
        with self._connect() as conn:
            if include_relational:
                conn.execute(
                    """
                    UPDATE profiles
                    SET state_json = baseline_json, relational_json = ?,
                        last_assistant_text = '', updated_at = ?
                    WHERE id = ?
                    """,
                    (json.dumps(spec.initial_relational, ensure_ascii=False), now, prof["id"]),
                )
            else:
                conn.execute(
                    """
                    UPDATE profiles
                    SET state_json = baseline_json, last_assistant_text = '', updated_at = ?
                    WHERE id = ?
                    """,
                    (now, prof["id"]),
                )
            updated = conn.execute("SELECT * FROM profiles WHERE id = ?", (prof["id"],)).fetchone()
            assert updated is not None
            return self._row_to_profile(updated)

    def delete_profile(self, name: str) -> dict[str, Any]:
        clean_name = name.strip()
        with self._connect() as conn:
            row = conn.execute(
                "SELECT * FROM profiles WHERE name = ? COLLATE NOCASE",
                (clean_name,),
            ).fetchone()
            if row is None:
                raise KeyError(f"Profile '{clean_name}' not found.")
            was_default = bool(row["is_default"])
            deleted_name = str(row["name"])
            conn.execute("DELETE FROM profiles WHERE id = ?", (row["id"],))

            new_default_name: str | None = None
            if was_default:
                nxt = conn.execute(
                    "SELECT id, name FROM profiles ORDER BY updated_at DESC, id ASC LIMIT 1"
                ).fetchone()
                if nxt is not None:
                    conn.execute("UPDATE profiles SET is_default = 1 WHERE id = ?", (nxt["id"],))
                    new_default_name = str(nxt["name"])
            return {
                "deleted_profile": deleted_name,
                "new_default_profile": new_default_name,
                "remaining_profiles": int(conn.execute("SELECT COUNT(*) FROM profiles").fetchone()[0]),
            }

    def compute_elapsed_hours(self, profile: dict[str, Any]) -> float:
        if int(profile.get("turn_count", 0)) == 0:
            return 0.0
        last_dt = _parse_iso(str(profile["updated_at"]))
        now_dt = datetime.now(UTC)
        return max(0.0, (now_dt - last_dt).total_seconds() / 3600.0)

    def record_turn(
        self,
        *,
        profile_id: int,
        user_text: str,
        prev_assistant_text: str,
        hours_since_last_turn: float,
        stimulus: dict[str, Any],
        state_before: dict[str, float],
        state_after: dict[str, float],
        relational_after: dict[str, float],
        drive_code: str,
        detected_lang: str,
        explanation_lang: str,
        explanation_text: str,
        guidance_text: str,
        state_fast_after: dict[str, float] | None = None,
    ) -> int:
        now = _utc_now_iso()
        clean_display_state = {d: round(float(state_after[d]), 4) for d in EMOTION_DIMS}
        persisted_src = state_fast_after if state_fast_after is not None else state_after
        clean_persisted_state = {d: round(float(persisted_src[d]), 4) for d in EMOTION_DIMS}
        clean_rel = {d: round(float(relational_after[d]), 4) for d in RELATIONAL_DIMS}
        with self._connect() as conn:
            row = conn.execute(
                "SELECT turn_count FROM profiles WHERE id = ?", (profile_id,)
            ).fetchone()
            if row is None:
                raise KeyError(f"Profile id {profile_id} not found.")
            turn_index = int(row["turn_count"]) + 1
            conn.execute(
                """
                UPDATE profiles
                SET state_json = ?, relational_json = ?, turn_count = ?, updated_at = ?
                WHERE id = ?
                """,
                (
                    json.dumps(clean_persisted_state, ensure_ascii=False),
                    json.dumps(clean_rel, ensure_ascii=False),
                    turn_index,
                    now,
                    profile_id,
                ),
            )
            conn.execute(
                """
                INSERT INTO emotion_events (
                    profile_id, turn_index, user_text, prev_assistant_text,
                    hours_since_last_turn, stimulus_json, state_before_json,
                    state_after_json, relational_after_json, drive_code, detected_lang,
                    explanation_lang, explanation_text, guidance_text, created_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    profile_id,
                    turn_index,
                    user_text,
                    prev_assistant_text,
                    float(hours_since_last_turn),
                    json.dumps(stimulus, ensure_ascii=False),
                    json.dumps(state_before, ensure_ascii=False),
                    json.dumps(clean_display_state, ensure_ascii=False),
                    json.dumps(clean_rel, ensure_ascii=False),
                    drive_code,
                    detected_lang,
                    explanation_lang,
                    explanation_text,
                    guidance_text,
                    now,
                ),
            )
            return turn_index

    def record_assistant_reply(
        self,
        *,
        profile_id: int,
        reply_text: str,
        settled_state: dict[str, float],
    ) -> dict[str, Any]:
        now = _utc_now_iso()
        clean_state = {d: round(float(settled_state[d]), 4) for d in EMOTION_DIMS}
        with self._connect() as conn:
            conn.execute(
                """
                UPDATE profiles
                SET last_assistant_text = ?, state_json = ?, updated_at = ?
                WHERE id = ?
                """,
                (reply_text.strip(), json.dumps(clean_state, ensure_ascii=False), now, profile_id),
            )
            row = conn.execute("SELECT * FROM profiles WHERE id = ?", (profile_id,)).fetchone()
            assert row is not None
            return self._row_to_profile(row)

    def recent_events(self, profile_id: int, limit: int = 5) -> list[dict[str, Any]]:
        with self._connect() as conn:
            rows = conn.execute(
                """
                SELECT turn_index, user_text, drive_code, detected_lang, explanation_lang,
                       explanation_text, created_at
                FROM emotion_events
                WHERE profile_id = ?
                ORDER BY turn_index DESC
                LIMIT ?
                """,
                (profile_id, max(1, int(limit))),
            ).fetchall()
            return [dict(r) for r in rows]
