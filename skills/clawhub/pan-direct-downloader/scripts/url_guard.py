#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""下载直链与 HTTP 重定向的域名白名单校验。

只允许夸克 / 百度官方 API 与其官方 CDN，以及本机回环地址（仅用于 Edge CDP 登录）。
任何返回的非白名单直链或 30x 跳转目标都会被拒绝，避免跟随未知第三方域名。
"""

from urllib.parse import urljoin, urlparse

# 精确匹配的官方 API 主机
ALLOWED_EXACT_HOSTS = frozenset({
    "pan.quark.cn",
    "drive.quark.cn",
    "drive-pc.quark.cn",
    "drive-h.quark.cn",
    "vt.quark.cn",
    "pan.baidu.com",
    "passport.baidu.com",
    "d.pcs.baidu.com",
})

# 后缀匹配：夸克 CDN（dl-c-*.drive.quark.cn）、百度 PCS CDN（*.pcs.baidu.com）、百度存储节点（*.baidupcs.com）
# 刻意不开放整个 *.baidu.com，仅覆盖实际使用的官方 API 与 CDN 子域
ALLOWED_HOST_SUFFIXES = (".drive.quark.cn", ".pcs.baidu.com", ".baidupcs.com")

MAX_REDIRECTS = 6
_REDIRECT_CODES = frozenset((301, 302, 303, 307, 308))


class BlockedURL(ValueError):
    """目标域名或协议不在允许范围内。"""


def is_allowed_host(host: str, *, allow_local: bool = False) -> bool:
    """判断主机名是否属于允许范围（大小写不敏感）。"""
    h = (host or "").strip().lower().rstrip(".")
    if not h:
        return False
    if allow_local and h in ("127.0.0.1", "localhost"):
        return True
    return h in ALLOWED_EXACT_HOSTS or h.endswith(ALLOWED_HOST_SUFFIXES)


def check_url(url: str, *, allow_local: bool = False) -> str:
    """校验 URL 并返回规范化主机名；不合法时抛出 BlockedURL。"""
    try:
        p = urlparse(url)
    except Exception as e:
        raise BlockedURL(f"无法解析 URL：{e}") from e
    host = (p.hostname or "").lower()
    if p.username or p.password:
        raise BlockedURL("拒绝携带凭据信息的 URL")
    if allow_local and p.scheme in ("http", "ws") and host in ("127.0.0.1", "localhost"):
        return host
    if p.scheme != "https":
        raise BlockedURL(f"拒绝非 HTTPS 链接（{p.scheme or '无协议'}）")
    if p.port not in (None, 443):
        raise BlockedURL(f"拒绝非标准端口（{p.port}）")
    if not is_allowed_host(host, allow_local=allow_local):
        raise BlockedURL(f"拒绝非授权域名：{host or '空主机'}")
    return host


def guarded_get(session, url: str, *, max_redirects: int = MAX_REDIRECTS,
                allow_local: bool = False, **kwargs):
    """逐跳校验重定向目标，仅在白名单域名内跟随；返回最终 Response。

    与 requests 的 allow_redirects=True 行为一致地保留请求头与 Cookie，
    但在发起每一跳请求之前都校验目标 URL，绝不连接到未授权主机。
    """
    cur = url
    seen = set()
    kwargs["allow_redirects"] = False
    for hop in range(max_redirects + 1):
        check_url(cur, allow_local=allow_local)
        if cur in seen:
            raise BlockedURL("检测到重定向循环")
        seen.add(cur)
        r = session.get(cur, **kwargs)
        if r.status_code not in _REDIRECT_CODES or not r.headers.get("Location"):
            return r
        if hop >= max_redirects:
            r.close()
            raise BlockedURL(f"重定向次数超过 {max_redirects} 次")
        nxt = urljoin(cur, r.headers["Location"])
        r.close()
        cur = nxt
    raise BlockedURL("重定向次数过多")
