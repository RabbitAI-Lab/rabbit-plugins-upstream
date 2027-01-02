#!/usr/bin/env python3
"""softbody-playground: preset tools for soft-body / secondary-motion physics.

Zero-dependency Python 3.9+ CLI. Presets are plain JSON so game and
animation developers can tune jelly, cloth, hair-chain and antenna motion
in the browser demo, then export the same numbers to Unity, Godot or
Three.js.
"""
import argparse
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent
PRESET_DIR = ROOT / "presets"
TYPES = ("jelly", "cloth", "hair", "antenna")
FORMATS = ("unity", "godot", "threejs")

# name -> (min, max) inclusive ranges for physics parameters
RANGES = {
    "stiffness": (0.0, 1.0),      # normalized spring / constraint strength
    "damping": (0.0, 1.0),        # velocity retained loss per step, 0 = none
    "gravity": (-30.0, 30.0),     # m/s^2, positive pulls down in demo space
    "wind": (-20.0, 20.0),        # horizontal acceleration, m/s^2
    "iterations": (1, 30),        # constraint solver iterations
    "segments": (2, 128),         # particles / chain links / ring points
    "pressure": (0.0, 3.0),       # jelly area-preservation strength
    "segment_length": (0.01, 5.0),  # metres between neighbours
}
REQUIRED_PHYSICS = ("stiffness", "damping", "gravity", "iterations", "segments")


def validate_preset(data):
    """Return a list of human-readable errors; empty list means valid."""
    errors = []
    if not isinstance(data, dict):
        return ["preset must be a JSON object"]
    for key in ("name", "type", "physics"):
        if key not in data:
            errors.append(f"missing required key: {key}")
    if errors:
        return errors
    if not isinstance(data["name"], str) or not data["name"].strip():
        errors.append("name must be a non-empty string")
    if data["type"] not in TYPES:
        errors.append(f"type must be one of {', '.join(TYPES)}")
    phys = data["physics"]
    if not isinstance(phys, dict):
        return errors + ["physics must be an object"]
    for key in REQUIRED_PHYSICS:
        if key not in phys:
            errors.append(f"missing physics key: {key}")
    for key, value in phys.items():
        if key not in RANGES:
            errors.append(f"unknown physics key: {key}")
            continue
        if isinstance(value, bool) or not isinstance(value, (int, float)):
            errors.append(f"physics.{key} must be a number")
            continue
        lo, hi = RANGES[key]
        if not lo <= value <= hi:
            errors.append(f"physics.{key}={value} out of range [{lo}, {hi}]")
        if key in ("iterations", "segments") and int(value) != value:
            errors.append(f"physics.{key} must be an integer")
    return errors


def load_presets(preset_dir=PRESET_DIR):
    presets = {}
    for path in sorted(Path(preset_dir).glob("*.json")):
        data = json.loads(path.read_text(encoding="utf-8"))
        presets[data.get("name", path.stem)] = data
    return presets


def export_preset(preset, fmt):
    """Translate a validated preset into engine-flavoured JSON config."""
    p = preset["physics"]
    base = {"preset": preset["name"], "type": preset["type"],
            "source_physics": p}
    if fmt == "unity":
        return {**base, "engine": "unity",
                "spring_joint": {"spring": round(p["stiffness"] * 1000, 2),
                                 "damper": round(p["damping"] * 100, 2),
                                 "min_distance": 0.0, "max_distance": 0.0},
                "rigidbody": {"use_gravity": p["gravity"] != 0,
                              "drag": round(p["damping"] * 2, 3)},
                "solver_iterations": int(p["iterations"]),
                "notes": "Map spring/damper onto SpringJoint or a custom "
                         "spring-mass MonoBehaviour; gravity is project-wide "
                         "in Unity (Physics.gravity)."}
    if fmt == "godot":
        node = {"jelly": "SoftBody3D", "cloth": "SoftBody3D",
                "hair": "SpringBoneSimulator3D",
                "antenna": "SpringBoneSimulator3D"}[preset["type"]]
        return {**base, "engine": "godot", "node": node,
                "stiffness": p["stiffness"], "damping": p["damping"],
                "gravity": p["gravity"], "wind": p.get("wind", 0.0),
                "solver_iterations": int(p["iterations"]),
                "segments": int(p["segments"]),
                "notes": "SoftBody3D: linear_stiffness ~ stiffness; "
                         "SpringBoneSimulator3D: set per-bone stiffness/"
                         "drag from these values."}
    if fmt == "threejs":
        return {**base, "engine": "threejs", "solver": "verlet",
                "params": {"stiffness": p["stiffness"],
                           "damping": p["damping"],
                           "gravity": p["gravity"],
                           "wind": p.get("wind", 0.0),
                           "iterations": int(p["iterations"]),
                           "segments": int(p["segments"]),
                           "pressure": p.get("pressure", 0.0),
                           "segment_length": p.get("segment_length", 0.1)},
                "notes": "Feed params to a verlet constraint solver; see "
                         "demo/index.html for a reference implementation."}
    raise ValueError(f"unknown format: {fmt}")


def main(argv=None):
    parser = argparse.ArgumentParser(
        prog="softbody",
        description="Soft-body / secondary-motion preset tools "
                    "(jelly, cloth, hair chain, antenna).")
    sub = parser.add_subparsers(dest="command", required=True)
    preset = sub.add_parser("preset", help="work with physics presets")
    psub = preset.add_subparsers(dest="preset_command", required=True)
    psub.add_parser("list", help="list bundled presets")
    v = psub.add_parser("validate", help="validate a preset JSON file")
    v.add_argument("file")
    e = psub.add_parser("export", help="export a preset for an engine")
    e.add_argument("--name", required=True, help="bundled preset name")
    e.add_argument("--format", required=True, choices=FORMATS)
    args = parser.parse_args(argv)

    if args.preset_command == "list":
        for name, data in load_presets().items():
            print(f"{name}\t{data['type']}\t{data.get('description', '')}")
        return 0
    if args.preset_command == "validate":
        try:
            data = json.loads(Path(args.file).read_text(encoding="utf-8"))
        except (OSError, json.JSONDecodeError) as exc:
            print(f"invalid: cannot read preset: {exc}", file=sys.stderr)
            return 2
        errors = validate_preset(data)
        if errors:
            for err in errors:
                print(f"invalid: {err}", file=sys.stderr)
            return 1
        print(f"valid: {data['name']} ({data['type']})")
        return 0
    if args.preset_command == "export":
        presets = load_presets()
        if args.name not in presets:
            print(f"unknown preset: {args.name} "
                  f"(have: {', '.join(sorted(presets))})", file=sys.stderr)
            return 2
        errors = validate_preset(presets[args.name])
        if errors:
            print("invalid bundled preset: " + "; ".join(errors),
                  file=sys.stderr)
            return 1
        print(json.dumps(export_preset(presets[args.name], args.format),
                         indent=2, ensure_ascii=False))
        return 0
    return 2


if __name__ == "__main__":
    raise SystemExit(main())
