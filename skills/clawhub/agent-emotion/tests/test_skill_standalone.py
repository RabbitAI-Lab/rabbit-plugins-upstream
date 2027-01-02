"""Standalone end-to-end verification tests for skill/agent-emotion (zero parent imports)."""

from __future__ import annotations

import json
import os
import sqlite3
import subprocess
import sys
import tempfile
from pathlib import Path

SKILL_DIR = Path(__file__).resolve().parents[1]
SCRIPTS_DIR = SKILL_DIR / "scripts"
CLI = SCRIPTS_DIR / "agent_emotion.py"
if str(SCRIPTS_DIR) not in sys.path:
    sys.path.insert(0, str(SCRIPTS_DIR))

from emotion_engine import get_preset, step_homeostatic_state
from storage import EmotionProfileStore


def _run_cli(args: list[str], env: dict[str, str], expect_ok: bool = True) -> dict:
    proc = subprocess.run(
        [sys.executable, str(CLI), *args],
        env=env,
        capture_output=True,
        text=True,
        check=False,
    )
    assert proc.stdout.strip(), f"Empty stdout. stderr={proc.stderr}"
    data = json.loads(proc.stdout)
    if expect_ok:
        assert proc.returncode == 0, f"Unexpected failure: {proc.stdout}\n{proc.stderr}"
        assert data["ok"] is True
    else:
        assert proc.returncode != 0
        assert data["ok"] is False
    return data


def run_all_tests(model_dir: str | None = None) -> None:
    with tempfile.TemporaryDirectory(prefix="agent_emotion_test_") as tmp:
        env = os.environ.copy()
        env["AGENT_EMOTION_HOME"] = tmp

        extra_model_args = ["--model-dir", model_dir] if model_dir else []

        # 1. Fresh DB status reports needs_first_profile=True
        st = _run_cli([*extra_model_args, "status"], env)
        assert st["profile_count"] == 0
        assert st["needs_first_profile"] is True
        assert st["default_profile"] is None

        # 2. Encoding before creating first profile cleanly prompts onboarding
        err = _run_cli([*extra_model_args, "encode", "--text", "Hello"], env, expect_ok=False)
        assert err["error"] == "no_profile"
        assert err["needs_first_profile"] is True

        # 3. First profile is automatically set as default even without --set-default
        p1 = _run_cli(
            ["profile", "create", "--name", "Luna", "--preset", "warm", "--description", "Warm friend"],
            env,
        )
        assert p1["became_default"] is True
        assert p1["active_default_profile"] == "Luna"
        assert p1["profile"]["is_default"] is True

        # 4. Creating a second profile WITHOUT --set-default keeps Luna as default
        p2 = _run_cli(["profile", "create", "--name", "Alex", "--preset", "direct"], env)
        assert p2["became_default"] is False
        assert p2["active_default_profile"] == "Luna"

        # 5. Creating a third profile WITH --set-default switches default to Yuki
        p3 = _run_cli(
            ["profile", "create", "--name", "Yuki", "--preset", "sensitive", "--set-default"],
            env,
        )
        assert p3["became_default"] is True
        assert p3["active_default_profile"] == "Yuki"

        # 6. Switching default without creating a new profile
        sw = _run_cli(["profile", "set-default", "--name", "Alex"], env)
        assert sw["default_profile"] == "Alex"
        lst = _run_cli(["profile", "list"], env)
        assert lst["default_profile"] == "Alex"
        assert lst["profile_count"] == 3

        # 7. Real ONNX encoding across en / zh / ja + unsupported language fallback (ko / es -> en)
        if model_dir and Path(model_dir, "model_int8.onnx").is_file():
            # Default profile (Alex) used when --profile omitted
            r_en = _run_cli(
                [
                    *extra_model_args,
                    "encode",
                    "--text",
                    "Thank you so much for staying up with me tonight!",
                ],
                env,
            )
            assert r_en["profile"]["name"] == "Alex"
            assert r_en["language"]["detected"] == "en"
            assert r_en["language"]["explanation_language"] == "en"
            assert r_en["stimulus_delta"]["dopamine_delta"] > 0.2
            assert r_en["emotion_indices"]["oxytocin"] > 0.42
            assert r_en["relational_delta"]["bond_intimacy"] > 0.0
            assert r_en["relational_indices"]["bond_intimacy"] > 0.12

            # Zero-decay verification: 72h elapsed neutral turn must NOT decay slow relational ledger
            bond_before_gap = r_en["relational_indices"]["bond_intimacy"]
            r_neutral_gap = _run_cli(
                [
                    *extra_model_args,
                    "encode",
                    "--hours-elapsed",
                    "72.0",
                    "--text",
                    "Okay, the meeting is at 10 AM tomorrow.",
                ],
                env,
            )
            assert r_neutral_gap["relational_indices"]["bond_intimacy"] == bond_before_gap

            # Chinese input -> Chinese explanation
            r_zh = _run_cli(
                [
                    *extra_model_args,
                    "encode",
                    "--profile",
                    "Luna",
                    "--text",
                    "今天真的好开心，谢谢你一直陪着我！",
                ],
                env,
            )
            assert r_zh["profile"]["name"] == "Luna"
            assert r_zh["language"]["detected"] == "zh"
            assert r_zh["language"]["explanation_language"] == "zh"
            assert "多巴胺" in r_zh["emotion_explanation"] or "愉悦度" in r_zh["emotion_explanation"]
            assert "长期关系底色" in r_zh["relational_explanation"]

            # Japanese input -> Japanese explanation
            r_ja = _run_cli(
                [
                    *extra_model_args,
                    "encode",
                    "--profile",
                    "Yuki",
                    "--text",
                    "今日は本当に疲れたよ…でも話を聞いてくれてありがとう。",
                ],
                env,
            )
            assert r_ja["language"]["detected"] == "ja"
            assert r_ja["language"]["explanation_language"] == "ja"
            assert "プロファイル" in r_ja["emotion_explanation"]
            assert "長期的な関係性" in r_ja["relational_explanation"]

            # Unsupported language (Korean) -> English explanation fallback
            r_ko = _run_cli(
                [
                    *extra_model_args,
                    "encode",
                    "--text",
                    "오늘 정말 고마워요, 덕분에 힘이 났어요!",
                ],
                env,
            )
            assert r_ko["language"]["detected"] == "ko"
            assert r_ko["language"]["explanation_language"] == "en"
            assert r_ko["language"]["fallback_applied"] is True
            assert "Profile 'Alex'" in r_ko["emotion_explanation"]

            # Unsupported language (Spanish) -> English explanation fallback
            r_es = _run_cli(
                [
                    *extra_model_args,
                    "encode",
                    "--text",
                    "¡Muchas gracias por escucharme hoy, estoy muy feliz!",
                ],
                env,
            )
            assert r_es["language"]["explanation_language"] == "en"
            assert r_es["language"]["fallback_applied"] is True

            # Record assistant reply & verify settling
            rep = _run_cli(
                ["record-reply", "--text", "Always here for you, glad today ended on a warm note."],
                env,
            )
            assert rep["profile"] == "Alex"
            prof_after = _run_cli(["profile", "get"], env)
            assert prof_after["profile"]["last_assistant_text"].startswith("Always here")

        # 8. Deleting active default promotes another remaining profile cleanly
        dl = _run_cli(["profile", "delete", "--name", "Alex"], env)
        assert dl["deleted_profile"] == "Alex"
        assert dl["new_default_profile"] in ("Luna", "Yuki")
        assert dl["remaining_profiles"] == 2

        # 9. P1-1 regression: 100 zero-dt neutral turns with high bond must NOT ratchet oxytocin
        ratchet_db = Path(tmp) / "ratchet.db"
        rstore = EmotionProfileStore(ratchet_db)
        rprof, _ = rstore.create_profile(name="Steady", preset="warm")
        warm_preset = get_preset("warm")
        zero_stim = {
            "dopamine_delta": 0.0,
            "cortisol_delta": 0.0,
            "oxytocin_delta": 0.0,
            "arousal_delta": 0.0,
            "attachment_gap_delta": 0.0,
            "self_worth_delta": 0.0,
        }
        high_rel = {"bond_intimacy": 0.78, "guardedness": 0.05, "romantic_pull": 0.45}
        with sqlite3.connect(str(ratchet_db)) as conn:
            conn.execute(
                "UPDATE profiles SET relational_json = ? WHERE id = ?",
                (json.dumps(high_rel), rprof["id"]),
            )
        first_oxy: float | None = None
        for _ in range(100):
            cur = rstore.get_profile("Steady")
            assert cur is not None
            step = step_homeostatic_state(
                state_before=cur["state"],
                baseline=cur["baseline"],
                preset=warm_preset,
                stimulus_delta=zero_stim,
                observed_signals=[],
                hours_since_last_turn=0.0,
                relational_before=cur["relational"],
            )
            assert step.relational_oxytocin_boost > 0.05
            if first_oxy is None:
                first_oxy = step.state_after["oxytocin"]
            assert step.state_after["oxytocin"] == first_oxy
            assert step.state_fast_after["oxytocin"] == warm_preset.baseline["oxytocin"]
            rstore.record_turn(
                profile_id=cur["id"],
                user_text="ok",
                prev_assistant_text="",
                hours_since_last_turn=0.0,
                stimulus={"delta": zero_stim, "observed_signals": []},
                state_before=step.state_before,
                state_fast_after=step.state_fast_after,
                state_after=step.state_after,
                relational_after=step.relational_after,
                drive_code=step.drive_code,
                detected_lang="en",
                explanation_lang="en",
                explanation_text="neutral",
                guidance_text="steady",
            )

        # 10. P2-5 regression: legacy DB migration backfills relational_json by each row's preset
        legacy_db = Path(tmp) / "legacy.db"
        with sqlite3.connect(str(legacy_db)) as conn:
            conn.executescript(
                """
                CREATE TABLE profiles (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    name TEXT NOT NULL UNIQUE COLLATE NOCASE,
                    description TEXT NOT NULL DEFAULT '',
                    preset TEXT NOT NULL DEFAULT 'balanced',
                    baseline_json TEXT NOT NULL,
                    state_json TEXT NOT NULL,
                    is_default INTEGER NOT NULL DEFAULT 0,
                    turn_count INTEGER NOT NULL DEFAULT 0,
                    last_assistant_text TEXT NOT NULL DEFAULT '',
                    created_at TEXT NOT NULL,
                    updated_at TEXT NOT NULL
                );
                CREATE TABLE emotion_events (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    profile_id INTEGER NOT NULL,
                    turn_index INTEGER NOT NULL,
                    user_text TEXT NOT NULL,
                    prev_assistant_text TEXT NOT NULL DEFAULT '',
                    hours_since_last_turn REAL NOT NULL DEFAULT 0.0,
                    stimulus_json TEXT NOT NULL,
                    state_before_json TEXT NOT NULL,
                    state_after_json TEXT NOT NULL,
                    drive_code TEXT NOT NULL,
                    detected_lang TEXT NOT NULL,
                    explanation_lang TEXT NOT NULL,
                    explanation_text TEXT NOT NULL,
                    guidance_text TEXT NOT NULL,
                    created_at TEXT NOT NULL
                );
                """
            )
            now_iso = "2026-01-01T00:00:00+00:00"
            for pname, pkey in (("LegacyWarm", "warm"), ("LegacyDirect", "direct"), ("LegacySens", "sensitive")):
                bjson = json.dumps(get_preset(pkey).baseline)
                conn.execute(
                    """
                    INSERT INTO profiles (
                        name, description, preset, baseline_json, state_json,
                        is_default, turn_count, last_assistant_text, created_at, updated_at
                    ) VALUES (?, '', ?, ?, ?, 0, 0, '', ?, ?)
                    """,
                    (pname, pkey, bjson, bjson, now_iso, now_iso),
                )

        migrated_store = EmotionProfileStore(legacy_db)
        assert migrated_store.get_profile("LegacyWarm")["relational"] == get_preset("warm").initial_relational
        assert migrated_store.get_profile("LegacyDirect")["relational"] == get_preset("direct").initial_relational
        assert migrated_store.get_profile("LegacySens")["relational"] == get_preset("sensitive").initial_relational

    print("ALL STANDALONE AGENT-EMOTION TESTS PASSED!")


if __name__ == "__main__":
    arg_model = sys.argv[1] if len(sys.argv) > 1 else None
    run_all_tests(arg_model)
