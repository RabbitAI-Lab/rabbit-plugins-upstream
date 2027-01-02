#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""social-ad-word-check：中文社媒/广告文案绝对化用语自查（仅供自查）。

用法:
    python3 scripts/social_ad_word_check.py INPUT [--words WORDS_FILE]

只读输入文件，不修改、不覆盖、不联网。
"""

import argparse
import sys
from pathlib import Path

BUILTIN_TERMS = [
    "国家级",
    "全网第一",
    "最便宜",
    "顶级",
    "永久有效",
    "根治",
    "100%",
    "绝对安全",
    "无副作用",
    "史上最低",
]

SUGGESTIONS = {
    "国家级": "建议改为客观描述，例如“符合行业常见标准”",
    "全网第一": "建议改为“受到很多用户欢迎”",
    "最便宜": "建议改为“价格比较实惠”",
    "顶级": "建议改为“品质不错”",
    "永久有效": "建议改为“在有效期内可用”",
    "根治": "建议改为“有助于改善”",
    "100%": "建议改为“大多数情况下”",
    "绝对安全": "建议改为“安全性经过检测”",
    "无副作用": "建议改为“暂未发现明显不适反应”",
    "史上最低": "建议改为“本次价格较低”",
}

DEFAULT_SUGGESTION = "建议改为更客观、可核实的表述"

DISCLAIMER = "结果仅供自查，不代表平台审核结论，也不代表已了解全部平台规则。"


def read_text(path):
    try:
        data = Path(path).read_bytes()
    except FileNotFoundError:
        raise SystemExit_error("找不到输入文件：%s" % path)
    except IsADirectoryError:
        raise SystemExit_error("输入是目录，请给一个文本文件：%s" % path)
    except OSError as exc:
        raise SystemExit_error("读取文件失败：%s（%s）" % (path, exc))
    try:
        return data.decode("utf-8-sig")
    except UnicodeDecodeError:
        raise SystemExit_error("文件不是 UTF-8 文本，无法读取：%s" % path)


def SystemExit_error(message):
    print("错误：" + message, file=sys.stderr)
    sys.exit(2)


def load_custom_terms(path):
    text = read_text(path)
    terms = []
    for raw in text.splitlines():
        term = raw.strip()
        if term and not term.startswith("#"):
            terms.append(term)
    return terms


def scan_line(line, terms):
    """返回该行命中列表 [(列号(1-based), 词), ...]，按出现顺序，不重复计算重叠。"""
    hits = []
    i = 0
    n = len(line)
    while i < n:
        matched = None
        for term in terms:
            if term and line.startswith(term, i):
                if matched is None or len(term) > len(matched):
                    matched = term
        if matched:
            hits.append((i + 1, matched))
            i += len(matched)
        else:
            i += 1
    return hits


def main(argv=None):
    parser = argparse.ArgumentParser(
        description="中文社媒/广告文案绝对化用语自查（仅供自查）"
    )
    parser.add_argument("input", help="待检查的 UTF-8 文本文件")
    parser.add_argument("--words", help="自定义词表文件，每行一个词")
    args = parser.parse_args(argv)

    terms = list(BUILTIN_TERMS)
    if args.words:
        terms.extend(load_custom_terms(args.words))
    # 长词优先，避免短词抢先匹配
    terms = sorted({t for t in terms if t}, key=len, reverse=True)

    text = read_text(args.input)
    lines = text.splitlines()

    total = 0
    print("广告词自查开始（%s）" % args.input)
    for idx, line in enumerate(lines, start=1):
        for col, term in scan_line(line, terms):
            total += 1
            suggestion = SUGGESTIONS.get(term, DEFAULT_SUGGESTION)
            print("第%d行 第%d列 [%s] %s" % (idx, col, term, suggestion))

    print("自查完成，共发现 %d 处可能出问题的用语。" % total)
    print(DISCLAIMER)
    return 0


if __name__ == "__main__":
    sys.exit(main())
