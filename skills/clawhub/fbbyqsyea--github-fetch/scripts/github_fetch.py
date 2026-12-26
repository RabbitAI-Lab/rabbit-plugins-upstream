#!/usr/bin/env python3
"""github_fetch — 从 GitHub 拉取仓库/release 资产/单文件，直连优先，代理自动降级。

用法:
  # 下载单个 URL（release 资产 / raw 文件 / 归档）
  github_fetch.py <github-url> [--out DIR] [--extract] [--install DIR]
                  [--sha256 HEX] [--verify-url URL] [--timeout 20] [--min-speed 1M]

  # 查询最新 release 并匹配资产下载（--asset-pattern 正则，默认取第一个）
  github_fetch.py --release owner/repo [--tag latest] [--asset-pattern REGEX] [--out DIR]

  # clone 整个仓库（含子模块）
  github_fetch.py --clone owner/repo [--recursive] [--branch main] [--depth 1] [--out DIR]

环境变量:
  GITHUB_PROXIES   代理前缀列表（逗号分隔），覆盖默认镜像
"""
from __future__ import annotations

import argparse
import hashlib
import json
import os
import re
import shutil
import subprocess
import sys
import time
from pathlib import Path

DEFAULT_PROXIES = [
    "https://ghfast.top",
    "https://gh-proxy.com",
    "https://ghproxy.net",
    "https://gh.ddlc.top",
    "https://github.moeyy.xyz",
]


def _parse_speed(s: str) -> float:
    """把 1.5M / 800K / 1234 解析为字节/秒"""
    s = s.strip().upper()
    if s.endswith("K"):
        return float(s[:-1]) * 1024
    if s.endswith("M"):
        return float(s[:-1]) * 1048576
    if s.endswith("G"):
        return float(s[:-1]) * 1073741824
    try:
        return float(s)
    except ValueError:
        return 0.0


def _run(cmd, timeout=None, **kw):
    return subprocess.run(cmd, capture_output=True, text=True, timeout=timeout, **kw)


def probe_speed(url: str, timeout: int = 15) -> tuple[bool, float, int, bool]:
    """测速：请求前 1MB。返回 (可用, 速度B/s, http状态码)。206=支持range(可续传)。
    小文件（服务器忽略 range 返回 200 且 <1MB 已完整拉回）不受测速门槛限制。"""
    try:
        r = subprocess.run(
            ["curl", "-sL", "-o", "/dev/null", "-r", "0-1048575", "-m", str(timeout - 1),
             "-w", "%{http_code} %{speed_download} %{size_download}", url],
            capture_output=True, text=True, timeout=timeout)
        out = r.stdout.strip().split()
        code = int(out[0]) if out else 0
        speed = _parse_speed(out[1]) if len(out) > 1 else 0.0
        size = _parse_speed(out[2]) if len(out) > 2 else 0.0
        # rc=0 且拉回 <1MB：range 上限就是 1MB，说明文件本身 <1MB 且已完整快速拉回
        small_complete = r.returncode == 0 and code in (200, 206) and 0 < size < 1048576
        return code in (200, 206) and (speed > 0 or small_complete), speed, code, small_complete
    except subprocess.TimeoutExpired:
        return False, 0.0, 0, False


def pick_best_mirror(gh_url: str, proxies: list[str], timeout: int = 15,
                     min_speed: float = 1024 * 1024) -> tuple[str | None, str | None, float]:
    """直连优先，不行就探测代理。返回 (下载URL, 来源名, 速度)。"""
    ok, speed, code, small = probe_speed(gh_url, timeout)
    if ok and (speed >= min_speed or small):
        return gh_url, "直连", speed
    if ok:
        print(f"[i] 直连偏慢（{code}，{speed/1024:.0f}KB/s），探测代理镜像...")
    else:
        print(f"[i] 直连不可用（{code}，{speed/1024:.0f}KB/s），探测代理镜像...")
    best_url, best_name, best_speed = None, None, 0.0
    for p in proxies:
        proxied = f"{p}/{gh_url}"
        pok, sp, pcode, _ = probe_speed(proxied, timeout)
        if pok and sp > best_speed:
            best_url, best_name, best_speed = proxied, p, sp
            print(f"    {p}: {pcode} {sp/1024:.0f}KB/s  ✓")
        else:
            print(f"    {p}: {pcode} {sp/1024:.0f}KB/s  ✗")
    if best_url is None and ok:
        print("[!] 所有代理不可用，回退慢速直连（下载可能较久，支持断点续传）")
        return gh_url, "直连(慢速兜底)", speed
    return best_url, best_name, best_speed


def download(url: str, dest: Path, min_speed_hint: bool = True, timeout: int = 600) -> bool:
    """断点续传下载。dest 已存在则继续。返回是否成功。
    rc=33（服务器不支持 range 续传）时删掉半截文件从头重下。"""
    retries = 3
    for attempt in (1, 2):
        cmd = ["curl", "-sfL", "-o", str(dest), "--retry", str(retries),
               "--retry-delay", "2", "-m", str(timeout), url]
        if attempt == 1:
            cmd[2:2] = ["-C", "-"]
        t0 = time.time()
        try:
            r = _run(cmd, timeout=timeout * (retries + 1) + 30)
        except subprocess.TimeoutExpired:
            print(f"[x] 下载超时（{timeout}s x {retries+1} 次尝试）: {url}")
            return False
        dt = time.time() - t0
        if r.returncode == 33 and attempt == 1:
            print("[i] 服务器不支持断点续传（rc=33），删除半截文件从头重下...")
            dest.unlink(missing_ok=True)
            continue
        if r.returncode != 0 or not dest.exists() or dest.stat().st_size == 0:
            print(f"[x] 下载失败 rc={r.returncode}: {url}")
            return False
        print(f"[✓] 下载完成 {dest.stat().st_size/1048576:.1f}MB，耗时 {dt:.1f}s，来源 url={url}")
        return True
    return False


def sha256_of(path: Path) -> str:
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for chunk in iter(lambda: f.read(1024 * 1024), b""):
            h.update(chunk)
    return h.hexdigest()


def verify(dest: Path, sha256: str | None = None, verify_url: str | None = None) -> bool:
    if sha256:
        actual = sha256_of(dest)
        ok = actual.lower() == sha256.lower()
        print(f"[{'✓' if ok else '✗'}] SHA256 {'匹配' if ok else f'不匹配: 期望{sha256} 实际{actual}'}")
        return ok
    if verify_url:
        r = _run(["curl", "-sfL", "-m", "30", verify_url], timeout=60)
        if r.returncode != 0 or not r.stdout.strip():
            print(f"[!] checksums 文件拉取失败（rc={r.returncode}），无法校验: {verify_url}")
            return True
        expected = None
        for line in r.stdout.splitlines():
            m = re.match(r"^([0-9a-fA-F]{64})\s+\*?(.+)$", line.strip())
            if m and dest.name in m.group(2):
                expected = m.group(1).lower()
                break
        if expected:
            actual = sha256_of(dest)
            ok = actual == expected
            print(f"[{'✓' if ok else '✗'}] SHA256(官方) {'匹配' if ok else '不匹配'}")
            return ok
        print(f"[!] checksums 文件中未找到 {dest.name} 条目，跳过校验（请人工确认）")
    return True


def extract(dest: Path, out_dir: Path) -> Path | None:
    """解压，返回解压后的顶层目录（若有）。"""
    out_dir.mkdir(parents=True, exist_ok=True)
    name = dest.name.lower()
    try:
        if name.endswith((".tar.xz", ".tar.gz", ".tar.bz2", ".tar", ".tgz", ".tar.zst")):
            r = _run(["tar", "xf", str(dest), "-C", str(out_dir)], timeout=600)
            if r.returncode != 0:
                print(f"[x] tar 解压失败 rc={r.returncode}: {r.stderr.strip()[:200]}")
                return None
        elif name.endswith(".zip"):
            r = _run(["unzip", "-q", "-o", str(dest), "-d", str(out_dir)], timeout=600)
            if r.returncode != 0:
                print(f"[x] unzip 解压失败 rc={r.returncode}: {r.stderr.strip()[:200]}")
                return None
        else:
            print("[i] 非归档文件，跳过解压")
            return None
    except Exception as e:
        print(f"[x] 解压失败: {e}")
        return None
    # 找顶层目录
    subs = [p for p in out_dir.iterdir() if p.is_dir() and not p.name.startswith(".")]
    print(f"[✓] 已解压到 {out_dir}")
    return subs[0] if len(subs) == 1 else None


def install(src: Path, install_dir: Path, links: list[str] | None = None) -> None:
    """安装：复制 bin 到 install_dir，按需建符号链接到 /usr/local/bin。"""
    install_dir.mkdir(parents=True, exist_ok=True)
    src_bin = src if src.is_dir() else src.parent
    # 常见结构：顶层/bin，或直接可执行文件
    if (src / "bin").is_dir():
        src_bin = src / "bin"
    shutil.copytree(src_bin, install_dir / src_bin.name, dirs_exist_ok=True)
    print(f"[✓] 已安装 {src_bin.name} -> {install_dir}")
    if links:
        for link in links:
            target = src_bin / link
            if target.exists():
                dst = Path("/usr/local/bin") / link
                try:
                    dst.unlink(missing_ok=True)
                    dst.symlink_to(target)
                    print(f"[✓] 符号链接: {dst} -> {target}")
                except PermissionError:
                    print(f"[!] 无权限写 /usr/local/bin，请手动: sudo ln -sf {target} {dst}")


def resolve_release(owner_repo: str, tag: str = "latest",
                    pattern: str = None, proxies: list[str] = None) -> str:
    """查 release 资产 URL。tag 缺省 latest；pattern 正则匹配资产名（默认第一个）。
    直连 API 失败时逐个尝试代理前缀。"""
    api = f"https://api.github.com/repos/{owner_repo}/releases/{tag}"
    token = os.environ.get("GITHUB_TOKEN") or os.environ.get("GH_TOKEN")
    auth = ["-H", f"Authorization: Bearer {token}"] if token else []
    data = None
    rate_limited = False
    for cand in [api] + [f"{p}/{api}" for p in (proxies or [])]:
        # token 只发给官方 API，绝不经过第三方代理
        hdr = auth if cand == api else []
        r = _run(["curl", "-sfL", "-m", "20"] + hdr + [cand], timeout=30)
        if r.returncode != 0:
            continue
        try:
            parsed = json.loads(r.stdout)
        except json.JSONDecodeError:
            continue
        if isinstance(parsed, dict) and "assets" in parsed:
            data = parsed
            if cand != api:
                print(f"[i] release API 经代理 {cand.split('/https:')[0]} 获取")
            break
        if isinstance(parsed, dict) and "message" in parsed:
            if "rate limit" in parsed["message"].lower():
                rate_limited = True
                continue
            print(f"[x] API 返回异常: {parsed['message']}")
            sys.exit(1)
    if data is not None:
        tag_name = data.get("tag_name", "?")
        names = [a["name"] for a in data.get("assets", [])]
    else:
        # 无 API 兜底：releases/latest 的 302 拿 tag，expanded_assets 页面拿资产列表
        if rate_limited:
            print("[i] API 限流，走网页兜底（设置 GITHUB_TOKEN 可提升限额）")
        else:
            print("[i] API 不可用，走网页兜底")
        tag_name = tag
        if tag == "latest":
            r = _run(["curl", "-s", "-o", "/dev/null", "-m", "20",
                      "-w", "%{redirect_url}",
                      f"https://github.com/{owner_repo}/releases/latest"], timeout=30)
            m = re.search(r"/releases/tag/(.+)$", r.stdout.strip())
            if not m:
                print("[x] 无法解析最新 tag（直连与代理均失败，请手动指定完整 URL）")
                sys.exit(1)
            tag_name = m.group(1)
        r = _run(["curl", "-sfL", "-m", "20",
                  f"https://github.com/{owner_repo}/releases/expanded_assets/{tag_name}"], timeout=30)
        names = sorted(set(re.findall(
            rf"/{re.escape(owner_repo)}/releases/download/{re.escape(tag_name)}/([^\"'\s>]+)", r.stdout)))
    if not names:
        print("[x] 该 release 无资产（或资产列表获取失败）")
        sys.exit(1)
    print(f"[i] release={tag_name} 资产: {', '.join(names)}")
    if pattern:
        cands = [n for n in names if re.search(pattern, n)]
        if not cands:
            print(f"[x] 无资产匹配 {pattern}")
            sys.exit(1)
        pick = cands[0]
    else:
        pick = names[0]
    return f"https://github.com/{owner_repo}/releases/download/{tag_name}/{pick}"


def main():
    ap = argparse.ArgumentParser(description="GitHub 拉取：直连→代理→续传→校验→解压→安装")
    ap.add_argument("url", nargs="?", help="GitHub 下载 URL")
    ap.add_argument("--release", metavar="owner/repo", help="查询最新 release 并下载资产")
    ap.add_argument("--tag", default="latest")
    ap.add_argument("--asset-pattern", help="正则匹配资产名")
    ap.add_argument("--clone", metavar="owner/repo", help="git clone 整个仓库")
    ap.add_argument("--recursive", action="store_true", help="clone 含子模块")
    ap.add_argument("--branch", default=None)
    ap.add_argument("--depth", type=int, default=1)
    ap.add_argument("--out", default=".", help="输出目录")
    ap.add_argument("--extract", action="store_true", help="下载后解压")
    ap.add_argument("--install", metavar="DIR", help="安装到指定目录（配合 --extract）")
    ap.add_argument("--link", action="append", default=[], metavar="NAME",
                    help="为安装产物中的可执行文件名建 /usr/local/bin 符号链接（可多次）")
    ap.add_argument("--sha256", help="期望 SHA256 哈希")
    ap.add_argument("--verify-url", help="官方 checksums.sha256 地址")
    ap.add_argument("--min-speed", default="1M", help="直连可接受的最低速度（默认 1M）")
    ap.add_argument("--timeout", type=int, default=600, help="下载超时秒数")
    args = ap.parse_args()

    proxies = [p.strip() for p in os.environ.get("GITHUB_PROXIES", "").split(",") if p.strip()] \
        or DEFAULT_PROXIES
    out_dir = Path(args.out)
    out_dir.mkdir(parents=True, exist_ok=True)
    min_speed = _parse_speed(args.min_speed)

    # clone 分支
    if args.clone:
        url = f"https://github.com/{args.clone}.git"
        cmd = ["git", "clone"]
        if args.recursive:
            cmd.append("--recursive")
        if args.depth and args.depth > 0:
            cmd += ["--depth", str(args.depth)]
        if args.branch:
            cmd += ["--branch", args.branch]
        cmd += [url, str(out_dir / args.clone.split("/")[-1])]
        print(f"[i] git clone {url}")
        target = out_dir / args.clone.split("/")[-1]
        try:
            r = _run(cmd, timeout=1800)
        except subprocess.TimeoutExpired:
            print("[x] 直连 clone 超时")
            r = None
        if r is not None and r.returncode == 0:
            print("[✓] clone 完成")
            return
        # 直连 clone 失败 → 逐个试代理（保留 depth/branch；子模块 URL 不会被代理改写，可能仍失败）
        print("[i] 直连 clone 失败，尝试代理镜像...")
        for p in proxies:
            shutil.rmtree(target, ignore_errors=True)
            cmd2 = ["git", "clone"]
            if args.recursive:
                cmd2.append("--recursive")
            if args.depth and args.depth > 0:
                cmd2 += ["--depth", str(args.depth)]
            if args.branch:
                cmd2 += ["--branch", args.branch]
            cmd2 += [f"{p}/https://github.com/{args.clone}.git", str(target)]
            try:
                r2 = _run(cmd2, timeout=1800)
            except subprocess.TimeoutExpired:
                continue
            if r2.returncode == 0:
                print(f"[✓] clone 成功（经 {p}）")
                if args.recursive:
                    print("[i] 注意: 子模块 URL 未经代理改写，如有子模块失败请单独处理")
                return
        print("[x] clone 失败（直连与所有代理均不可用）")
        sys.exit(1)

    # 解析下载 URL
    if args.release:
        url = resolve_release(args.release, args.tag, args.asset_pattern, proxies)
    elif args.url:
        url = args.url
    else:
        ap.error("需要 <url>、--release 或 --clone 之一")

    dest = out_dir / Path(url.split("?")[0]).name
    if not dest.name:
        dest = out_dir / "download.bin"

    # 下载：直连 → 代理
    best_url, source, speed = pick_best_mirror(url, proxies, min_speed=min_speed)
    if not best_url:
        print("[x] 直连与所有代理均不可用")
        sys.exit(1)
    print(f"[i] 选择 {source}（{speed/1024:.0f}KB/s）")
    if not download(best_url, dest, timeout=args.timeout):
        sys.exit(1)

    # 校验
    if not verify(dest, args.sha256, args.verify_url):
        print("[x] 校验失败，文件已删除")
        dest.unlink(missing_ok=True)
        sys.exit(1)

    # 解压
    extracted = None
    if args.extract:
        extracted = extract(dest, out_dir)

    # 安装
    if args.install:
        src = extracted or dest
        install(src, Path(args.install), links=args.link or None)

    print(f"[✓] 完成，输出: {dest}")
    print("    磁盘占用清理提示: 确认无误后可删除压缩包 "
          f"`rm {dest}`（{dest.stat().st_size/1048576:.0f}MB）")


if __name__ == "__main__":
    main()
