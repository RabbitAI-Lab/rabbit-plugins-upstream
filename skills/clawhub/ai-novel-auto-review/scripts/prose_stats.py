#!/usr/bin/env python3
"""文笔与叙事力度硬指标统计：给四维打分提供可复现的数字，再让模型解释。

用法:
    python prose_stats.py --text chapters/C01.txt [--out chapters/C01.prose.json]

统计项：句长节奏、短句/长句占比、对话占比、形容词与副词密度、
万能形容词、比喻密度、五感词分布、动作动词密度、抽象升华词、金句短段。

这些数字不是分数，是证据。分数仍需模型对照 scoring-rubric 锚点给。
"""

import argparse
import json
import re
import statistics
import sys
from pathlib import Path

ADJ_ADV_MARKERS = ["的", "地", "得"]

GENERIC_ADJECTIVES = [
    "美丽", "漂亮", "英俊", "巨大", "深深", "无比", "极其", "十分", "非常",
    "愤怒", "悲伤", "恐惧", "兴奋", "温柔", "冰冷", "寂静", "安静", "猛烈",
    "疯狂", "复杂", "坚定", "疲惫", "绝望", "痛苦", "强大", "可怕",
]

SIMILE_MARKERS = ["像", "好像", "如同", "仿佛", "宛如", "似的", "一般", "犹如"]

SENSES = {
    "视觉": ["看见", "看到", "望", "盯着", "扫", "亮", "暗", "红", "白", "黑", "光", "影"],
    "听觉": ["听", "声音", "响", "吼", "喊", "闷响", "咔", "吱", "嗡", "静"],
    "触觉": ["冷", "热", "烫", "疼", "痛", "湿", "黏", "粗糙", "硬", "软", "抖", "颤"],
    "嗅味": ["气味", "味道", "腥", "香", "臭", "苦", "甜", "涩", "酸"],
    "身体反应": ["心跳", "呼吸", "喉咙", "胃", "后背", "指尖", "头皮", "汗", "腿"],
}

ACTION_VERBS = [
    "抓", "拽", "推", "撞", "踢", "甩", "摁", "攥", "咬", "扑", "退", "蹲",
    "捂", "掐", "拍", "砸", "摔", "扯", "拧", "塞", "抽", "翻", "踩", "挡",
]

ABSTRACT_WORDS = [
    "意义", "命运", "宿命", "灵魂", "人生", "终究", "注定", "原来", "明白",
    "何尝", "或许", "所谓", "真相", "救赎", "成长", "孤独",
]

DIALOGUE = re.compile(r"[“\"「『][^”\"」』]{0,300}[”\"」』]")
SENT_SPLIT = re.compile(r"[。！？!?…]+|(?<=[”』」])")
SPEECH_TAGS = ["说道", "问道", "答道", "开口道", "低声道", "沉声道"]


def count_any(text: str, words) -> int:
    return sum(text.count(w) for w in words)


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--text", required=True)
    ap.add_argument("--out", default="")
    args = ap.parse_args()

    path = Path(args.text)
    if not path.is_file():
        print(f"[error] 文件不存在: {path}", file=sys.stderr)
        return 1
    text = path.read_text(encoding="utf-8-sig", errors="replace")

    plain = re.sub(r"\s+", "", text)
    chars = len(plain) or 1
    paragraphs = [p.strip() for p in text.split("\n") if p.strip()]
    sentences = [s.strip() for s in SENT_SPLIT.split(text) if s and s.strip()]
    sent_lens = [len(re.sub(r"\s+", "", s)) for s in sentences] or [0]

    dialogue_chars = sum(len(m.group(0)) for m in DIALOGUE.finditer(text))
    narration = DIALOGUE.sub("", text)
    narration_plain = re.sub(r"\s+", "", narration)
    n_chars = len(narration_plain) or 1

    def per_k(charset_text: str, n: int, words) -> float:
        return round(count_any(charset_text, words) / n * 1000, 1)

    marker_density = round(sum(narration_plain.count(m) for m in ADJ_ADV_MARKERS) / n_chars * 1000, 1)
    generic_adjs = {w: narration.count(w) for w in GENERIC_ADJECTIVES if narration.count(w) > 0}
    similes = {w: text.count(w) for w in SIMILE_MARKERS if text.count(w) > 0}
    simile_total = sum(similes.values())

    sense_counts = {k: count_any(text, v) for k, v in SENSES.items()}
    action_total = count_any(text, ACTION_VERBS)
    abstract_total = count_any(text, ABSTRACT_WORDS)

    # 连续比喻段：一段里比喻标记 >=3 次
    simile_dense_paras = [p[:30] for p in paragraphs if count_any(p, SIMILE_MARKERS) >= 3]

    # 金句短段：<=25 字且含抽象词
    punch_lines = []
    for p in paragraphs:
        clean = re.sub(r"\s+", "", p)
        if len(clean) <= 25 and any(w in clean for w in ABSTRACT_WORDS):
            punch_lines.append(clean)

    speech_tag_total = count_any(text, SPEECH_TAGS)

    stats = {
        "file": path.name,
        "chars": chars,
        "paragraphs": len(paragraphs),
        "sentences": len(sentences),
        "avg_sentence_chars": round(statistics.mean(sent_lens), 1),
        "median_sentence_chars": statistics.median(sent_lens),
        "max_sentence_chars": max(sent_lens),
        "short_sentence_ratio": round(sum(1 for x in sent_lens if x <= 15) / len(sent_lens), 3),
        "long_sentences_gt60": sum(1 for x in sent_lens if x > 60),
        "dialogue_ratio": round(dialogue_chars / chars, 3),
        "adj_adv_marker_per_1k": marker_density,
        "generic_adjectives": generic_adjs,
        "generic_adjective_total": sum(generic_adjs.values()),
        "simile_total": simile_total,
        "simile_per_1k": round(simile_total / chars * 1000, 1),
        "simile_markers": similes,
        "simile_dense_paragraphs": simile_dense_paras[:10],
        "sense_counts": sense_counts,
        "sense_total": sum(sense_counts.values()),
        "action_verb_total": action_total,
        "action_verb_per_1k": round(action_total / chars * 1000, 1),
        "abstract_word_total": abstract_total,
        "abstract_word_per_1k": round(abstract_total / chars * 1000, 1),
        "punch_line_count": len(punch_lines),
        "punch_lines": punch_lines[:10],
        "speech_tag_total": speech_tag_total,
    }

    # 结论性信号，供模型解释（不是分数）。文本太短时比例失真，不出信号。
    flags = []
    if chars < 800:
        flags.append("样本文本过短（<800 字），比例类信号仅供参考，建议按整章统计")
    elif stats["short_sentence_ratio"] < 0.15 and stats["avg_sentence_chars"] > 32:
        flags.append("长句偏多、短句偏少：呼吸感可能不足")
    if chars >= 800:
        if marker_density > 60:
            flags.append("“的/地/得”密度偏高：形容词堆砌风险")
        if stats["action_verb_per_1k"] < 8:
            flags.append("动作动词密度偏低：叙事可能靠解释而非动作")
        if stats["simile_per_1k"] > 6:
            flags.append("比喻密度偏高：可能有“像A像B”撑长度")
        if stats["abstract_word_per_1k"] > 8:
            flags.append("抽象词偏多：升华/主题字幕风险")
        if stats["sense_total"] / chars * 1000 < 10:
            flags.append("五感词偏少：画面感可能偏弱")
        if stats["dialogue_ratio"] < 0.1 and stats["chars"] > 2000:
            flags.append("对话占比很低：可能叙述过载或信息倾倒")
    stats["signals"] = flags

    print(f"{path.name}  字数 {stats['chars']}｜段 {stats['paragraphs']}｜句 {stats['sentences']}")
    print(f"  句长 均 {stats['avg_sentence_chars']} / 中位 {stats['median_sentence_chars']} / 最长 {stats['max_sentence_chars']}")
    print(f"  短句占比 {stats['short_sentence_ratio']*100:.1f}%｜>60字长句 {stats['long_sentences_gt60']} 句｜对话占比 {stats['dialogue_ratio']*100:.1f}%")
    print(f"  的/地/得 每千字 {marker_density}｜万能形容词 {stats['generic_adjective_total']} 处")
    print(f"  比喻 每千字 {stats['simile_per_1k']}（共 {simile_total}）｜连续比喻段 {len(simile_dense_paras)} 段")
    print(f"  动作动词 每千字 {stats['action_verb_per_1k']}｜抽象词 每千字 {stats['abstract_word_per_1k']}｜金句短段 {len(punch_lines)}")
    print("  五感：" + "、".join(f"{k}{v}" for k, v in sense_counts.items()))
    if flags:
        print("  信号：" + "；".join(flags))

    if args.out:
        out = Path(args.out)
        out.parent.mkdir(parents=True, exist_ok=True)
        out.write_text(json.dumps(stats, ensure_ascii=False, indent=2), encoding="utf-8")
        print(f"结果已写入: {out}")
    return 0


if __name__ == "__main__":
    sys.exit(main())