---
name: job-screening
slug: job-screening
version: 1.3.4
displayName: "JobSniper"
description: "JobSniper (job-screening) — an AI skill for Chinese job platforms: search, screen, apply, track feedback in one flow. Experienced hires only; campus recruiting/internships not supported. Six capabilities: (1) multi-keyword search, verifying each post is still open and HR is active; (2) fine-grained screening matching resume to JD, strictly filtering hard requirements (city, salary, degree, industry); (3) a personal HTML application-tracking page with statuses and incremental updates; (4) feedback analysis to adjust targeting, resume, and application strategy; (5) three-week cooldown after rejection, similar roles not re-recommended; (6) a tailored greeting per role based on its JD, never one mass message. Platforms: BOSS Zhipin, Liepin, 51job, Zhaopin, Guopin, Lagou, Maimai. Trigger phrases: help me screen jobs and apply / screen jobs for me / find me a job / apply for jobs for me / 帮我筛岗投递. Use when the user mentions job hunting, submitting a resume, changing jobs, application feedback, Chinese keywords 找工作 / 投简历, or any platform above."
display_name: "投中啦"
display_name_en: "JobSniper"
description_zh: "投中啦（job-screening）· 理想工作「筛」出来——求职找工作筛岗投递工具，帮求职者搜岗、筛岗、投递、查反馈一站式完成。触发词：帮我筛岗投递"
description_en: "JobSniper (job-screening) — an AI skill for Chinese job platforms: search, screen, apply, track feedback in one flow. Experienced hires only; campus recruiting/internships not supported. Six capabilities: (1) multi-keyword search, verifying each post is still open and HR is active; (2) fine-grained screening matching resume to JD, strictly filtering hard requirements (city, salary, degree, industry); (3) a personal HTML application-tracking page with statuses and incremental updates; (4) feedback analysis to adjust targeting, resume, and application strategy; (5) three-week cooldown after rejection, similar roles not re-recommended; (6) a tailored greeting per role based on its JD, never one mass message. Platforms: BOSS Zhipin, Liepin, 51job, Zhaopin, Guopin, Lagou, Maimai. Trigger phrases: help me screen jobs and apply / screen jobs for me / find me a job / apply for jobs for me / 帮我筛岗投递. Use when the user mentions job hunting, submitting a resume, changing jobs, application feedback, Chinese keywords 找工作 / 投简历, or any platform above."
---

# JobSniper — Screen Jobs, Apply with Aim

> This skill operates on Chinese job platforms; instructions are in Chinese, trigger phrases: help me screen jobs and apply / 帮我筛岗投递

把筛岗变成标准流程，重复工作交给 AI Agent。

简历怎么投，人说了算；筛选耗时怎么办，AI Agent 来承办。

## 怎么用这个 Skill

这一个文件就是 Skill 本体，不用再复制全文。

- 分享：把这个文件的链接发给别人，就是在分享这个 Skill。
- 安装：把链接发给支持 Skill 的 AI Agent，跟它说「帮我安装这个 Skill：链接」，Agent 读到这个文件就能按里面的流程工作。
- 备选：对方用的 AI 不支持装 Skill 时，把全文复制粘贴给它，并连 `references/` 五个判据文件与 `references/tracking-template.html` 一并贴上；只贴 SKILL.md 时文中指向 references 的路径会落空，效果不完整。

装好之后，使用者只需要上传自己的简历，再确认目标岗位、城市、薪资下限、明确不要的方向和休假偏好，后面的筛选按下面的标准流程走。

## 运行交互

0. 本 skill 只做社招，不支持校招/实习：用户要校招/实习时明说只做社招、不拿社招流程套。社招直接收 intake：简历 + 目标岗位 / 城市 / 薪资下限 / 明确不要的方向（休假偏好可选，不填不限）。
1. 先确认简历和条件：目标岗位、城市、薪资下限、明确不要的方向、休假偏好都确认清楚，再开始。
2. 再打开浏览器：自动打开使用者自己的浏览器，Chrome、360 或默认浏览器都行，打开主流招聘平台的页面。
3. 登录由使用者自己操作：停在登录页面等使用者完成登录，不要替使用者登录，不要绕过登录和验证码。
4. 登录完成后再开始搜索和筛选，按下面的标准流程走。
5. 如果浏览器打不开，就停下来，问使用者要用哪个浏览器打开，确认后再继续。
6. 不能操作浏览器的 Agent（豆包/扣子、文心、通义等对话型 Agent）：明说做不到自动搜岗投递，只做 JD 分析、筛岗判断与追踪页，不编造已搜已投。

## 示例条件（换成你自己的）

- 目标岗位：项目经理
- 城市：上海 / 苏州
- 薪资下限：20K
- 明确不要：（使用者自己填，没有就不填）
- 休假偏好：双休 / 单休（可选输入，不填不限）
- 必填输入：最新版简历（随这段话一起发你）
- 可选输入：目标岗位 / 城市 / 薪资下限 / 明确不要的方向 / 休假偏好（双休 / 单休）

## 第一步 · 解读简历

1. 目标岗位、城市、薪资和休假偏好（双休 / 单休）：先确认清楚；休假偏好不填不限，但清单里每个岗位都要标明休假制度。
2. 能力判断：简历里真正能做的事是什么，逐项落到证据上。
3. 经验、学历判断：经验有几年、做到什么程度，学历是什么。
4. 硬性标准判断：哪些条件是底线，后面筛岗只认这条线。这条线对照简历定，不套用别人的标准。
5. 排除项：明确不要的方向先定下来，命中直接排除。
6. 关键词按行业分配：不同行业用不同的搜索词组。

## 第二步 · 判真假：活跃度判断

只看最近 30 天的岗位（国聘等带报名截止的以截止日为准），不同平台显示的信息不一样，判定方法也不同。逐条判据见 `references/筛选判据.md`（判真假一节）；七平台各自怎么搜、怎么筛、怎么投、怎么查见 `references/平台规则.md`，执行哪个平台读哪一节，不一次全载。平台按人群选：综合社招跑猎聘/BOSS/51JOB/智联，央国企加国聘，互联网加拉勾，中高端/内推加脉脉；用户没要的方向不默认全跑，省 token。

## 第三步 · 硬门槛排除

学历、年限、职责定位过不了硬门槛的直接排除；写「优先」的只算短板。逐条判据见 `references/筛选判据.md`（硬门槛排除、筛选标准两节）。被拒冷却期和每天查反馈见 references/反馈基线.md。投递执行与七平台搜筛投查差异（猎聘/BOSS/51JOB/智联/国聘/拉勾/脉脉）见 references/平台规则.md 与 references/投递执行.md；投递反馈与策略分析见 references/反馈分析.md。

## 第四步 · 能力匹配

- 先按职责归一岗位名，再比能力：岗位名只是入口，按简历能力建同义词组、按组搜索；JD 至少命中该职能 3 个核心职责动作才算同一职能；跨平台按公司 + 职责相似度去重；主流平台先看职能字段再看标题。归一规则与已实测示例见 `references/筛选判据.md`（按职责归一岗位名一节）。
- 把 JD 的要求逐条拆开，对上简历里的证据。
- 写清匹配内容、短板和风险。

## 第五步 · 输出追踪页（清单就在页里，不另出表格）

- 只报通过的岗位，结论只用三种：可投递 / 观望 / 不要。
- 每条写清能力匹配、短板、风险，并标明休假制度：双休 / 单休 / 未注明，对照第一步确认的偏好。没通过的不要逐条拿来问使用者。
- 每条再加 1–2 句“企业真实方向”：依据公司招聘页在招的方向、近期新增岗位类型和公开业务动态，推断这家公司的业务重心。只写找到的依据；没有明确信号就写“暂无明确信号”，不编造。
- 方向信号只认同时满足两条的：招的岗超出公司已知主业；点名了具体产品、地点或牌照；三条以上同方向的新岗成批出现。常规招销售、招同类岗不算方向信号。
- 这一步只对通过硬门槛的岗做，每天就那么几条，不扩大筛查量；全量背调仍只在使用者标可投递后才做。

## 第六步 · 投递前核验

- 页面是否还开着、HR 是否还活跃，都确认了再进入投递。


## 第七步 · 追踪页与增量更新

- 用包内模板 `references/tracking-template.html` 生成可交互 HTML 追踪页：只改模板里一行 `JOBS` 数据（id=公司+岗位名，增量同 id 不重复加行），不重写页面。状态只用社招词：待投 / 已投 / 面试中 / 已拒 / 冷却中；存量状态不在词表内自动回落「待投」。状态存浏览器 localStorage、关掉重开还在，可导出/导入备份；单文件、无外部依赖、双击能打开，手机能看。
- 不能写文件的 Agent：输出填好数据的完整 HTML 代码块，告诉使用者存为 .html 双击打开；连代码块都受限时，降级为同字段 Markdown 表格，并明说状态需手动记，不得假装已生成追踪页。
- 每天只增量更新：新岗追加，已有岗只改状态和反馈，不重跑全量、不重复输出旧清单，省 token。
- 链接只给详情页直达，不给列表页链接；投递前逐条打开核实在招，失效岗直接剔除并标原因。

## 匹配分析格式（每岗三行）

- 命中：JD 要求与简历证据对上的项，逐条写。
- 缺口：没对上的项，标「优先」短板还是硬门槛。
- 硬伤：学历/年限/行业经验等过不了的，直接判不要，不进清单。
- 学历提示：JD 写统招/全日制而简历不符合的，标机筛风险，不默默投。

## 拓企（可选）

使用者给了目标企业名单（或要进的行业龙头/专精特新/国企央企方向）时，先列企业清单，再与在招岗位求交集，只报交集内的岗；没给名单不主动拓企，不扩大搜索量。

## 省 token 规则

- references 按需读：判真假/硬门槛才读筛选判据，选平台/投递才读平台规则与投递执行，查反馈才读反馈分析，不一次全载。
- 只报通过的岗，排除的不逐条展开；清单增量更新不重述。
- 同岗跨平台去重后再判，不重复分析。

## 首次使用

使用者只说「帮我筛岗投递」或英文触发词 help me screen jobs and apply / screen jobs for me / find me a job 时，按「运行交互」第 0 步收齐社招 intake；齐了再开浏览器，条件不齐不先搜。简历只在使用者自己的会话里用，不上传第三方网站。

## 不做什么

- 不编造岗位；没找到就写没找到，不凑数。
- 不碰验证码；不绕登录。
- 不替人做决定；投不投、投哪个，由使用者决定。
