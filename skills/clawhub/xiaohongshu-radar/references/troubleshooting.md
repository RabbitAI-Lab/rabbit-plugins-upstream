# 常见问题排查

> **何时读**：逐步排障问答。Agent 日常错误应对优先看 `SKILL.md` §7 或 [errors.md](errors.md)；环境/落盘见 [faq.md](faq.md)。

本文件补充常见现象说明。失败时读 stdout 里那一份 JSON 的 `error_code` 和 `message`。stderr 只有运行日志。

默认不落盘。需要留底时加 `--save` 或设 `GUAIKEI_ENABLE_LOG=1`，成功和空结果（`status=empty`）都会写入系统临时目录 `xiaohongshu-guaikei/logs/当天日期/`（Windows 多为 `%TEMP%`）。旧 `XHS_GUAIKEI_DISABLE_LOG` 已废弃。

**Q1. `error_code` 为 `AUTH_REQUIRED` 或 `AUTH_ERROR`，退出码 3？**

TOKEN 未配置、格式不对，或接口拒绝。确认为 16–256 位字母、数字、下划线或连字符，没有多余空格或换行。过期后到[小红书数据 TOKEN 开通页](https://www.guaikei.com)重新开通。不要重试。

**Q2. `error_code` 为 `HTTP_429`？**

触发频率限制。降低调用频率、减小 `--limit`，稍后再试。不要立刻连打。

**Q3. `error_code` 为 `HTTP_5xx`？**

服务端临时故障。等 1–2 分钟再试一次。持续失败时带上 `metadata.execution_time` 和 `request` 联系支持。

**Q4. `error_code` 是 `PLAN_LIMIT`？**

包月等套餐单次条数超限（后端搜索/作品多为 `14`，评论多为 `16`，Skill 已映射为 `PLAN_LIMIT`）。搜索/作品≤16、评论≤9（历史或可至 40/30/20）。转述 `message`，建议降 `--limit` 或升级按量；**禁止同参重试**。

**Q4b. `error_code` 是 `TASK_FAILED`，或以前会看到的数字业务码？**

`TASK_FAILED` 表示任务失败或处理中开放窗已过。用信封 `request.id` 执行同一命令 `--id` 续查；仍失败则稍后再用同一 id。不要同参重新创建。其它未映射业务码为 `API_ERROR`，含义看 `message`。不要把所有这类错误都当成「笔记已删除」，也不要把裸 14/16 说成套餐超限。

**Q5. `error_code` 为 `TIMEOUT` 或 `NETWORK_ERROR`？**

`TIMEOUT` 表示轮询结束时任务仍在处理，或单次请求超时。`NETWORK_ERROR` 表示网络失败。确认能访问[小红书数据接口官网](https://www.guaikei.com)。用信封 `request.id` 执行同一命令 `--id` 续查，不要同参重新创建。stderr 里的「处理中」不是失败，等进程自己退出。任务一直处于处理中时，单次命令默认最多等 120 秒，可用 `--max-wait` 在 10–900 秒间调整；首次创建任务的请求最多会占用 20 秒，`--max-wait` 小于 20 且网络卡住时，总耗时可能到约 20 秒。宿主命令超时更短时，把 `--max-wait` 设得比它至少小 10 秒，并保证宿主超时不少于 30 秒。默认条数任务的后端开放窗约 4 分钟，过窗后 `/info` 可能回 `TASK_FAILED`；仍可用同一 `--id` 再查，若仍失败则稍后再试。宿主工具如果更早结束进程，不要立刻用同一组参数连打。

**Q6. `error_code` 为 `INVALID_URL`？**

链接和命令对不上，或格式不支持。

- 详情、评论：`explore/{id}`、`discovery/item/{id}`、`xhslink.com` 与 `xhslink.cn` 的 `/m/*` 和 `/o/*`、24 位笔记 id
- 作品：`user/profile/{user_id}`、同样的四类短链、24 或 29 位 `user_id`

主页不要传给详情或评论。笔记链接不要传给作品。29 位 id 只属于博主。24 位 id 两边都可能是，先确认是笔记还是博主。短链同样先确认。

**Q7. 一启动就退出，退出码 3？**

`GUAIKEI_API_TOKEN` 没进当前进程，或格式无效。PowerShell 用 `$env:GUAIKEI_API_TOKEN`，cmd 用 `set`，macOS / Linux 用 `export`。看 stdout 的 `message`，不要只看 stderr。

**Q8. `status` 为 `empty`，退出码 0？**

没有匹配内容，这是正常结果。四个命令都这样。搜索可以放宽 `--type`、`--time` 或换关键词。纯 emoji、纯符号会被洗成空关键词，那是 `INVALID_KEYWORD`，退出码 1，不是空结果。

**Q9. `--limit` 很大，却失败了？**

超出技能硬范围会直接失败，退出码 2，`INVALID_ARGS`。搜索和评论是 1–10000，作品是 0–10000。不会再退回 10 条或 20 条。若在硬范围内但仍失败且 `error_code` 为 `PLAN_LIMIT`，是包月套餐上限（搜索/作品 16 / 评论 9（历史或可至 40/30/20）），见 Q4。

**Q10. 下游解析 stdout 失败？**

stdout 只有最后这一份信封，用 `status` 区分成功、空结果和错误。stderr 的彩色日志不是 JSON。等进程退出后再读完整 stdout。

**Q11. 博主命令没有返回笔记？**

不传 `--limit` 时默认是 0，只返回 `results.user`。要笔记列表请显式传入大于 0 的 `--limit`。

**Q12. 评论时间过滤和预期不一致？**

参数名是 `--expired_at`（`--expire` 相同）。`1-2190` 表示近 N 天（约 6 年），`YYYY-MM-DD HH:mm:ss` 表示该时间之后（不早于 2000-01-01、不能未来）。勿传 Unix 时间戳。不传时命令按北京时间近 6 年换算成一个时间点，并写进 `request.expired_at`。它不是分页。

## 支持信息

- [小红书洞察与竞品分析助手官网](https://www.guaikei.com)
- 问题反馈：[GitHub Issues](https://github.com/um-why/xiaohongshu-openclaw-skill/issues)
