# GitHub URL 类型与转换

## 下载 URL 类型

| 类型 | 模式 | 代理拼接 |
|---|---|---|
| Release 资产 | `https://github.com/{o}/{r}/releases/download/{tag}/{asset}` | `{proxy}/https://github.com/...` ✓ |
| 仓库归档 | `https://github.com/{o}/{r}/archive/refs/heads/{branch}.tar.gz` | ✓ |
| codeload | `https://codeload.github.com/{o}/{r}/tar.gz/refs/heads/{b}` | 多数代理不支持，先转成 github.com/archive 形式 |
| Raw 文件 | `https://raw.githubusercontent.com/{o}/{r}/{branch}/{path}` | ⚠ 实测多数 gh 代理对 raw 域名返回 403；raw 小文件直连通常可用 |
| clone | `https://github.com/{o}/{r}.git` | `{proxy}/https://github.com/{o}/{r}.git` ✓（子模块 URL 不会被改写） |

## 归档 URL 互转

```
https://github.com/{o}/{r}/archive/refs/heads/{b}.tar.gz
≡ https://codeload.github.com/{o}/{r}/tar.gz/refs/heads/{b}
tag 归档: .../archive/refs/tags/{tag}.tar.gz
```

## Release 查询

- API：`https://api.github.com/repos/{o}/{r}/releases/latest`（未认证 60 次/小时/IP，共享出口 IP 极易限流；设 `GITHUB_TOKEN` 提到 5000 次/小时）
- 无 API 兜底（脚本已封装）：
  1. `curl -s -o /dev/null -w '%{redirect_url}' https://github.com/{o}/{r}/releases/latest` → 302  Location 里的 `/releases/tag/{tag}` 即最新 tag
  2. `https://github.com/{o}/{r}/releases/expanded_assets/{tag}` → HTML 里含全部资产下载链接
- 注意：BtbN 等滚动发布仓库 `tag_name` 是字面量 `latest`，资产 URL 用 `releases/download/latest/{asset}`。

## 校验文件

- release 常见两种：整包 `checksums.sha256` / `SHASUMS256.txt`（多行），或每资产 `{asset}.sha256`（单行）
- 行格式兼容：`{hash}  {name}`、`{hash} *{name}`、单空格分隔
