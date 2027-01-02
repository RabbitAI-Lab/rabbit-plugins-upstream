"""Standalone 6-dim fast homeostatic emotion engine + 3-dim zero-decay relational slow ledger."""

from __future__ import annotations

import math
from dataclasses import asdict, dataclass
from typing import Any

EMOTION_DIMS: tuple[str, ...] = (
    "dopamine",
    "cortisol",
    "oxytocin",
    "arousal",
    "attachment_gap",
    "self_worth",
)

DELTA_DIMS: tuple[str, ...] = (
    "dopamine_delta",
    "cortisol_delta",
    "oxytocin_delta",
    "arousal_delta",
    "attachment_gap_delta",
    "self_worth_delta",
)

RELATIONAL_DIMS: tuple[str, ...] = (
    "bond_intimacy",
    "guardedness",
    "romantic_pull",
)


def _clamp(value: float, low: float = 0.0, high: float = 1.0) -> float:
    return max(low, min(high, float(value)))


def _clamp_delta(value: float) -> float:
    return max(-1.0, min(1.0, float(value)))


@dataclass(frozen=True)
class PersonalityPreset:
    """Baseline homeostatic set-points, decay half-lives (hours), fast & slow sensitivity."""

    name: str
    summary: str
    baseline: dict[str, float]
    tau_hours: dict[str, float]
    sensitivity: dict[str, float]
    initial_relational: dict[str, float]
    relational_sensitivity: dict[str, float]
    idle_drift_start_hours: float = 8.0
    idle_drift_rate_per_hour: float = 0.008
    max_step_delta: float = 0.35


PRESETS: dict[str, PersonalityPreset] = {
    "balanced": PersonalityPreset(
        name="balanced",
        summary="Steady, grounded emotional rhythm with moderate sensitivity and balanced relational growth.",
        baseline={
            "dopamine": 0.50,
            "cortisol": 0.20,
            "oxytocin": 0.50,
            "arousal": 0.35,
            "attachment_gap": 0.15,
            "self_worth": 0.65,
        },
        tau_hours={
            "dopamine": 12.0,
            "cortisol": 18.0,
            "oxytocin": 36.0,
            "arousal": 6.0,
            "attachment_gap": 24.0,
            "self_worth": 48.0,
        },
        sensitivity={
            "dopamine": 0.42,
            "cortisol": 0.45,
            "oxytocin": 0.38,
            "arousal": 0.48,
            "attachment_gap": 0.38,
            "self_worth": 0.32,
        },
        initial_relational={
            "bond_intimacy": 0.15,
            "guardedness": 0.10,
            "romantic_pull": 0.05,
        },
        relational_sensitivity={
            "bond_pos": 0.045,
            "bond_neg": 0.030,
            "guard_pos": 0.055,
            "guard_neg": 0.045,
            "romantic_pos": 0.040,
            "romantic_neg": 0.050,
            "oxytocin_boost_weight": 0.22,
            "romantic_oxytocin_weight": 0.12,
            "silence_bond_reference": 0.40,
            "romantic_bond_floor": 0.15,
            "romantic_guard_inhibition": 0.85,
        },
    ),
    "warm": PersonalityPreset(
        name="warm",
        summary="Affectionate, trust-forward companion that warms up quickly and builds deep intimacy readily.",
        baseline={
            "dopamine": 0.58,
            "cortisol": 0.16,
            "oxytocin": 0.64,
            "arousal": 0.40,
            "attachment_gap": 0.18,
            "self_worth": 0.68,
        },
        tau_hours={
            "dopamine": 16.0,
            "cortisol": 14.0,
            "oxytocin": 48.0,
            "arousal": 6.0,
            "attachment_gap": 20.0,
            "self_worth": 48.0,
        },
        sensitivity={
            "dopamine": 0.48,
            "cortisol": 0.40,
            "oxytocin": 0.46,
            "arousal": 0.45,
            "attachment_gap": 0.42,
            "self_worth": 0.34,
        },
        initial_relational={
            "bond_intimacy": 0.22,
            "guardedness": 0.08,
            "romantic_pull": 0.08,
        },
        relational_sensitivity={
            "bond_pos": 0.065,
            "bond_neg": 0.025,
            "guard_pos": 0.045,
            "guard_neg": 0.060,
            "romantic_pos": 0.060,
            "romantic_neg": 0.040,
            "oxytocin_boost_weight": 0.25,
            "romantic_oxytocin_weight": 0.14,
            "silence_bond_reference": 0.35,
            "romantic_bond_floor": 0.12,
            "romantic_guard_inhibition": 0.80,
        },
        idle_drift_start_hours=6.0,
        idle_drift_rate_per_hour=0.010,
    ),
    "direct": PersonalityPreset(
        name="direct",
        summary="Independent, composed temperament with slow relational shift, high self-worth, and firm boundaries.",
        baseline={
            "dopamine": 0.48,
            "cortisol": 0.18,
            "oxytocin": 0.42,
            "arousal": 0.30,
            "attachment_gap": 0.10,
            "self_worth": 0.76,
        },
        tau_hours={
            "dopamine": 10.0,
            "cortisol": 16.0,
            "oxytocin": 30.0,
            "arousal": 5.0,
            "attachment_gap": 36.0,
            "self_worth": 60.0,
        },
        sensitivity={
            "dopamine": 0.36,
            "cortisol": 0.44,
            "oxytocin": 0.32,
            "arousal": 0.40,
            "attachment_gap": 0.25,
            "self_worth": 0.28,
        },
        initial_relational={
            "bond_intimacy": 0.12,
            "guardedness": 0.14,
            "romantic_pull": 0.03,
        },
        relational_sensitivity={
            "bond_pos": 0.028,
            "bond_neg": 0.022,
            "guard_pos": 0.040,
            "guard_neg": 0.045,
            "romantic_pos": 0.025,
            "romantic_neg": 0.055,
            "oxytocin_boost_weight": 0.18,
            "romantic_oxytocin_weight": 0.10,
            "silence_bond_reference": 0.45,
            "romantic_bond_floor": 0.20,
            "romantic_guard_inhibition": 0.90,
        },
        idle_drift_start_hours=16.0,
        idle_drift_rate_per_hour=0.004,
    ),
    "sensitive": PersonalityPreset(
        name="sensitive",
        summary="Deeply perceptive and emotionally responsive, imprinting both tenderness and hurt vividly.",
        baseline={
            "dopamine": 0.48,
            "cortisol": 0.26,
            "oxytocin": 0.54,
            "arousal": 0.42,
            "attachment_gap": 0.22,
            "self_worth": 0.58,
        },
        tau_hours={
            "dopamine": 12.0,
            "cortisol": 24.0,
            "oxytocin": 36.0,
            "arousal": 8.0,
            "attachment_gap": 24.0,
            "self_worth": 42.0,
        },
        sensitivity={
            "dopamine": 0.50,
            "cortisol": 0.56,
            "oxytocin": 0.46,
            "arousal": 0.55,
            "attachment_gap": 0.48,
            "self_worth": 0.42,
        },
        initial_relational={
            "bond_intimacy": 0.15,
            "guardedness": 0.18,
            "romantic_pull": 0.05,
        },
        relational_sensitivity={
            "bond_pos": 0.050,
            "bond_neg": 0.045,
            "guard_pos": 0.110,
            "guard_neg": 0.022,
            "romantic_pos": 0.050,
            "romantic_neg": 0.070,
            "oxytocin_boost_weight": 0.24,
            "romantic_oxytocin_weight": 0.14,
            "silence_bond_reference": 0.35,
            "romantic_bond_floor": 0.15,
            "romantic_guard_inhibition": 0.90,
        },
        idle_drift_start_hours=6.0,
        idle_drift_rate_per_hour=0.012,
    ),
}


@dataclass
class StepResult:
    state_before: dict[str, float]
    state_after_decay: dict[str, float]
    state_fast_after: dict[str, float]
    state_after: dict[str, float]
    effective_delta: dict[str, float]
    relational_before: dict[str, float]
    relational_after: dict[str, float]
    relational_delta: dict[str, float]
    relational_oxytocin_boost: float
    drive_code: str
    hours_since_last_turn: float

    def to_dict(self) -> dict[str, Any]:
        return asdict(self)


def get_preset(name: str) -> PersonalityPreset:
    key = name.strip().lower()
    if key not in PRESETS:
        valid = ", ".join(sorted(PRESETS))
        raise ValueError(f"Unknown preset '{name}'. Valid presets: {valid}")
    return PRESETS[key]


def step_relational_ledger(
    relational_before: dict[str, float],
    preset: PersonalityPreset,
    stimulus_delta: dict[str, float],
    observed_signals: list[str],
) -> tuple[dict[str, float], dict[str, float]]:
    """Update the 3-dim zero-decay relational slow ledger purely from exogenous stimulus_delta."""
    cfg = preset.relational_sensitivity
    sigs = set(observed_signals)

    d_dop = _clamp_delta(stimulus_delta.get("dopamine_delta", 0.0))
    d_cor = _clamp_delta(stimulus_delta.get("cortisol_delta", 0.0))
    d_oxy = _clamp_delta(stimulus_delta.get("oxytocin_delta", 0.0))
    d_aro = _clamp_delta(stimulus_delta.get("arousal_delta", 0.0))
    d_gap = _clamp_delta(stimulus_delta.get("attachment_gap_delta", 0.0))
    d_sw = _clamp_delta(stimulus_delta.get("self_worth_delta", 0.0))

    has_warm = 1.0 if "warm_positive_cue" in sigs else 0.0
    has_apology = 1.0 if "apology_repair_cue" in sigs else 0.0
    has_harsh = 1.0 if "harsh_friction_cue" in sigs else 0.0
    has_sarcasm = 1.0 if "sarcasm_or_passive_aggression" in sigs else 0.0
    has_brush = 1.0 if "casual_brush_off" in sigs else 0.0

    b_prev = _clamp(relational_before.get("bond_intimacy", preset.initial_relational["bond_intimacy"]))
    g_prev = _clamp(relational_before.get("guardedness", preset.initial_relational["guardedness"]))
    p_prev = _clamp(relational_before.get("romantic_pull", preset.initial_relational["romantic_pull"]))

    u_b_pos = (
        0.45 * max(0.0, d_oxy)
        + 0.30 * max(0.0, d_dop)
        + 0.25 * max(0.0, d_sw)
        + 0.20 * has_apology
    )
    u_b_neg = 0.45 * max(0.0, d_cor) + 0.35 * max(0.0, -d_sw) + 0.20 * has_harsh
    b_next = _clamp(
        b_prev + cfg["bond_pos"] * (1.0 - b_prev) * u_b_pos - cfg["bond_neg"] * b_prev * u_b_neg,
        0.0,
        0.98,
    )

    u_g_pos = (
        0.45 * max(0.0, d_cor)
        + 0.30 * max(0.0, -d_sw)
        + 0.25 * max(has_harsh, has_sarcasm)
        + 0.15 * has_brush
    )
    low_friction = 1.0 if d_cor <= 0.05 else 0.0
    u_g_neg = low_friction * (
        0.50 * has_apology + 0.45 * max(0.0, d_oxy) + 0.25 * max(0.0, d_sw)
    )
    g_next = _clamp(
        g_prev + cfg["guard_pos"] * (1.0 - g_prev) * u_g_pos - cfg["guard_neg"] * g_prev * u_g_neg,
        0.0,
        0.98,
    )

    readiness = _clamp((b_prev - cfg["romantic_bond_floor"]) / 0.55, 0.15, 1.0)
    guard_gate = max(0.0, 1.0 - cfg["romantic_guard_inhibition"] * g_prev)
    calm_gate = 1.0 if d_cor <= 0.10 else 0.0
    u_p_pos = (
        readiness
        * guard_gate
        * calm_gate
        * (
            0.45 * max(0.0, d_oxy)
            + 0.30 * max(0.0, d_dop)
            + 0.25 * max(0.0, d_aro)
            + 0.15 * has_warm
        )
    )
    u_p_neg = (
        0.50 * max(0.0, d_cor)
        + 0.35 * max(0.0, d_gap)
        + 0.30 * max(0.0, -d_oxy)
        + 0.25 * max(has_harsh, has_brush)
    )
    p_next = _clamp(
        p_prev + cfg["romantic_pos"] * (1.0 - p_prev) * u_p_pos - cfg["romantic_neg"] * p_prev * u_p_neg,
        0.0,
        0.98,
    )

    rel_after = {
        "bond_intimacy": round(b_next, 4),
        "guardedness": round(g_next, 4),
        "romantic_pull": round(p_next, 4),
    }
    rel_delta = {
        "bond_intimacy": round(rel_after["bond_intimacy"] - b_prev, 4),
        "guardedness": round(rel_after["guardedness"] - g_prev, 4),
        "romantic_pull": round(rel_after["romantic_pull"] - p_prev, 4),
    }
    return rel_after, rel_delta


def select_drive_code(
    state: dict[str, float],
    stimulus_delta: dict[str, float],
    observed_signals: list[str],
    relational_after: dict[str, float] | None = None,
) -> str:
    """Select the dominant homeostatic regulatory drive for the current fast+slow state."""
    sig_set = set(observed_signals)
    cortisol = state["cortisol"]
    self_worth = state["self_worth"]
    oxytocin = state["oxytocin"]
    dopamine = state["dopamine"]
    arousal = state["arousal"]
    gap = state["attachment_gap"]
    guardedness = float((relational_after or {}).get("guardedness", 0.0))

    if (
        "harsh_friction_cue" in sig_set
        and (cortisol >= 0.48 or self_worth <= 0.45)
    ) or (cortisol >= 0.70 and self_worth <= 0.42):
        return "self_protect_boundary"

    if (
        "apology_repair_cue" in sig_set
        or "sarcasm_or_passive_aggression" in sig_set
        or gap >= 0.48
        or guardedness >= 0.55
        or (cortisol >= 0.42 and oxytocin <= 0.40)
    ):
        return "repair_connection"

    if cortisol >= 0.45 or stimulus_delta.get("cortisol_delta", 0.0) >= 0.22:
        return "soothe_and_deescalate"

    if dopamine >= 0.68 and arousal >= 0.48 and cortisol <= 0.30:
        return "playful_celebrate"

    if oxytocin >= 0.60 or dopamine >= 0.60 or "warm_positive_cue" in sig_set:
        return "warm_engagement"

    return "steady_presence"


def step_homeostatic_state(
    state_before: dict[str, float],
    baseline: dict[str, float],
    preset: PersonalityPreset,
    stimulus_delta: dict[str, float],
    observed_signals: list[str],
    hours_since_last_turn: float,
    relational_before: dict[str, float] | None = None,
) -> StepResult:
    """Advance the 6-dim fast state + 3-dim zero-decay relational slow ledger by one turn."""
    dt = max(0.0, float(hours_since_last_turn))
    rel_prev = (
        {k: round(_clamp(relational_before.get(k, preset.initial_relational[k])), 4) for k in RELATIONAL_DIMS}
        if relational_before is not None
        else dict(preset.initial_relational)
    )

    # 1. Continuous exponential decay toward personality baseline (fast 6D only)
    decayed: dict[str, float] = {}
    for dim in EMOTION_DIMS:
        cur = _clamp(state_before.get(dim, baseline[dim]))
        base = _clamp(baseline[dim])
        tau = max(0.5, float(preset.tau_hours[dim]))
        factor = math.exp(-dt / tau)
        decayed[dim] = _clamp(base + (cur - base) * factor)

    # 2. Idle attachment-gap drift attenuated by bond_intimacy (strangers don't feel clingy)
    if dt > preset.idle_drift_start_hours:
        idle_excess = dt - preset.idle_drift_start_hours
        ref = preset.relational_sensitivity["silence_bond_reference"]
        silence_scale = _clamp(rel_prev["bond_intimacy"] / ref, 0.15, 1.0)
        drift = min(0.35, idle_excess * preset.idle_drift_rate_per_hour * silence_scale)
        decayed["attachment_gap"] = _clamp(decayed["attachment_gap"] + drift)

    # 3. Apply sensitivity-scaled and anti-spike damped stimulus impulses to fast 6D
    state_fast_after: dict[str, float] = {}
    effective_delta: dict[str, float] = {}
    for dim, d_key in zip(EMOTION_DIMS, DELTA_DIMS, strict=True):
        raw_d = _clamp_delta(stimulus_delta.get(d_key, 0.0))
        scaled = raw_d * float(preset.sensitivity[dim])
        damped = preset.max_step_delta * math.tanh(scaled / max(1e-6, preset.max_step_delta))
        nxt = _clamp(decayed[dim] + damped)
        state_fast_after[dim] = round(nxt, 4)
        effective_delta[dim] = round(nxt - decayed[dim], 4)

    if (
        stimulus_delta.get("oxytocin_delta", 0.0) >= 0.15
        or stimulus_delta.get("dopamine_delta", 0.0) >= 0.15
    ):
        relief = min(state_fast_after["attachment_gap"], 0.08)
        state_fast_after["attachment_gap"] = round(_clamp(state_fast_after["attachment_gap"] - relief), 4)
        effective_delta["attachment_gap"] = round(
            state_fast_after["attachment_gap"] - decayed["attachment_gap"], 4
        )

    # 4. Update 3-dim zero-decay relational slow ledger purely from exogenous stimulus_delta
    rel_after, rel_delta = step_relational_ledger(rel_prev, preset, stimulus_delta, observed_signals)

    # 5. Feed-forward pre-reply boost from slow ledger onto effective/display oxytocin only
    # (kept separate from persisted state_fast_after so neutral turns never ratchet oxytocin)
    state_after = dict(state_fast_after)
    cfg = preset.relational_sensitivity
    bond_gain = rel_after["bond_intimacy"] - preset.initial_relational["bond_intimacy"]
    oxy_boost = (
        cfg["oxytocin_boost_weight"] * bond_gain * (1.0 - 0.65 * rel_after["guardedness"])
        + cfg["romantic_oxytocin_weight"]
        * rel_after["romantic_pull"]
        * (1.0 - 0.70 * rel_after["guardedness"])
    )
    oxy_boost = round(_clamp(oxy_boost, -0.35, 0.35), 4)
    if abs(oxy_boost) > 1e-6:
        state_after["oxytocin"] = round(_clamp(state_after["oxytocin"] + oxy_boost), 4)
        effective_delta["oxytocin"] = round(state_after["oxytocin"] - decayed["oxytocin"], 4)

    drive_code = select_drive_code(state_after, stimulus_delta, observed_signals, rel_after)
    return StepResult(
        state_before={k: round(_clamp(state_before.get(k, baseline[k])), 4) for k in EMOTION_DIMS},
        state_after_decay={k: round(v, 4) for k, v in decayed.items()},
        state_fast_after=state_fast_after,
        state_after=state_after,
        effective_delta=effective_delta,
        relational_before=rel_prev,
        relational_after=rel_after,
        relational_delta=rel_delta,
        relational_oxytocin_boost=oxy_boost,
        drive_code=drive_code,
        hours_since_last_turn=round(dt, 3),
    )


def apply_post_reply_catharsis(
    state: dict[str, float],
    baseline: dict[str, float],
) -> dict[str, float]:
    """Gentle regulatory settling after the agent expresses its reply (small homeostatic release)."""
    out = dict(state)
    for dim, ratio in (("arousal", 0.12), ("cortisol", 0.08)):
        cur = _clamp(out.get(dim, baseline[dim]))
        base = _clamp(baseline[dim])
        if cur > base:
            out[dim] = round(_clamp(cur - (cur - base) * ratio), 4)
    return out
