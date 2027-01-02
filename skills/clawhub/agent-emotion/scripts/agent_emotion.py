"""Standalone Agent Emotion CLI: emotion encoding, homeostatic state tracking, and profile management."""

from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path
from typing import Any

SCRIPTS_DIR = Path(__file__).resolve().parent
if str(SCRIPTS_DIR) not in sys.path:
    sys.path.insert(0, str(SCRIPTS_DIR))

from emotion_engine import (
    PRESETS,
    apply_post_reply_catharsis,
    get_preset,
    step_homeostatic_state,
)
from interpreter import (
    render_emotion_interpretation,
    resolve_explanation_language,
)
from onnx_encoder import (
    StandaloneOnnxEmotionEncoder,
    is_model_downloaded,
    resolve_model_repo_id,
)
from storage import (
    EmotionProfileStore,
    get_agent_emotion_home,
    get_default_model_dir,
)


def _emit(payload: dict[str, Any], exit_code: int = 0) -> None:
    print(json.dumps(payload, indent=2, ensure_ascii=False))
    if exit_code != 0:
        sys.exit(exit_code)


def _cmd_status(args: argparse.Namespace) -> None:
    store = EmotionProfileStore(args.db_path)
    model_dir = Path(args.model_dir) if args.model_dir else get_default_model_dir()
    profiles = store.list_profiles()
    default_prof = store.get_profile(None)
    _emit(
        {
            "ok": True,
            "runtime_home": str(get_agent_emotion_home()),
            "db_path": str(store.db_path),
            "model_repo": resolve_model_repo_id(),
            "model_dir": str(model_dir),
            "model_ready": is_model_downloaded(model_dir),
            "profile_count": len(profiles),
            "default_profile": default_prof["name"] if default_prof else None,
            "needs_first_profile": len(profiles) == 0,
            "available_presets": {k: v.summary for k, v in PRESETS.items()},
        }
    )


def _cmd_profile_create(args: argparse.Namespace) -> None:
    store = EmotionProfileStore(args.db_path)
    try:
        profile, became_default = store.create_profile(
            name=args.name,
            preset=args.preset,
            description=args.description or "",
            set_default=bool(args.set_default),
        )
    except ValueError as exc:
        _emit({"ok": False, "error": "invalid_profile", "message": str(exc)}, exit_code=1)
        return

    default_prof = store.get_profile(None)
    _emit(
        {
            "ok": True,
            "action": "profile_created",
            "profile": profile,
            "became_default": became_default,
            "active_default_profile": default_prof["name"] if default_prof else None,
        }
    )


def _cmd_profile_list(args: argparse.Namespace) -> None:
    store = EmotionProfileStore(args.db_path)
    profiles = store.list_profiles()
    default_prof = store.get_profile(None)
    _emit(
        {
            "ok": True,
            "profile_count": len(profiles),
            "default_profile": default_prof["name"] if default_prof else None,
            "needs_first_profile": len(profiles) == 0,
            "profiles": profiles,
        }
    )


def _cmd_profile_get(args: argparse.Namespace) -> None:
    store = EmotionProfileStore(args.db_path)
    prof = store.get_profile(args.name)
    if prof is None:
        _emit(
            {
                "ok": False,
                "error": "profile_not_found" if args.name else "no_profile",
                "needs_first_profile": store.count_profiles() == 0,
                "message": (
                    f"Profile '{args.name}' not found."
                    if args.name
                    else "No emotion profile exists yet. Ask the user to create their first Emotion Profile."
                ),
            },
            exit_code=1,
        )
        return
    _emit(
        {
            "ok": True,
            "profile": prof,
            "recent_events": store.recent_events(prof["id"], limit=args.history),
        }
    )


def _cmd_profile_set_default(args: argparse.Namespace) -> None:
    store = EmotionProfileStore(args.db_path)
    try:
        prof = store.set_default_profile(args.name)
    except KeyError as exc:
        _emit({"ok": False, "error": "profile_not_found", "message": str(exc)}, exit_code=1)
        return
    _emit(
        {
            "ok": True,
            "action": "default_profile_switched",
            "default_profile": prof["name"],
            "profile": prof,
        }
    )


def _cmd_profile_reset(args: argparse.Namespace) -> None:
    store = EmotionProfileStore(args.db_path)
    try:
        prof = store.reset_profile(args.name, include_relational=bool(args.include_relational))
    except KeyError as exc:
        _emit({"ok": False, "error": "profile_not_found", "message": str(exc)}, exit_code=1)
        return
    _emit({"ok": True, "action": "profile_reset", "profile": prof})


def _cmd_profile_delete(args: argparse.Namespace) -> None:
    store = EmotionProfileStore(args.db_path)
    try:
        res = store.delete_profile(args.name)
    except KeyError as exc:
        _emit({"ok": False, "error": "profile_not_found", "message": str(exc)}, exit_code=1)
        return
    _emit({"ok": True, "action": "profile_deleted", **res})


def _cmd_encode(args: argparse.Namespace) -> None:
    store = EmotionProfileStore(args.db_path)
    prof = store.get_profile(args.profile)
    if prof is None:
        _emit(
            {
                "ok": False,
                "error": "profile_not_found" if args.profile else "no_profile",
                "needs_first_profile": store.count_profiles() == 0,
                "message": (
                    f"Profile '{args.profile}' not found."
                    if args.profile
                    else "No emotion profile exists yet. Please create the first Emotion Profile before encoding."
                ),
            },
            exit_code=1,
        )
        return

    elapsed_hours = (
        float(args.hours_elapsed)
        if args.hours_elapsed is not None
        else store.compute_elapsed_hours(prof)
    )
    prev_assistant = (
        args.prev_assistant
        if args.prev_assistant is not None
        else str(prof.get("last_assistant_text", ""))
    )

    encoder = StandaloneOnnxEmotionEncoder(model_dir=args.model_dir)
    enc_out = encoder.encode(
        args.text,
        prev_assistant_text=prev_assistant,
        hours_since_last_turn=elapsed_hours,
    )

    preset = get_preset(prof["preset"])
    step = step_homeostatic_state(
        state_before=prof["state"],
        baseline=prof["baseline"],
        preset=preset,
        stimulus_delta=enc_out["delta"],
        observed_signals=enc_out["observed_signals"],
        hours_since_last_turn=elapsed_hours,
        relational_before=prof.get("relational"),
    )

    detected_lang, explanation_lang = resolve_explanation_language(args.text, args.lang)
    interp = render_emotion_interpretation(
        profile_name=prof["name"],
        stimulus_delta=enc_out["delta"],
        state_after=step.state_after,
        relational_after=step.relational_after,
        observed_signals=enc_out["observed_signals"],
        drive_code=step.drive_code,
        hours_since_last_turn=step.hours_since_last_turn,
        lang=explanation_lang,
    )

    turn_index = store.record_turn(
        profile_id=prof["id"],
        user_text=args.text,
        prev_assistant_text=prev_assistant,
        hours_since_last_turn=step.hours_since_last_turn,
        stimulus=enc_out,
        state_before=step.state_before,
        state_fast_after=step.state_fast_after,
        state_after=step.state_after,
        relational_after=step.relational_after,
        drive_code=step.drive_code,
        detected_lang=detected_lang,
        explanation_lang=explanation_lang,
        explanation_text=interp["summary"],
        guidance_text=interp["guidance"],
    )

    _emit(
        {
            "ok": True,
            "profile": {
                "name": prof["name"],
                "preset": prof["preset"],
                "is_default": prof["is_default"],
                "turn_index": turn_index,
            },
            "language": {
                "detected": detected_lang,
                "explanation_language": explanation_lang,
                "fallback_applied": detected_lang != explanation_lang,
            },
            "hours_since_last_turn": step.hours_since_last_turn,
            "stimulus_delta": enc_out["delta"],
            "observed_signals": enc_out["observed_signals"],
            "emotion_indices": step.state_after,
            "state_before": step.state_before,
            "effective_delta": step.effective_delta,
            "relational_indices": step.relational_after,
            "relational_before": step.relational_before,
            "relational_delta": step.relational_delta,
            "relational_oxytocin_boost": step.relational_oxytocin_boost,
            "drive": {
                "code": step.drive_code,
                "label": interp["drive_label"],
            },
            "emotion_explanation": interp["summary"],
            "impulse_explanation": interp["impulse_explanation"],
            "state_explanation": interp["state_explanation"],
            "relational_explanation": interp["relational_explanation"],
            "response_guidance": interp["guidance"],
            "encoder_latency_ms": enc_out["latency_ms"],
        }
    )


def _cmd_record_reply(args: argparse.Namespace) -> None:
    store = EmotionProfileStore(args.db_path)
    prof = store.get_profile(args.profile)
    if prof is None:
        _emit(
            {
                "ok": False,
                "error": "profile_not_found" if args.profile else "no_profile",
                "needs_first_profile": store.count_profiles() == 0,
                "message": "No matching emotion profile found.",
            },
            exit_code=1,
        )
        return
    settled = apply_post_reply_catharsis(prof["state"], prof["baseline"])
    updated = store.record_assistant_reply(
        profile_id=prof["id"],
        reply_text=args.text,
        settled_state=settled,
    )
    _emit(
        {
            "ok": True,
            "action": "reply_recorded",
            "profile": updated["name"],
            "emotion_indices": updated["state"],
        }
    )


def main() -> None:
    parser = argparse.ArgumentParser(description="Agent Emotion standalone skill CLI.")
    parser.add_argument("--db-path", default=None, help="Optional override for SQLite DB path.")
    parser.add_argument("--model-dir", default=None, help="Optional override for ONNX model dir.")
    sub = parser.add_subparsers(dest="command", required=True)

    p_status = sub.add_parser("status", help="Check runtime setup, model cache, and profiles.")
    p_status.set_defaults(func=_cmd_status)

    p_enc = sub.add_parser("encode", help="Encode a user turn, update state, and explain emotion.")
    p_enc.add_argument("--text", required=True, help="Incoming user message.")
    p_enc.add_argument("--profile", default=None, help="Optional profile name (uses default if omitted).")
    p_enc.add_argument("--prev-assistant", default=None, help="Optional previous assistant reply.")
    p_enc.add_argument(
        "--lang",
        default="auto",
        help="Explanation language: auto | en | zh | ja (unsupported languages fall back to en).",
    )
    p_enc.add_argument("--hours-elapsed", type=float, default=None, help="Optional elapsed hours override.")
    p_enc.set_defaults(func=_cmd_encode)

    p_rep = sub.add_parser(
        "record-reply",
        help="Record assistant reply as next-turn context and apply gentle homeostatic settling.",
    )
    p_rep.add_argument("--text", required=True, help="Assistant reply text.")
    p_rep.add_argument("--profile", default=None, help="Optional profile name (uses default if omitted).")
    p_rep.set_defaults(func=_cmd_record_reply)

    p_prof = sub.add_parser("profile", help="Manage named Emotion Profiles.")
    prof_sub = p_prof.add_subparsers(dest="profile_cmd", required=True)

    p_pc = prof_sub.add_parser("create", help="Create a new Emotion Profile.")
    p_pc.add_argument("--name", required=True, help="Unique profile name.")
    p_pc.add_argument(
        "--preset",
        default="balanced",
        choices=sorted(PRESETS),
        help="Personality baseline preset (default: balanced).",
    )
    p_pc.add_argument("--description", default="", help="Optional profile description.")
    p_pc.add_argument(
        "--set-default",
        action="store_true",
        help="Switch default profile to this newly created profile (first profile is always default).",
    )
    p_pc.set_defaults(func=_cmd_profile_create)

    p_pl = prof_sub.add_parser("list", help="List all Emotion Profiles.")
    p_pl.set_defaults(func=_cmd_profile_list)

    p_pg = prof_sub.add_parser("get", help="Inspect a specific or default Emotion Profile.")
    p_pg.add_argument("--name", default=None, help="Profile name (defaults to active default).")
    p_pg.add_argument("--history", type=int, default=5, help="Recent events to include.")
    p_pg.set_defaults(func=_cmd_profile_get)

    p_pd = prof_sub.add_parser("set-default", help="Switch the default Emotion Profile.")
    p_pd.add_argument("--name", required=True, help="Existing profile name.")
    p_pd.set_defaults(func=_cmd_profile_set_default)

    p_pr = prof_sub.add_parser("reset", help="Reset a profile's emotional state back to baseline.")
    p_pr.add_argument("--name", default=None, help="Profile name (defaults to active default).")
    p_pr.add_argument(
        "--include-relational",
        action="store_true",
        help="Also reset the 3-dim zero-decay slow relational ledger back to initial values.",
    )
    p_pr.set_defaults(func=_cmd_profile_reset)

    p_px = prof_sub.add_parser("delete", help="Delete an Emotion Profile.")
    p_px.add_argument("--name", required=True, help="Existing profile name.")
    p_px.set_defaults(func=_cmd_profile_delete)

    args = parser.parse_args()
    args.func(args)


if __name__ == "__main__":
    main()
