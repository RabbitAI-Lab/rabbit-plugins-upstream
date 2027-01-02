# 输出契约

> **何时读**：需要核对信封字段、`results` 形态，或写后处理脚本时再读。日常执行只需记住：stdout 是统一信封；向用户只摘关键字段；`empty` 不是失败。

## 统一信封

stdout 只有一份统一信封（成功 / 空结果 / 错误结构相同）：

```json
{
  "status": "success | empty | error | dry_run",
  "error_code": "OK | NO_MATCH | DRY_RUN_OK | DOCTOR_FAIL | INVALID_KEYWORD | INVALID_URL | INVALID_ARGS | AUTH_REQUIRED | AUTH_ERROR | PLAN_LIMIT | INSUFFICIENT_BALANCE | RATE_LIMITED | DAILY_LIMIT | TASK_FAILED | TIMEOUT | NETWORK_ERROR | API_ERROR | HTTP_404 | HTTP_410 | HTTP_5xx | HTTP_* | UNKNOWN",
  "message": "给人读的说明",
  "timestamp": "2026/10/22 15:16:11",
  "request": {
    "command": "search",
    "keyword": "露营装备",
    "limit": 16,
    "id": "123e4567-e89b-42d3-a456-426614174000"
  },
  "metadata": {
    "skill_version": "2.0.0",
    "runtime_version": "22.x",
    "execution_time": 34210
  },
  "results": [],
  "cost": 0.08
}
```

- 日志只写 stderr。解析结果时只取 stdout，不要用 `2>&1` 合并；stderr 不是交互终端时不输出横幅和颜色码。
- `error_code` 是上列稳定码，或 `HTTP_<三位状态码>`（如 `HTTP_404`）。`HTTP_*` 表示这一类动态码。未登记的内部错误码归为 `UNKNOWN`。
- `status=error` 或 `empty` 时 `results` 为 `null`。
- `status=dry_run` + `error_code=DRY_RUN_OK`：`--dry-run` 只校验格式，未创建任务、未耗额度；`results` 为 `null`。业务调用时 `request` 为将发送的业务参数；`--id` 续查时 `request` 为 `{ command, id }`。
- `--doctor` 使用同一信封：通过为 `status=success` + `OK`，未通过为 `status=error` + `DOCTOR_FAIL`；`results` 为 `null`；检查详情在 `metadata.doctor`（`ok` 与 `checks`）。`checks.token.verified` 固定为 `false`，表示只校验了 TOKEN 格式，未验证有效性、余额或接口权限。HTTPS 探测对应命令的查询接口路径，HTTP 2xx/3xx 才算通过。`request.mode` 为 `doctor`。`--version` 打印纯文本版本，`--help` 打印帮助，二者不是本信封。
- Create 成功后，后续成功 / empty / 错误 / TIMEOUT 信封的 `request.id` 为任务 uuid。
- `--id` 续查时，无论成功、empty 还是错误，`request` 都只有 `{ command, id }`。CLI 不保存原业务参数，需要回溯时以首次调用的信封为准。
- 可选顶层 `cost`（number）：取数成功 / empty 时可能出现，为**花费估算**（包月固定 `1`，按次按条数×单价）；错误、上游未返回时省略。
- 信封字段见 `assets/output_envelope.schema.json`。
- 条目字段见 `assets/*_cli_resp.schema.json`。
- 脱敏样例（非实时）见 [../examples/](../examples/)。

## `results` 形态（勿假设永远是数组）

| 命令 | 成功时 `results` |
| --- | --- |
| 搜索 / 评论 | **数组** |
| 详情 | **一条笔记对象**（不是数组，不含评论） |
| 作品 | **对象**：`{ note: 笔记数组, user: 博主信息 }`；`user.ipLocation` 为驼峰 |

## 上游异步任务（Create → `/info`）

异步命令对 guaikei REST：

| 步骤 | 约定 |
| --- | --- |
| Create 成功出参 | 顶层 `id`：标准 36 字符 uuid。缺失或形态不符 → 立即失败，**不查询** |
| 查询 `/info` | **只传** `id`（请求层仍可附加 `_` / `skill_name`），**不带** keyword/url 等业务字段 |
| CLI `--id` | 跳过 Create，直接按 id 查询。可单独出现；与业务参数混用 → `INVALID_ARGS` |
| CLI `--max-wait` | 本次命令等待上限，10–900 秒，默认 120。从命令开始计时；轮询到点中止并返回 `TIMEOUT` 与 `request.id`。Create 请求不按该上限截断，以免丢失任务 id，单次最长 20 秒；剩余预算不足一次完整请求时不再重试 Create。因此 `--max-wait` 小于 20 时，总耗时最多约 20 秒 |
| `--dry-run --id` | 只校验 uuid 格式，不访问计费接口 |

按 id 取数不使用无 id 查询的 60 分钟完成态窗口。处理中开放窗到期后 `/info` 回 errcode 12「获取失败」，Skill 映射为 `TASK_FAILED`。同一数字若文案为「任务id错误」或「请提供…」，映射为 `INVALID_ARGS`。`TIMEOUT` 或 `TASK_FAILED` 后可用同一 `--id` 再查；若仍为获取失败，稍后再用同一 id，不要同参重新创建。成功结果约保留 24 小时，失败或处理中约 72 小时，过期后须重新创建。

## 向用户汇报

- **只摘关键字段**（标题、作者、互动数、时间、如何打开），不要把整份 JSON 贴回对话——图片/视频地址很多，会撑爆上下文。
- 互动数（点赞、收藏、评论、分享、粉丝等）是**字符串**。比较、排序、算比值前先转成数字。空字符串和数字 0 可能不出现。
- 搜索字段常用 `desc`；详情常用 `content`——不要假设跨命令字段名相同。
- 打开笔记：`https://www.xiaohongshu.com/explore/{id}`，有 `xsec_token` 再接 query。博主主页优先 `user.share_link`。

错误应对全表见 [errors.md](errors.md)。
