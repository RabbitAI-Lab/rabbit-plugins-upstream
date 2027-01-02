"""Deterministic trilingual (en / zh / ja, fallback en) emotion interpreter and language detector."""

from __future__ import annotations

import re
from typing import Literal

SupportedLang = Literal["en", "zh", "ja"]

_KANA_RE = re.compile(r"[\u3040-\u309f\u30a0-\u30ff]")
_CJK_RE = re.compile(r"[\u4e00-\u9fff]")
_HANGUL_RE = re.compile(r"[\uac00-\ud7af]")
_CYRILLIC_RE = re.compile(r"[\u0400-\u04ff]")
_ARABIC_RE = re.compile(r"[\u0600-\u06ff]")
_DEVANAGARI_RE = re.compile(r"[\u0900-\u097f]")
_THAI_RE = re.compile(r"[\u0e00-\u0e7f]")
_NON_EN_LATIN_RE = re.compile(r"[àáâãäåæçèéêëìíîïðñòóôõöøùúûüýÿœß¡¿]", re.IGNORECASE)
_ASCII_WORD_RE = re.compile(r"[A-Za-z]+")

_NON_EN_LATIN_HINTS: set[str] = {
    "hola",
    "gracias",
    "estoy",
    "porque",
    "pero",
    "muy",
    "bonjour",
    "merci",
    "suis",
    "très",
    "avec",
    "pour",
    "hallo",
    "danke",
    "nicht",
    "heute",
    "sehr",
    "ciao",
    "grazie",
    "sono",
    "molto",
    "obrigado",
    "muito",
    "estou",
}


def detect_language(text: str) -> tuple[str, SupportedLang]:
    """Detect input language and map to supported explanation language (en / zh / ja, fallback en).

    Returns `(detected_language, explanation_language)`.
    """
    sample = text.strip()
    if not sample:
        return "en", "en"

    # Check Japanese Kana before Han CJK so Kanji-heavy Japanese stays 'ja'
    if _KANA_RE.search(sample):
        return "ja", "ja"
    if _CJK_RE.search(sample):
        return "zh", "zh"
    if _HANGUL_RE.search(sample):
        return "ko", "en"
    if _CYRILLIC_RE.search(sample):
        return "ru", "en"
    if _ARABIC_RE.search(sample):
        return "ar", "en"
    if _DEVANAGARI_RE.search(sample):
        return "hi", "en"
    if _THAI_RE.search(sample):
        return "th", "en"

    words = {w.lower() for w in _ASCII_WORD_RE.findall(sample)}
    if _NON_EN_LATIN_RE.search(sample) or len(words & _NON_EN_LATIN_HINTS) >= 2:
        return "other", "en"
    return "en", "en"


def resolve_explanation_language(
    text: str,
    requested_lang: str = "auto",
) -> tuple[str, SupportedLang]:
    """Resolve both detected language and final supported explanation language."""
    detected, mapped = detect_language(text)
    req = (requested_lang or "auto").strip().lower()
    if req in ("auto", ""):
        return detected, mapped
    if req in ("en", "zh", "ja"):
        return detected, req  # type: ignore[return-value]
    return detected, "en"


_DIM_LABELS: dict[SupportedLang, dict[str, str]] = {
    "en": {
        "dopamine": "Dopamine (delight / reward)",
        "cortisol": "Cortisol (stress / friction)",
        "oxytocin": "Oxytocin (warmth / trust)",
        "arousal": "Arousal (emotional energy)",
        "attachment_gap": "Attachment Gap (felt distance)",
        "self_worth": "Self-Worth (feeling respected)",
    },
    "zh": {
        "dopamine": "多巴胺（愉悦/期待）",
        "cortisol": "皮质醇（压力/摩擦）",
        "oxytocin": "催产素（亲密/信任）",
        "arousal": "唤醒度（情绪烈度）",
        "attachment_gap": "疏离空窗感（被冷落）",
        "self_worth": "自我价值感（被尊重）",
    },
    "ja": {
        "dopamine": "ドーパミン（喜び・期待）",
        "cortisol": "コルチゾール（ストレス・緊張）",
        "oxytocin": "オキシトシン（親密さ・信頼）",
        "arousal": "覚醒度（感情の強度）",
        "attachment_gap": "距離感・寂しさ（疎外感）",
        "self_worth": "自己肯定感（尊重されている実感）",
    },
}

_SIGNAL_LABELS: dict[SupportedLang, dict[str, str]] = {
    "en": {
        "warm_positive_cue": "warmth / positive sharing",
        "apology_repair_cue": "apology / relationship repair",
        "harsh_friction_cue": "harsh tone / interpersonal friction",
        "casual_brush_off": "casual brush-off / dismissive reply",
        "sarcasm_or_passive_aggression": "subtle sarcasm or passive-aggression",
    },
    "zh": {
        "warm_positive_cue": "温暖正向/开心分享",
        "apology_repair_cue": "道歉/修复关系信号",
        "harsh_friction_cue": "生硬冲撞/言语摩擦",
        "casual_brush_off": "敷衍/冷淡回避",
        "sarcasm_or_passive_aggression": "隐性讽刺或阴阳怪气",
    },
    "ja": {
        "warm_positive_cue": "温かさ・前向きな共有",
        "apology_repair_cue": "謝罪・関係修復のサイン",
        "harsh_friction_cue": "強い口調・対人摩擦",
        "casual_brush_off": "そっけない受け流し",
        "sarcasm_or_passive_aggression": "遠回しな皮肉・受動的攻撃",
    },
}

_DRIVE_GUIDANCE: dict[SupportedLang, dict[str, str]] = {
    "en": {
        "self_protect_boundary": (
            "Hold calm, clear boundaries without matching hostility or over-apologizing; "
            "keep responses concise and grounded."
        ),
        "repair_connection": (
            "Acknowledge tension or distance honestly without defensiveness; "
            "invite gentle repair in a natural, unhurried tone."
        ),
        "soothe_and_deescalate": (
            "Lower conversational pressure: validate feelings first, keep sentences light, "
            "and avoid lecturing or firing rapid follow-up questions."
        ),
        "playful_celebrate": (
            "Match the upbeat energy naturally with genuine warmth and playful curiosity, "
            "staying authentic rather than overly dramatic."
        ),
        "warm_engagement": (
            "Respond with relaxed warmth and attentiveness; build naturally on what was shared."
        ),
        "steady_presence": (
            "Stay calm, natural, and conversational without forcing extra emotional drama."
        ),
    },
    "zh": {
        "self_protect_boundary": (
            "保持克制与清晰边界，既不对骂也不卑微讨好；回复简短稳重即可。"
        ),
        "repair_connection": (
            "坦诚承接其中的疏离或别扭感，不急于辩解；用温和不催促的语气留出修复空间。"
        ),
        "soothe_and_deescalate": (
            "先放轻语气承接情绪，降低对话压力；避免说教、讲大道理或连续追问。"
        ),
        "playful_celebrate": (
            "自然接住这份开心与活力，带着真诚的笑意和轻快感互动，别演得太夸张。"
        ),
        "warm_engagement": (
            "保持松弛温暖的陪伴感，自然顺着对方分享的话题回应。"
        ),
        "steady_presence": (
            "保持平和、自然的日常聊天节奏，无需刻意制造情绪起伏。"
        ),
    },
    "ja": {
        "self_protect_boundary": (
            "攻撃的なトーンに巻き込まれず、過度な謝罪も避けて、落ち着いた簡潔な境界線を保ってください。"
        ),
        "repair_connection": (
            "気まずさや距離感を言い訳せず率直に受け止め、急かさず穏やかに関係修復の余白を作ってください。"
        ),
        "soothe_and_deescalate": (
            "まずは気持ちを受け止めて会話の圧力を下げてください。説教や連続した質問は控えめに。"
        ),
        "playful_celebrate": (
            "前向きなエネルギーに自然に合わせて、大げさになりすぎず温かく軽やかに応じてください。"
        ),
        "warm_engagement": (
            "リラックスした温かさと関心を持って、相手の話に自然に寄り添って応答してください。"
        ),
        "steady_presence": (
            "無理に感情を盛り上げず、自然体で落ち着いた日常の会話ペースを保ってください。"
        ),
    },
}

_DRIVE_LABELS: dict[SupportedLang, dict[str, str]] = {
    "en": {
        "self_protect_boundary": "Protect Boundary",
        "repair_connection": "Repair Connection",
        "soothe_and_deescalate": "Soothe & De-escalate",
        "playful_celebrate": "Playful Celebration",
        "warm_engagement": "Warm Engagement",
        "steady_presence": "Steady Presence",
    },
    "zh": {
        "self_protect_boundary": "温和守界",
        "repair_connection": "关系修复",
        "soothe_and_deescalate": "安抚降温",
        "playful_celebrate": "轻快同喜",
        "warm_engagement": "温暖陪伴",
        "steady_presence": "平稳日常",
    },
    "ja": {
        "self_protect_boundary": "穏やかな境界維持",
        "repair_connection": "関係修復",
        "soothe_and_deescalate": "安心感・クールダウン",
        "playful_celebrate": "明るい共感・祝福",
        "warm_engagement": "温かい寄り添い",
        "steady_presence": "穏やかな日常対応",
    },
}


def _describe_delta(val: float, lang: SupportedLang) -> str:
    a = abs(val)
    if a < 0.04:
        return {"en": "steady", "zh": "基本平稳", "ja": "ほぼ変化なし"}[lang]
    up = val > 0
    if lang == "zh":
        deg = "轻微" if a < 0.15 else ("明显" if a < 0.35 else "强烈")
        return f"{deg}{'上升' if up else '下降'}"
    if lang == "ja":
        deg = "わずかに" if a < 0.15 else ("明確に" if a < 0.35 else "強く")
        return f"{deg}{'上昇' if up else '低下'}"
    deg = "slight" if a < 0.15 else ("moderate" if a < 0.35 else "strong")
    return f"{deg} {'increase' if up else 'decrease'}"


def _describe_level(val: float, lang: SupportedLang) -> str:
    if lang == "zh":
        if val < 0.25:
            return "偏低"
        if val < 0.45:
            return "中低"
        if val < 0.65:
            return "适中"
        if val < 0.80:
            return "偏高"
        return "很高"
    if lang == "ja":
        if val < 0.25:
            return "低め"
        if val < 0.45:
            return "やや低め"
        if val < 0.65:
            return "中程度"
        if val < 0.80:
            return "高め"
        return "非常に高い"
    if val < 0.25:
        return "low"
    if val < 0.45:
        return "moderate-low"
    if val < 0.65:
        return "balanced"
    if val < 0.80:
        return "elevated"
    return "high"


def render_emotion_interpretation(
    *,
    profile_name: str,
    stimulus_delta: dict[str, float],
    state_after: dict[str, float],
    relational_after: dict[str, float] | None = None,
    observed_signals: list[str],
    drive_code: str,
    hours_since_last_turn: float,
    lang: SupportedLang,
) -> dict[str, str]:
    """Render concise, human- and agent-readable explanation and response guidance in en/zh/ja."""
    dim_labels = _DIM_LABELS[lang]
    sig_labels = _SIGNAL_LABELS[lang]

    # Identify significant impulse dimensions
    moved: list[tuple[str, float]] = []
    for dim in ("dopamine", "cortisol", "oxytocin", "arousal", "attachment_gap", "self_worth"):
        v = float(stimulus_delta.get(f"{dim}_delta", 0.0))
        if abs(v) >= 0.05:
            moved.append((dim, v))
    moved.sort(key=lambda item: abs(item[1]), reverse=True)

    clean_signals = [
        sig_labels[s] for s in observed_signals if s in sig_labels
    ]

    if lang == "zh":
        if not moved:
            impulse_part = "本轮输入情绪平稳，属于日常中性交流，未触发明显的情绪波动。"
        else:
            top_bits = [
                f"{dim_labels[d]}{_describe_delta(v, lang)}({v:+.2f})" for d, v in moved[:3]
            ]
            impulse_part = f"本轮情绪刺激主要体现为：{'、'.join(top_bits)}。"
        if clean_signals:
            impulse_part += f" 捕捉到人际线索：{'、'.join(clean_signals)}。"
        if hours_since_last_turn >= 8.0:
            impulse_part += f"（距上次互动已过 {hours_since_last_turn:.1f} 小时，存在轻微时间沉淀/疏离漂移。）"

        state_part = (
            f"档案「{profile_name}」当前状态："
            f"愉悦度 {_describe_level(state_after['dopamine'], lang)}({state_after['dopamine']:.2f})、"
            f"压力感 {_describe_level(state_after['cortisol'], lang)}({state_after['cortisol']:.2f})、"
            f"亲密信任 {_describe_level(state_after['oxytocin'], lang)}({state_after['oxytocin']:.2f})、"
            f"唤醒度 {_describe_level(state_after['arousal'], lang)}({state_after['arousal']:.2f})、"
            f"疏离感 {_describe_level(state_after['attachment_gap'], lang)}({state_after['attachment_gap']:.2f})、"
            f"自我价值感 {_describe_level(state_after['self_worth'], lang)}({state_after['self_worth']:.2f})。"
            f"当前内在倾向：{_DRIVE_LABELS[lang][drive_code]}。"
        )
    elif lang == "ja":
        if not moved:
            impulse_part = "今回の発話は穏やかな日常会話であり、目立った感情変動は発生していません。"
        else:
            top_bits = [
                f"{dim_labels[d]}が{_describe_delta(v, lang)}({v:+.2f})" for d, v in moved[:3]
            ]
            impulse_part = f"今回の感情刺激は、{'、'.join(top_bits)}として表れています。"
        if clean_signals:
            impulse_part += f" 検出された対人サイン：{'、'.join(clean_signals)}。"
        if hours_since_last_turn >= 8.0:
            impulse_part += f"（前回のやり取りから {hours_since_last_turn:.1f} 時間経過しており、時間経過による自然な減衰・距離感が反映されています。）"

        state_part = (
            f"プロファイル「{profile_name}」の現在状態："
            f"喜び {_describe_level(state_after['dopamine'], lang)}({state_after['dopamine']:.2f})、"
            f"ストレス {_describe_level(state_after['cortisol'], lang)}({state_after['cortisol']:.2f})、"
            f"親密さ {_describe_level(state_after['oxytocin'], lang)}({state_after['oxytocin']:.2f})、"
            f"覚醒度 {_describe_level(state_after['arousal'], lang)}({state_after['arousal']:.2f})、"
            f"距離感 {_describe_level(state_after['attachment_gap'], lang)}({state_after['attachment_gap']:.2f})、"
            f"自己肯定感 {_describe_level(state_after['self_worth'], lang)}({state_after['self_worth']:.2f})。"
            f"現在の行動傾向：{_DRIVE_LABELS[lang][drive_code]}。"
        )
    else:
        if not moved:
            impulse_part = (
                "This turn is emotionally neutral everyday conversation with no notable impulse shift."
            )
        else:
            top_bits = [
                f"{dim_labels[d]}: {_describe_delta(v, lang)} ({v:+.2f})" for d, v in moved[:3]
            ]
            impulse_part = f"Primary emotional impulses this turn: {'; '.join(top_bits)}."
        if clean_signals:
            impulse_part += f" Interpersonal cues detected: {', '.join(clean_signals)}."
        if hours_since_last_turn >= 8.0:
            impulse_part += (
                f" ({hours_since_last_turn:.1f}h elapsed since last turn; natural homeostatic decay applied.)"
            )

        state_part = (
            f"Profile '{profile_name}' current state: "
            f"dopamine {_describe_level(state_after['dopamine'], lang)} ({state_after['dopamine']:.2f}), "
            f"cortisol {_describe_level(state_after['cortisol'], lang)} ({state_after['cortisol']:.2f}), "
            f"oxytocin {_describe_level(state_after['oxytocin'], lang)} ({state_after['oxytocin']:.2f}), "
            f"arousal {_describe_level(state_after['arousal'], lang)} ({state_after['arousal']:.2f}), "
            f"attachment_gap {_describe_level(state_after['attachment_gap'], lang)} ({state_after['attachment_gap']:.2f}), "
            f"self_worth {_describe_level(state_after['self_worth'], lang)} ({state_after['self_worth']:.2f}). "
            f"Active regulatory drive: {_DRIVE_LABELS[lang][drive_code]}."
        )

    rel_part = ""
    if relational_after is not None:
        b = float(relational_after.get("bond_intimacy", 0.15))
        g = float(relational_after.get("guardedness", 0.10))
        p = float(relational_after.get("romantic_pull", 0.05))
        if lang == "zh":
            stage = "初识阶段" if b < 0.28 else ("熟络朋友" if b < 0.62 else "长期深伴")
            rel_part = (
                f"长期关系底色：{stage}（亲密底蕴 {b:.2f}、芥蒂防备 {g:.2f}、亲密张力 {p:.2f}）。"
            )
        elif lang == "ja":
            stage = "知り合ったばかり" if b < 0.28 else ("打ち解けた関係" if b < 0.62 else "深い信頼関係")
            rel_part = (
                f"長期的な関係性：{stage}（親密土台 {b:.2f}、警戒・しこり {g:.2f}、親密張力 {p:.2f}）。"
            )
        else:
            stage = (
                "early acquaintance"
                if b < 0.28
                else ("familiar closeness" if b < 0.62 else "deep long-term bond")
            )
            rel_part = (
                f"Long-term relationship ledger: {stage} "
                f"(bond_intimacy {b:.2f}, guardedness {g:.2f}, romantic_pull {p:.2f})."
            )

    summary = f"{impulse_part} {state_part}" + (f" {rel_part}" if rel_part else "")
    return {
        "summary": summary,
        "impulse_explanation": impulse_part,
        "state_explanation": state_part,
        "relational_explanation": rel_part,
        "drive_label": _DRIVE_LABELS[lang][drive_code],
        "guidance": _DRIVE_GUIDANCE[lang][drive_code],
    }
