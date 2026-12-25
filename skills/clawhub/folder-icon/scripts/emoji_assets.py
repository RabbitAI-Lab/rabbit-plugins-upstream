#!/usr/bin/env python3
"""
emoji_assets.py — Fluent Emoji 3D 资产 → 目录 ico（方案 E，MIT 源）

资产: microsoft/fluentui-emoji（MIT, Copyright (c) Microsoft Corporation）
结构: assets/<Emoji名称>/3D/<snake_case>_3d.png（名称平铺，1595 个）

用法:
    python3 emoji_assets.py --emoji "Video game" --out DIR --name game.ico
    python3 emoji_assets.py --map mapping.yaml --icons-dir "D:\\目标\\.folder-icons"
    python3 emoji_assets.py --search game        # 按名字搜可用 emoji

mapping.yaml 格式:
    My Action Game: Crossed swords
    My Game Library: Video game
"""
import argparse
import io
import os
import struct
import subprocess

RAW = "https://raw.githubusercontent.com/microsoft/fluentui-emoji/main/assets/"
SIZES = [16, 24, 32, 48, 64, 128, 256]


def ensure_repo(cache_dir=".fluent-emoji-cache"):
    """无 checkout 的元数据克隆（--filter=blob:none --no-checkout，只取目录树不下载 PNG，
    避免 1595 个 PNG 全量物化把 clone 拖死——2026-12-23 实测教训）；文件内容走 raw 直取"""
    d = os.path.join(cache_dir, "fluentui-emoji")
    if not os.path.isdir(os.path.join(d, ".git")):
        subprocess.run(["git", "clone", "--depth", "1", "--filter=blob:none",
                        "--no-checkout", "--quiet",
                        "https://github.com/microsoft/fluentui-emoji.git", d], check=True)
    return d


def repo_dir(cache_dir=".fluent-emoji-cache"):
    d = os.path.join(cache_dir, "fluentui-emoji")
    return d if os.path.isdir(os.path.join(d, ".git")) else ensure_repo(cache_dir)


def _raw_fetch(remote_path, cache_dir):
    """raw 直取单个 3D PNG（带缓存）；URL 空格需转义"""
    import urllib.parse
    import urllib.request
    os.makedirs(cache_dir, exist_ok=True)
    local = os.path.join(cache_dir, "blob_" + remote_path.replace("/", "_"))
    if not os.path.isfile(local):
        url = RAW + urllib.parse.quote(remote_path)
        with urllib.request.urlopen(url, timeout=30) as r:
            data = r.read()
        with open(local, "wb") as f:
            f.write(data)
    return local


def find_png(name, cache_dir=".fluent-emoji-cache"):
    """按 emoji 名称找 3D PNG：raw 直取精确路径，404 时用 ls-tree 模糊匹配（不物化仓库）"""
    snake = name.lower().replace(" ", "_")
    try:
        return _raw_fetch(f"{name}/3D/{snake}_3d.png", cache_dir)
    except Exception:
        pass
    root = repo_dir(cache_dir)
    names = subprocess.run(["git", "ls-tree", "--name-only", "HEAD", "assets/"],
                           cwd=root, check=True, capture_output=True,
                           text=True).stdout.splitlines()
    names = [n.split("assets/")[-1] for n in names]
    for entry in names:
        if entry.lower() == name.lower():
            snake2 = entry.lower().replace(" ", "_")
            return _raw_fetch(f"{entry}/3D/{snake2}_3d.png", cache_dir)
    raise FileNotFoundError(f"emoji 3D 资产未找到: {name}")


def search(keyword, cache_dir=".fluent-emoji-cache"):
    root = repo_dir(cache_dir)
    names = subprocess.run(["git", "ls-tree", "--name-only", "HEAD", "assets/"],
                           cwd=root, check=True, capture_output=True,
                           text=True).stdout.splitlines()
    names = [n.split("assets/")[-1] for n in names]
    kw = keyword.lower()
    return [e for e in sorted(names) if kw in e.lower()]


def png_to_ico(im, path):
    """全 PNG 层 ICO（7 尺寸；实测 Windows Explorer 可正常显示）"""
    from PIL import Image
    blobs = []
    for s in SIZES:
        buf = io.BytesIO()
        im.resize((s, s), Image.LANCZOS).save(buf, format="PNG")
        blobs.append((s, buf.getvalue()))
    out = struct.pack("<HHH", 0, 1, len(blobs))
    offset = 6 + 16 * len(blobs)
    for s, data in blobs:
        out += struct.pack("<BBBBHHII", s % 256, s % 256, 0, 0, 1, 32, len(data), offset)
        offset += len(data)
    with open(path, "wb") as f:
        f.write(out + b"".join(d for _, d in blobs))


def emoji_to_ico(name, out_path, cache_dir=".fluent-emoji-cache"):
    from PIL import Image
    p = find_png(name, cache_dir)
    png_to_ico(Image.open(p).convert("RGBA"), out_path)
    return out_path


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--emoji", help="emoji 名称（assets/ 目录名）")
    ap.add_argument("--search", help="按关键词搜索可用 emoji")
    ap.add_argument("--map", help="映射 yaml（文件夹名: emoji 名称）")
    ap.add_argument("--icons-dir", help="覆盖该目录内 .folder-icons 的同名 ico（需配 --map）")
    ap.add_argument("--out", help="输出 ico 路径（配 --emoji）")
    ap.add_argument("--name", default="emoji.ico")
    ap.add_argument("--cache", default=".fluent-emoji-cache")
    args = ap.parse_args()

    if args.search:
        hits = search(args.search, args.cache)
        print("\n".join(hits) or "(无匹配)")
        return
    if args.emoji:
        out = args.out or args.name
        emoji_to_ico(args.emoji, out, args.cache)
        print(f"[ok] {args.emoji} -> {out}")
        return
    if args.map:
        import yaml
        m = yaml.safe_load(open(args.map, encoding="utf-8"))
        icons_dir = args.icons_dir
        for folder, emoji in m.items():
            # 同名覆盖约定: desktop.ini 指向不变时按既有 ico 名匹配；否则用 emoji 名
            target = os.path.join(icons_dir, f"{emoji.lower().replace(' ', '_')}.ico")
            emoji_to_ico(emoji, target, args.cache)
            print(f"[ok] {folder} <- {emoji} -> {target}")
        return
    ap.print_help()


if __name__ == "__main__":
    main()
