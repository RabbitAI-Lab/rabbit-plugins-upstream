#!/usr/bin/env python3
# repair_desktop_ini.py — 修复 desktop.ini 转义损坏（控制字符混入 IconResource 路径）
#
# 背景：2026-12-18 发现 Documents 下 12+ 个 desktop.ini 因生成时 Python 转义
# 吃掉路径反斜杠，\a \b \n \t \f 变成控制字符（BEL/BS/LF/TAB/FF）混进文件名，
# Explorer 解析失败，图标不显示。
#
# 用法:
#   python3 repair_desktop_ini.py "D:\目标目录"          # 仅报告
#   python3 repair_desktop_ini.py "D:\目标目录" --apply  # 修复重写
#
# 修复策略:
# 1. 逐字节扫描 desktop.ini，找 IconResource 值中的控制字符（<0x20）
# 2. 剥掉控制字符后，对 .folder-icons/*.ico 做最长后缀模糊匹配
#    （BEL 吃首字母场景: 'c3-badge-insignia.ico' -> 'ac3-badge-insignia.ico'）
# 3. 用 chr(92) 显式拼接重写（ANSI + CRLF），杜绝再转义

import argparse
import os
import sys

BS = chr(92)  # 反斜杠，显式取避免转义事故

CONTROL = {b for b in range(0x00, 0x20)}


def strip_controls(text):
    return "".join(ch for ch in text if ord(ch) >= 0x20)


def wsl_path(p):
    """WSL 下把 X:\foo 转成 /mnt/x/foo；原生 Windows 直接返回"""
    if os.name == "posix" and len(p) > 2 and p[1] == ":" and p[2] in (BS, "/"):
        drive = p[0].lower()
        rest = p[2:].replace(BS, "/").replace("//", "/")
        return "/mnt/" + drive + rest
    return p


def find_icon_dir(target):
    d = os.path.join(target, ".folder-icons")
    return d if os.path.isdir(d) else None


def fuzzy_match(stripped_name, candidates):
    """stripped_name 可能缺首字母（\a \b \n \t \f 吃字），按最长后缀匹配"""
    best, score = None, 0
    for c in candidates:
        if stripped_name.endswith(c) or c.endswith(stripped_name):
            if len(c) > score:
                best, score = c, len(c)
    return best


def repair_file(ini_path, icon_dir):
    raw = open(ini_path, "rb").read()
    text = raw.decode("cp1252", errors="replace")
    controls = sorted({hex(ord(ch)) for ch in text if ord(ch) < 0x20
                       and ch not in ("\r", "\n")})
    if not controls and "IconResource=" in text:
        return None  # 干净且结构完整，无需处理

    cleaned = strip_controls(text)
    marker = "IconResource="
    if marker not in cleaned:
        return ("SKIP", "找不到 IconResource", "")
    value = cleaned[cleaned.index(marker) + len(marker):]
    # 去掉可能的 ',0' 索引后缀再匹配
    base = value.rstrip(",0")
    name = base.replace(BS, "/").split("/")[-1]
    candidates = [f for f in os.listdir(icon_dir) if f.lower().endswith(".ico")]
    match = fuzzy_match(name, candidates)
    if not match:
        return ("SKIP", f"无法匹配候选图标（剥控制字符后: {name!r}）", "")
    new_value = ".." + BS + ".folder-icons" + BS + match + ",0"
    new_text = "[.ShellClassInfo]" + chr(13) + chr(10) + marker + new_value + chr(13) + chr(10)
    return ("FIX", "".join(repr(ch) if ord(ch) < 0x20 else ch for ch in text),
            new_text)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("target", help="目标目录（其下子目录含 desktop.ini）")
    ap.add_argument("--apply", action="store_true", help="实际重写（默认仅报告）")
    args = ap.parse_args()

    icon_dir = find_icon_dir(wsl_path(args.target))
    if not icon_dir:
        print("未找到 .folder-icons 目录")
        sys.exit(1)
    target = wsl_path(args.target)

    n_fix = 0
    for entry in sorted(os.listdir(target)):
        sub = os.path.join(target, entry)
        ini = os.path.join(sub, "desktop.ini")
        if not os.path.isdir(sub) or not os.path.isfile(ini):
            continue
        result = repair_file(ini, icon_dir)
        if result is None:
            continue
        status, old, new = result
        if status == "SKIP":
            print(f"[skip] {entry}: {old}")
            continue
        n_fix += 1
        print(f"[corrupt] {entry}")
        print(f"    原文: {old!r}")
        print(f"    修复: {new!r}")
        if args.apply:
            with open(ini, "wb") as f:
                f.write(new.encode("cp1252"))
    print(f"共 {n_fix} 个待修复；{'已重写' if args.apply else '仅报告（加 --apply 执行）'}")


if __name__ == "__main__":
    main()
