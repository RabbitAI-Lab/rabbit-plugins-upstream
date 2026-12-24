# 站点与运行环境

## 站点与网络选择

- 支持中文正式站 `https://www.icyagen.cn`（`--site cn`，默认）和英文正式站 `https://www.icyagen.com`（`--site en`）。新任务使用用户指定的站点；接续已有会话或计算时沿用原站点。
- 中文站出现 HTTP 468 时，可用公开只读请求检查英文站。如果用户已明确指定站点，先确认是否允许更换；改从英文站获取公开资料时使用新输出目录并注明来源。
- 选用 `--site en` 不影响回复和交付语言；向英文站 AI 提问同样可用中文。中英文站的数据、功能、登录状态和有效期可能不同，须保留实际域名、参数和获取时间。
- `store-search` 与 `store-product` 支持赛业中文智鼠商城 `https://www.cyagen.cn`（`--site cn`，默认）和海外 MouseAtlas 英文站 `https://www.cyagen.com`（`--site en`）、日文站 `https://www.cyagen.jp`（`--site jp`）、韩文站 `https://www.cyagen.kr`（`--site kr`）。用户未指定商城站点时，按用户的语言选用对应站点以返回对应语言的产品链接（中→`cn`、英及其他→`en`、日→`jp`、韩→`kr`）。可按需与两个 iCyagen 站点的结果一起使用，分别标明来源。
- 新开英文站 AI 会话可运行 `node scripts/ai-session.mjs serve --site en --out ai-en`。一个服务进程固定一个站点，不能把 `.cn` 的匿名身份、thread 或 reply 转到 `.com` 接续。
- 已提交计算、已有 AI 会话或 `submission_unknown` 均保持原站点，先核对原请求，不能以切站为由重复提交。变异解析（`resolve`）和计算提交（`tools`）必须使用同一站点，`--resume` 不跨站复用。

## 运行环境

- 需要 Node.js 22+、终端、本地文件读写权限及到目标站点的 HTTPS 网络。脚本仅使用 Node.js 内建模块，无需安装依赖。可用 `node --version` 和 `node scripts/icyagen.mjs --version` 确认环境就绪。
- AI 多轮对话还要求宿主支持让一个进程在后台持续运行（后台任务、`nohup … &` 或持续终端）；Windows 使用本机命名管道，macOS/Linux 使用临时目录中的本机 Unix socket。
- 宿主缺少 Node.js 22+ 时，可用现有 HTTP 能力执行[公开只读查询](database.md#不使用-node-时的-http-格式)。计算提交与 AI 对话仍需要 Node.js；无法运行脚本或站点拒绝访问时，保留实际错误并说明受影响范围。
