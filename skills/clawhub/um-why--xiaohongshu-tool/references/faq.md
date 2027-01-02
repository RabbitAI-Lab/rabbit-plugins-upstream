# 常见问题与环境配置

> **何时读**：排障、配 TOKEN、查落盘路径或计费口径时再读。日常执行不必每次打开。逐步排查问答还可对照 [troubleshooting.md](troubleshooting.md)。

## 环境

- 发布前自检：`npm run check`。只想核对参数：`--dry-run`。版本：`--version`（纯文本）。装好后：`--doctor`（不建任务；stdout 仍是统一信封，详情在 `metadata.doctor`；通过不代表 TOKEN 有效或余额充足）。`--version` 和 `--doctor` 都要单独使用。样例信封：`examples/`。

- Node.js 16.14.0+，Windows / Linux / macOS；必需环境变量 `GUAIKEI_API_TOKEN`（16–256 位字母、数字、下划线或连字符）。
- Windows cmd：`set GUAIKEI_API_TOKEN=你的TOKEN`
- Windows PowerShell：`$env:GUAIKEI_API_TOKEN="你的TOKEN"`
- Linux/macOS：`export GUAIKEI_API_TOKEN=你的TOKEN`

## Windows 引号 / 拆参

Agent 在 Windows 上最常见的失败不是业务错，而是 **shell 把参数拆坏**，技能报 `INVALID_ARGS` / `INVALID_KEYWORD` / `INVALID_URL`。

**硬规则**

- **cmd.exe：只用双引号** `"` 包含空格、中文、URL 的参数；**不要用单引号** `'`（cmd 不把单引号当字符串定界符）。
- PowerShell：含空格/中文参数也优先双引号；勿照搬 bash 的 `'...'` 习惯去 cmd。
- **Windows / 弱模型优先 `--json-args`**：业务字段放进一个 JSON 对象；**不可**与传统 flag 混用。
- 关键词以 `-` 开头：写成 `--keyword=-露营`，或 JSON 里 `"keyword":"-露营"`。若用 `node scripts/xiaohongshu/search-cli.js -- -露营`，`--` 之后不能再跟 `--dry-run` / `--save` 等选项，须写成 `--dry-run -- -露营`。

**症状 → 处理**

| 症状 | 先做什么 |
| --- | --- |
| `INVALID_ARGS` / 参数解析错误，且命令里有空格中文或 URL | 整段改成双引号包参数后 **只重试一次**；仍失败 → `--json-args` |
| 关键词被拆成多段、或 URL 的 `?`/`&` 丢失 | 同上；或直接 `--json-args` |
| 混用了 bash 示例里的单引号 | 全部换成双引号，或改用 `--json-args` |

**可复制例（已 cd 到技能目录）**

```bat
REM cmd
node scripts\xiaohongshu\search-cli.js --keyword "露营装备" --type 2 --sort 2 --time 2 --limit 16
node scripts\xiaohongshu\detail-cli.js --url "https://www.xiaohongshu.com/explore/xxx?xsec_token=yyy"
```

```powershell
# PowerShell
node scripts/xiaohongshu/search-cli.js --keyword "露营装备" --type 2 --sort 2 --time 2 --limit 16
node scripts/xiaohongshu/detail-cli.js --url "https://www.xiaohongshu.com/explore/xxx?xsec_token=yyy"
```

**`--json-args`（与其它 flag 互斥）**

键名用 schema 字段名（`keyword` / `url` / `id` / `sort` / `limit` / `max_wait`…），不要写 `--keyword`。续查用 `{"id":"<uuid>"}`。dry-run 须写进 JSON：`"dry_run": true`。

```bat
REM cmd：外层双引号，JSON 内双引号写成 \"
node scripts\xiaohongshu\search-cli.js --json-args "{\"keyword\":\"露营装备\",\"sort\":2,\"limit\":16}"
```

```powershell
# PowerShell：外层单引号包整段 JSON（最稳）
node scripts/xiaohongshu/search-cli.js --json-args '{"keyword":"露营装备","sort":2,"limit":16}'
node scripts/xiaohongshu/detail-cli.js --json-args '{"url":"https://www.xiaohongshu.com/explore/xxx?xsec_token=yyy"}'
```

**绝对路径（推荐；未 cd / cwd 不是技能根时必用）**

`<SKILL_ROOT>` = 含本技能 `SKILL.md` 的那一层真实目录（以当前会话安装位置为准）。勿套用其它宿主的示例路径，勿用 frontmatter `name` 冒充目录名。

```bat
REM cmd
node "<SKILL_ROOT>\scripts\xiaohongshu\search-cli.js" --keyword "露营装备" --sort 2 --limit 16
```

```powershell
# PowerShell
node "<SKILL_ROOT>/scripts/xiaohongshu/search-cli.js" --keyword "露营装备" --sort 2 --limit 16
```

> 默认不落盘。需要留底时加 `--save`（或 `--save=true`）或设 `GUAIKEI_ENABLE_LOG=1`；`--save=false` / `0` 显式关闭 CLI 落盘（env 仍开时以 env 为准）；非法值报错。成功和空结果（`status=empty`）都会写入系统临时目录 `xiaohongshu-guaikei/logs/`（与 cwd 无关）。旧变量 `XHS_GUAIKEI_DISABLE_LOG` 已废弃。

## 合规

- 仅处理小红书公开数据；调用会把关键词/链接发送至第三方 API（ www.guaikei.com ）。
- 不上传本地文件、不登录、无写操作。数据仅限个人/团队内部分析。
- 开通与帮助：[小红书洞察与竞品分析助手官网](https://www.guaikei.com)

## FAQ

- **没结果**：`status=empty` 退出码 0，属正常。可建议放宽 `--type` / `--time` 或换词，经用户同意后再试。
- **结果太多**：控制 `--limit`；超过约 1000 条时先告知用户数据量。
- **调用失败**：先看退出码——3 = token；2 = 参数；1 = 关键词/链接/网络/套餐/服务端。完整码表见 [errors.md](errors.md)。
- **TIMEOUT / TASK_FAILED 续查**：stdout 信封 `request.id` 为任务 uuid。同一命令只传 `--id <uuid>`（可加 `--max-wait`），不要再带关键词或链接。续查返回的 `request` 只有 `command` 和 `id`。`--id` 与业务参数混用会 `INVALID_ARGS`。仍「获取失败」就稍后再用同一 `--id`，不要同参重新创建。
- **时间窗不是同一个数**：处理中开放窗随 limit 变，默认约 4 分钟；Create 去重约 20 分钟；无 id 的完成态取数约 60 分钟。**按 id 取数不走这 60 分钟窗**。CLI 单次默认最多等 120 秒，可用 `--max-wait` 在 10–900 秒间调整。首次创建任务的请求最多占 20 秒，所以设成 10–19 秒时，网络卡住仍可能耗到约 20 秒。
- **入门版包月**：不开通小红书，接口 405 → `AUTH_ERROR`。需专业版或按量，不要说成 TOKEN 坏了。
- **`Cannot find module`**：用上一节 `node "<SKILL_ROOT>/scripts/xiaohongshu/…"`；或先 `cd` 到 `<SKILL_ROOT>` 再用相对路径。
- **博主命令没有笔记**：不传 `--limit` 默认是 0，只有 `results.user`。要作品列表请显式 `--limit N`。
- **计费与单次上限**以官网为准。技能硬上限 10000 条/次（按量）；**包月**搜索/作品最多 16、评论最多 9（历史包月或可至 40/30/20），超限为 `PLAN_LIMIT`，不是网络故障。取数成功或 empty 时，信封顶层可能带 `cost`（花费**估算**：包月为 `1`，按次为条数×单价）；错误响应无此字段。
- **账号安全**：只读能力，不登录/不发布/不点赞/不评论，无封号风险。
- **落盘**：默认不写文件。`--save`（=`true`/`1`）或 `GUAIKEI_ENABLE_LOG=1` 时，成功和空结果（`status=empty`）写入系统临时目录 `xiaohongshu-guaikei/logs/当天日期/`（Windows 多为 `%TEMP%`）；`--save=false`/`0` 关闭 CLI 侧落盘。旧 `XHS_GUAIKEI_DISABLE_LOG` 已废弃。
- **国内要代理吗**：不用。

口语参数表：[options.md](options.md)。GitHub 默认展示见仓库根目录 [readme.md](../readme.md)。
