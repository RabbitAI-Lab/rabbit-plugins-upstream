# Phase 1 状态与部署清单

老板已拍板（2027-01-01）：品牌 EduSpark；多镜像静态优先 + PWA 离线
演示（先 GitHub Pages）；Phase 1 免登录；作业原图识完即删；开源核心
永久免费、增值服务变现。

## 已落地（里程碑 1：第一条竖线）

- [x] 底座推送 `ruslaimob/edu-spark-skill` main（16 文件，含旗舰方案）
- [x] Lesson DSL（`lesson_dsl.py`）：8 模板白名单、参数范围校验、
      求解器复算答案、错误答案拒绝、举一反三变式生成、低置信度标记
- [x] 8 大互动模板：鸡兔同笼 / 行程相遇 / 分数加减 / 按比例分配 /
      长方形面积 / 方程天平 / 古诗剧场 / 口算英语 PK
- [x] 拍照识题流水线（`pipeline.py` + `worker/`）：客户端压缩去 EXIF
      → Worker 网关限流 → Gemini 视觉识题 → DSL 校验 → 渲染；
      原图不落盘、识完即删；无 Key 时诚实降级文字输入
- [x] 离线中文文字解析（浏览器 `lab.html` + Python 同规则）：
      输入题目即生成实验室，无网络也能演示
- [x] `lab.html` 互动渲染页：滑块实时变化、分步拆解、语音讲解、
      揭晓答案、举一反三闯关；首页已链入
- [x] 单元测试覆盖求解器/校验/解析/拍照降级（见 tests/）

## 待老板/部署侧配合（不阻塞本地开发）

- [ ] 静态演示托管：由仓库所有者本人在 GitHub 网页后台的 Pages 设置里
      选择从 `main` 分支根目录发布（人工操作，Skill 不执行）。
      演示地址：https://ruslaimob.github.io/edu-spark-skill/ （lab.html 为拍照页）
- [ ] 可选识别服务：由仓库所有者本人在自己的 Cloudflare 账号里发布
      `worker/`，并在服务端密钥管理中配置 GEMINI_API_KEY（Key 只进服务端，
      不进聊天/仓库）。Skill 本身不会发布、修改或配置任何线上服务。
      前端用 `lab.html?api=https://<worker域名>` 打开
- [ ] 30 道脱敏真实作业题样本（数/语/英各 10）做识题验收基准
- [ ] Topics / v0.1.0 Release（GitHub 后台或后续浏览器路线）

## Phase 1 剩余里程碑

- [ ] 真机验收：国内多地扫码首屏、拍照到实验室 P95、390px 排版
- [ ] 多镜像（Netlify）+ PWA 离线缓存 + 二维码短链
- [ ] 家长诊断卡与分享海报并入 lab 流程
- [ ] AI 路由多家互备（GLM/NIM/OpenRouter）接入 Worker
