---
name: video-download
description: "下载视频到本地：支持 YouTube、B站、X/Twitter 等站点，可指定画质、只提取音频、批量下载；下载后校验文件规格并回报路径与画质档位。用户给出视频链接说「下载这个/帮我下来/存到本地」，或要求换画质、只抽音频、批量下载时使用。"
allowed-tools: "Bash, Read, Write"
metadata:
  openclaw:
    requires:
      bins: ["yt-dlp", "ffmpeg"]
    install:
      - kind: brew
        formula: yt-dlp
        bins: ["yt-dlp"]
      - kind: brew
        formula: ffmpeg
        bins: ["ffmpeg"]
---

# 视频下载

目标：把用户给的视频链接变成一个**已校验的本地文件**，并把路径、规格、大小如实报回去。

环境前提：`yt-dlp` 与 `ffmpeg` 在 PATH 中可用。

权限与数据边界：本技能通过 shell（exec）调用 `yt-dlp` / `ffmpeg`；不主动读取浏览器凭据；按用户提供的链接访问对应站点与媒体 CDN；不写任何持久化配置。

## 一、使用场景

**该用**：

- 用户给出视频链接，要求「下载 / 帮我下来 / 存到本地」
- 指定画质档位（1080P60、最高码率、H.264 兼容性优先）
- 只要音频（mp3 / 提取音轨）
- 批量下载多条链接
- X/Twitter 推文里的视频

**交付物**：本地文件路径 + 规格（分辨率 / 编码 / 时长 / 大小）+ 校验结论 + 画质档位与直连 / 代理说明。

## 二、工作流程

按顺序执行，不跳步：

1. **判链接与可达性**——先排除网盘分享链接；再 `curl` 测域名，决定是否加代理
2. **下载**——按可达性结论执行 yt-dlp（直连或加代理）
3. **命名**——规整文件名，不加分辨率 / 编码 / 平台前缀
4. **校验**——`ffprobe`，不能只看 HTTP 200
5. **回报**——结论先行：路径 + 规格 + 画质档位

### 步骤 1：判定链接与站点可达性

- 链接是网盘分享（百度 / 腾讯 / 夸克等）→ 转对应网盘技能（如 `tencent-drive`），本技能不处理

其余链接按站点测可达性：

```bash
curl -s -o /dev/null -w "%{http_code}\n" --max-time 10 "https://<站点域名>/"
```

- 返回 `200` / `3xx` → yt-dlp 直连
- 返回 `000` 或 exit 28/35（超时 / TLS 失败）→ yt-dlp 加 `--proxy http://127.0.0.1:6152`

**完成判据**：明确记录站点可达性（直连 / 需代理），作为是否加代理的依据。

### 步骤 2：下载（yt-dlp）

按步骤 1 的结论执行，不要重复探测。

判定直连可达：

```bash
cd ~/Downloads && yt-dlp --no-playlist \
  -f "bv*+ba/b" --merge-output-format mp4 \
  -o "<标题>.%(ext)s" "<链接>"
```

判定需代理：

```bash
cd ~/Downloads && yt-dlp --proxy http://127.0.0.1:6152 --no-playlist \
  -f "bv*+ba/b" --merge-output-format mp4 \
  -o "<标题>.%(ext)s" "<链接>"
```

步骤 1 判定直连可达、但 yt-dlp 仍报网络类错误（超时 / TLS）时，再带 `--proxy` 重试一次。

要点：

- `-f "bv*+ba/b"` = 最佳视频轨 + 最佳音轨（高码率站点常是音视频分离的 DASH/HLS，靠 ffmpeg 合并）
- 要**H.264 兼容性优先**时改用 `-f "bv*[vcodec^=avc1]+ba[acodec^=mp4a]/b"`，否则默认可能拿到 AV1（`av01`），老播放器 / 剪辑软件不认
- 需要精确档位：`yt-dlp -F <链接>` 先列 itag，再用 `-f <itag>+<audio-itag>`
- B 站要高画质登录态时：**先向用户说明并取得明确同意**，再使用 `--cookies-from-browser safari`（或 `chrome`）——说明将读取哪个浏览器与账号会话；默认先匿名下载，不主动读 cookie；cookie 内容不得写入日志或文件名
- 只抽音频：`-x --audio-format mp3`
- X/Twitter：`x.com` 通常无法直连，按步骤 1 结论加代理；yt-dlp 内置 `twitter` 提取器（含 amplify / broadcast / card / spaces），纯文字推文会报 `No video could be found in this tweet`，据实回报即可

**完成判据**：输出目录出现合并后的成品文件，且 `ffprobe` 能读出正确分辨率与时长。

### 步骤 3：命名与清理

- 统一命名：`<完整标题关键信息>.<ext>`，**不写分辨率、编码、推文ID，也不加平台前缀**
  - 标题要保留能区分内容的要素：节目名、歌名、演奏者 / 作者；不要把原标题压成两三个词
  - 内容就是作者名时（如 X 单条视频无标题），直接用作者名：`<作者>.mp4`
  - 多段媒体：`<作者>_01.mp4` / `_02.mp4`
  - 同一作者多条视频再区分时，才追加日期（`YYYY-MM-DD`）；用户另有约定优先
  - 来源平台写在交付回报里，不写进文件名
- 文件名非法字符：`/` `:` `?` `*` `"` `<` `>` `|` 等替换为 `-`，去掉首尾空格；超 200 字符按词截断并保留扩展名（不要用 `--restrict-filenames`，它会把中文转成 ASCII）
- 同名冲突：先比对大小 / 时长是否同一视频——相同则跳过并直接回报；不同画质或不同内容不静默覆盖，先问用户替换还是加画质后缀保留
- 测试性、用户没要的中间产物一律删除；临时文件放 `/tmp/openclaw/<用途>-<时间戳>/`，任务结束前删掉
- 下载目录默认 `~/Downloads`，用户另有要求才换

**完成判据**：`ls` 确认最终文件存在且无遗留临时文件。

### 步骤 4：验证

交付前必须校验，不能只看 curl 的 200：

```bash
ffprobe -v error -select_streams v:0 \
  -show_entries stream=codec_name,width,height:format=duration \
  -of default=noprint_wrappers=1 "<文件>"
```

**完成判据**：读出的分辨率 / 编码 / 时长与站点标称一致，文件可正常打开。

### 步骤 5：回报

回报格式（结论先行）：

1. 文件路径 + 规格（分辨率 / 编码 / 时长 / 大小）+ 校验结论
2. 直连还是代理（例如「x.com 直连超时，走 Surge 代理下载」）
3. 若有多段媒体，用表格列出每条
4. 是否还有更高档位（X 常见封顶 720p，说明「该推最高档」而不是笼统说「高清」）

**完成判据**：用户拿到可用的本地文件路径，且知道画质档位与来源站点。

## 三、故障排查

下载无产物、文件 0 字节、403、画质异常等情况，按 [references/troubleshooting.md](references/troubleshooting.md) 的「现象 → 原因 → 处置」对照处理。
