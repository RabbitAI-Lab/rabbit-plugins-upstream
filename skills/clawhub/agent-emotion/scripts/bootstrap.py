"""Standalone first-time installer for Agent Emotion skill.

Creates skill-local `.venv`, installs minimal pure-CPU dependencies (`requirements.txt`),
downloads `jiangsier/hemo-stimulus-mdeberta-v3-int8` into `~/.agent-emotion/models/`,
and initializes the SQLite database `~/.agent-emotion/agent_emotion.db`.
"""

from __future__ import annotations

import argparse
import json
import os
import shutil
import subprocess
import sys
from pathlib import Path

SKILL_DIR = Path(__file__).resolve().parents[1]
VENV_DIR = SKILL_DIR / ".venv"
REQ_FILE = SKILL_DIR / "requirements.txt"


def _venv_python() -> Path:
    if os.name == "nt":
        return VENV_DIR / "Scripts" / "python.exe"
    return VENV_DIR / "bin" / "python"


def _run_checked(cmd: list[str], *, env: dict[str, str] | None = None) -> None:
    proc = subprocess.run(cmd, check=False, env=env, capture_output=True, text=True)
    if proc.returncode != 0:
        raise RuntimeError(
            f"Command failed (exit {proc.returncode}): {' '.join(cmd)}\n"
            f"STDOUT:\n{proc.stdout}\nSTDERR:\n{proc.stderr}"
        )


def _ensure_venv_and_deps(force_reinstall: bool = False) -> bool:
    vpy = _venv_python()
    created = False
    if not vpy.is_file():
        uv_bin = shutil.which("uv")
        if uv_bin:
            _run_checked([uv_bin, "venv", str(VENV_DIR)])
        else:
            _run_checked([sys.executable, "-m", "venv", str(VENV_DIR)])
        created = True

    # Verify required packages inside the skill venv
    check = subprocess.run(
        [str(vpy), "-c", "import onnxruntime, tokenizers, huggingface_hub, numpy"],
        check=False,
        capture_output=True,
        text=True,
    )
    if force_reinstall or check.returncode != 0:
        uv_bin = shutil.which("uv")
        pip_index = os.environ.get("PIP_INDEX_URL", "").strip()
        if uv_bin:
            cmd = [uv_bin, "pip", "install", "--python", str(vpy), "-r", str(REQ_FILE)]
            if pip_index:
                cmd.extend(["-i", pip_index])
            _run_checked(cmd)
        else:
            cmd = [str(vpy), "-m", "pip", "install", "-r", str(REQ_FILE)]
            if pip_index:
                cmd.extend(["-i", pip_index])
            _run_checked(cmd)
    return created


def _finalize_inside_venv(skip_model_download: bool = False) -> dict[str, object]:
    """Run model download & SQLite initialization using the skill-local `.venv`."""
    scripts_dir = str(SKILL_DIR / "scripts")
    if scripts_dir not in sys.path:
        sys.path.insert(0, scripts_dir)

    from onnx_encoder import ensure_model_downloaded, is_model_downloaded, resolve_model_repo_id
    from storage import EmotionProfileStore, get_agent_emotion_home, get_default_model_dir

    home = get_agent_emotion_home()
    home.mkdir(parents=True, exist_ok=True)
    store = EmotionProfileStore()
    model_dir = get_default_model_dir()

    if not skip_model_download:
        ensure_model_downloaded(model_dir)

    profiles = store.list_profiles()
    default_prof = store.get_profile(None)
    return {
        "ok": True,
        "skill_dir": str(SKILL_DIR),
        "venv_python": str(_venv_python()),
        "runtime_home": str(home),
        "db_path": str(store.db_path),
        "model_repo": resolve_model_repo_id(),
        "model_dir": str(model_dir),
        "model_ready": is_model_downloaded(model_dir),
        "profile_count": len(profiles),
        "default_profile": default_prof["name"] if default_prof else None,
        "needs_first_profile": len(profiles) == 0,
        "next_action": (
            "Ask the user to create their first Emotion Profile (name + optional preset: "
            "balanced / warm / direct / sensitive). The first profile is automatically set as default."
            if len(profiles) == 0
            else f"Ready. Active default profile is '{default_prof['name']}'."
        ),
    }


def main() -> None:
    parser = argparse.ArgumentParser(description="Bootstrap Agent Emotion standalone skill.")
    parser.add_argument("--force-reinstall", action="store_true")
    parser.add_argument("--skip-model-download", action="store_true")
    parser.add_argument("--inner", action="store_true", help=argparse.SUPPRESS)
    args = parser.parse_args()

    if args.inner:
        result = _finalize_inside_venv(skip_model_download=args.skip_model_download)
        print(json.dumps(result, indent=2, ensure_ascii=False))
        return

    _ensure_venv_and_deps(force_reinstall=args.force_reinstall)
    vpy = _venv_python()
    cmd = [str(vpy), str(Path(__file__).resolve()), "--inner"]
    if args.skip_model_download:
        cmd.append("--skip-model-download")
    proc = subprocess.run(cmd, check=False, text=True)
    sys.exit(proc.returncode)


if __name__ == "__main__":
    main()
