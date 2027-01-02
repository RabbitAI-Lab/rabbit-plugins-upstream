---
name: godot
description: "Production Godot 4.3 engineering using strictly typed GDScript 2, decoupled signal architecture, deterministic `_physics_process` movement with coyote time and jump buffering, and clean scene composition. Includes bundled read-only workspace baseline inspector (`node .agents/skills/godot/scripts/check-godot.mjs --json`)."
license: MIT
metadata:
  category: "Open-Source Game Engines"
  version: "2.4.1"
---

# Godot

Production Godot 4.3 engineering using strictly typed GDScript 2, decoupled signal architecture, deterministic `_physics_process` movement with coyote time and jump buffering, and clean scene composition.

## Quick Start & Implementation Workflow

Install this skill and inspect the current workspace baseline:

```console
npx -y skills add Royalbendone/unity-godot-roblox-gamedev@godot -y && node .agents/skills/godot/scripts/check-godot.mjs --json
```

1. **Baseline Workspace Scan**: Run `node .agents/skills/godot/scripts/check-godot.mjs --json` (or `node .cursor/skills/godot/scripts/check-godot.mjs --json` / `node .claude/skills/godot/scripts/check-godot.mjs --json`) from the workspace root first to capture active manifests, target file inventory, and baseline gate status in one read-only pass (`node:fs`/`node:path` only, exit code `0`) before modifying files.
2. **Apply Architecture Rules**: Implement composable changes aligned with the JSON baseline report and the reference patterns below.
3. **Post-Edit Verification**: Run `node .agents/skills/godot/scripts/check-godot.mjs --strict` to verify all baseline gates pass before finalizing.

## When to Use

Apply this skill when working on tasks involving:

- Authoring statically typed GDScript 2 actors and `CharacterBody3D` movement controllers in Godot 4.3
- Implementing responsive platformer and action mechanics with coyote time, jump buffering, and `move_and_slide()`
- Decoupling Godot scene trees using 'call down, signal up' typed signals and `@export` dependency injection
- Eliminating node-path coupling and runtime `Variant` lookups with `@onready` typed references

## Architecture & Implementation Rules

### 1. Strict GDScript 2 Static Typing & 'Call Down, Signal Up'
- Annotate every variable, parameter, return type, and array (`Array[Node3D]`) explicitly so Godot 4 compiles fast typed bytecode and catches interface mismatches in the editor.
- Follow 'call down, signal up': parent scenes configure child nodes via typed methods or `@export` references, while children emit typed `signal` events instead of reaching upward with `get_parent()` or brittle relative paths.
- Bind child scene nodes via `@onready var` with unique scene names (`%Pivot`) rather than repeated `get_node()` string lookups inside `_process` or `_physics_process`.

### 2. Deterministic Physics Tick & Responsive Input Buffering
- Execute all `CharacterBody3D` velocity integration, gravity application, and `move_and_slide()` collisions exclusively inside `_physics_process(delta: float)` rather than variable-rate `_process()`.
- Normalize planar movement via `Input.get_vector(...)` so diagonal movement never exceeds `move_speed` by `sqrt(2)`.
- Pair `coyote_timer` (grace window after leaving a ledge) with `jump_buffer_timer` (grace window before landing) so input responsiveness stays tight across physics tick boundaries.

### 3. Reference Pattern (`scripts/actors/character_controller.gd`)

```gdscript
class_name TacticalCharacterController
extends CharacterBody3D

signal landed(impact_speed: float)
signal jumped

@export_range(1.0, 20.0, 0.1) var move_speed: float = 7.5
@export_range(1.0, 60.0, 0.5) var acceleration: float = 36.0
@export_range(1.0, 15.0, 0.1) var jump_velocity: float = 6.8
@export_range(0.02, 0.30, 0.01) var coyote_duration: float = 0.12
@export_range(0.02, 0.30, 0.01) var jump_buffer_duration: float = 0.12

@onready var gravity: float = float(ProjectSettings.get_setting("physics/3d/default_gravity"))

var _coyote_timer: float = 0.0
var _jump_buffer_timer: float = 0.0
var _was_on_floor: bool = false
var _last_vertical_speed: float = 0.0

func _physics_process(delta: float) -> void:
	var on_floor_now: bool = is_on_floor()
	if on_floor_now and not _was_on_floor and _last_vertical_speed < -2.0:
		landed.emit(absf(_last_vertical_speed))
	_was_on_floor = on_floor_now

	_coyote_timer = coyote_duration if on_floor_now else maxf(0.0, _coyote_timer - delta)
	if Input.is_action_just_pressed("jump"):
		_jump_buffer_timer = jump_buffer_duration
	else:
		_jump_buffer_timer = maxf(0.0, _jump_buffer_timer - delta)

	if not on_floor_now:
		velocity.y -= gravity * delta

	if _jump_buffer_timer > 0.0 and _coyote_timer > 0.0:
		velocity.y = jump_velocity
		_coyote_timer = 0.0
		_jump_buffer_timer = 0.0
		jumped.emit()

	var input_dir: Vector2 = Input.get_vector("move_left", "move_right", "move_forward", "move_back")
	var wish_dir: Vector3 = (global_transform.basis * Vector3(input_dir.x, 0.0, input_dir.y)).normalized()
	var target_vx: float = wish_dir.x * move_speed
	var target_vz: float = wish_dir.z * move_speed
	velocity.x = move_toward(velocity.x, target_vx, acceleration * delta)
	velocity.z = move_toward(velocity.z, target_vz, acceleration * delta)

	_last_vertical_speed = velocity.y
	move_and_slide()
```

## Godot Workspace & Architecture Baseline Check (Baseline CLI)

When implementing, refactoring, or auditing Godot modules, run the bundled zero-dependency, read-only workspace inspector (`node:fs`/`node:path` only, no `npm install` required) first to inspect `project.godot`, `export_presets.cfg`, target `*.gd` files, and Godot architectural gates (`typedClassSignalsAndExportRanges`, `coyoteAndJumpBufferPhysicsTick`, `normalizedInputVectorAndMoveAndSlide`, `noGetParentUpwardCouplingInGodotHygiene`) in one pass instead of manual file-by-file probing:

```console
node .agents/skills/godot/scripts/check-godot.mjs --json
```

*(If this skill was loaded from `.cursor/skills/godot`, `.claude/skills/godot`, `.windsurf/skills/godot`, or `skills/godot`, replace `.agents/skills/godot` with that skill directory path when running from the workspace root.)*

| Flag | Description |
| :--- | :--- |
| `--json` | Emit structured JSON workspace diagnostics with exit code `0` (`godot4ProjectConfigReady`, `targetFilesFound`, `typedClassSignalsAndExportRanges`, `coyoteAndJumpBufferPhysicsTick`, `normalizedInputVectorAndMoveAndSlide`, `noGetParentUpwardCouplingInGodotHygiene`, `strictPassed`, `recommendations`) |
| `--strict` | Exit with code 1 if `godot4ProjectConfigReady`, `targetFilesFound`, `typedClassSignalsAndExportRanges`, `coyoteAndJumpBufferPhysicsTick`, `normalizedInputVectorAndMoveAndSlide`, or `noGetParentUpwardCouplingInGodotHygiene` fail (supported alone or combined with `--json` / `--schema`) |
| `--schema` | Print resolved Godot manifest inventory, matched files per gate, and anti-pattern diagnostics |
| `--cwd <dir>` | Inspect a target workspace directory instead of the current working directory |

## Implementation Workflow

1. **Baseline Workspace Scan**: Run `node .agents/skills/godot/scripts/check-godot.mjs --json` from the workspace root first to capture active manifests, target file inventory, and baseline gate status in one read-only pass. Verify `project.godot` InputMap action names, physics tick rate, and GDScript strict warning settings before editing actor scripts.
2. Implement composable changes following `references/architecture-rules.md`.
3. Add or update deterministic tests covering nominal paths, boundary conditions, and failure states.
4. **Post-Edit Verification**: Run `node .agents/skills/godot/scripts/check-godot.mjs --strict` to verify workspace baseline invariants and walk through `references/verification-checklist.md` before finalizing.

## Additional References

- [Architecture Rules](./references/architecture-rules.md)
- [Verification Checklist](./references/verification-checklist.md)
