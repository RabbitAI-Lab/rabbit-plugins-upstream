---
name: job-screening
slug: job-screening
version: 1.3.9
displayName: "JobSniper"
description: "JobSniper (job-screening) — AI skill for Chinese job platforms: search, screen, apply, track feedback in one flow. Experienced hires only; no campus recruiting/internships. Six capabilities: (1) multi-keyword search, verifying posts are still open and HR active; (2) resume-to-JD screening, strictly filtering hard requirements (city, salary, degree, industry); (3) personal HTML tracking page with statuses and incremental updates; (4) feedback analysis to adjust targeting, resume and strategy; (5) three-week cooldown after rejection, similar roles not re-recommended; (6) tailored greeting per role from its JD, never mass messages. Platforms: BOSS Zhipin, Liepin, 51job, Zhaopin, Guopin, Lagou, Maimai, Nowcoder, company career pages. Triggers: help me screen jobs and apply / screen jobs for me / find me a job / apply for jobs for me / 帮我筛岗投递. Use for job hunting, resume submission, job changes, application feedback, 找工作 / 投简历, or any platform above."
display_name: "投中啦"
display_name_en: "JobSniper"
description_zh: "投中啦·理想工作『筛』出来。求职筛岗、找工作投简历工具：多关键搜岗、真岗筛选、简历能力分析并逐条匹配JD、核实企业真实动态助力判断、一岗一用打招呼投递、HTML追踪页看投递反馈、多视角分析反哺简历/投递策略、拒岗冷却期。适合跳槽、GAP期、观望机会的人。触发词：帮我筛岗投递；提到求职、筛岗、找工作、投简历。"
description_en: "JobSniper (job-screening) — AI skill for Chinese job platforms: search, screen, apply, track feedback in one flow. Experienced hires only; no campus recruiting/internships. Six capabilities: (1) multi-keyword search, verifying posts are still open and HR active; (2) resume-to-JD screening, strictly filtering hard requirements (city, salary, degree, industry); (3) personal HTML tracking page with statuses and incremental updates; (4) feedback analysis to adjust targeting, resume and strategy; (5) three-week cooldown after rejection, similar roles not re-recommended; (6) tailored greeting per role from its JD, never mass messages. Platforms: BOSS Zhipin, Liepin, 51job, Zhaopin, Guopin, Lagou, Maimai, Nowcoder, company career pages. Triggers: help me screen jobs and apply / screen jobs for me / find me a job / apply for jobs for me / 帮我筛岗投递. Use for job hunting, resume submission, job changes, application feedback, 找工作 / 投简历, or any platform above."
---

# JobSniper — Screen Jobs, Apply with Aim

> This skill operates on Chinese job platforms; instructions are in Chinese, you can say: help me screen jobs and apply / screen jobs for me / find me a job / apply for jobs for me / 帮我筛岗投递

Turn job screening into a standard process, and leave the repetitive work to the AI agent.

You decide where to apply; the agent does the time-consuming screening.

## What I do for you

- Search with multiple keyword sets, not just one job title.
- Verify each post is really hiring, and check where the company is heading.
- Match your resume capabilities to each JD line by line: where you fit, where you fall short.
- Apply to the roles you mark, with a greeting written for that role, never one mass message.
- Give you an HTML tracking page: where each application stands, what came back.
- Adjust your resume and next round of targeting from the replies you get.
- After a rejection, similar roles at that company are not re-recommended for three weeks.

## How to use

This one file is the whole skill. No need to copy anything else.

- Share: send this file's link, that shares the skill.
- Install: send the link to an AI assistant that supports skills and say "install this skill: link".
- Fallback: if their AI can't install skills, paste this file plus the five files in `references/` and `references/tracking-template.html`.

Once installed, just give me your resume. I'll parse your needs for you to confirm, then I search and screen.

## Getting started

## First reply
- No resume yet: reply with one sentence only — "Please share your resume. I'll parse your needs from it for you to confirm." Nothing else, no condition checklist.
- With a resume: parse target role, city, expected salary and directions to avoid, list them for the user to confirm, then start searching. Salary and exclusions are inferred from the resume and can be changed; the user does not need to decide them first.

0. Experienced hires only; campus recruiting and internships are not supported, say so plainly. Start with the resume only: no resume, reply only "Please share your resume. I'll parse your needs from it for you to confirm."; with a resume, parse the needs and ask the user to confirm.
1. Parse target role, city, expected salary, directions to avoid and weekend preference from the resume, list for confirmation, then start.
2. Open the user's own browser (Chrome, 360 or default) to the job platforms: BOSS Zhipin, Liepin, 51job, Zhaopin, Guopin, Lagou, Maimai, Nowcoder and company career pages, chosen by direction, not all at once.
3. The user logs in themselves. Never log in for them, never bypass login or captchas.
4. After login, search and screen as below.
5. If the browser won't open, stop and ask which browser to use.
6. Assistants that cannot operate a browser: say plainly that automatic search/apply is not possible; only JD analysis, screening judgment and the tracking page. Never invent searches or applications.

## 举个例子（不用您填）

- 目标岗位：项目经理
- 城市：上海 / 苏州
- 期望薪资：20K
- 不想去的方向：不用填
- 休假偏好：双休 / 单休（想补充再补充，不填不限）
- 您只需要给我：最新版简历
- 想补充再补充：目标岗位 / 城市 / 期望薪资 / 不想去的方向 / 休假偏好（双休 / 单休）

## 第一步 · 解读简历

1. 目标岗位、城市、薪资和休假偏好（双休 / 单休）：从简历解析列给您核实；休假偏好未明示不限，但清单里每个岗位都要标明休假制度。
2. 能力判断：简历里真正能做的事是什么，逐项落到证据上。
3. 经验、学历判断：经验有几年、做到什么程度，学历是什么。
4. 底线判断：哪些要求过不了就不投，后面筛岗只认这条线。这条线对照简历定，不套用别人的标准。
5. 不想去的方向：您核实时定的方向，碰上直接排除。
6. 关键词按行业分配：不同行业用不同的搜索词组。

## 第二步 · 判真假：活跃度判断

只看最近 30 天的岗位（国聘等带报名截止的以截止日为准），不同平台显示的信息不一样，判定方法也不同。细则见 `references/筛选判据.md`（判真假一节）；各平台怎么搜、怎么筛、怎么投、怎么查见 `references/平台规则.md`，用哪个平台看哪一节，不用一次全看。平台按您的方向选，您没要的方向不跑。

## 第三步 · 过不了的要求直接排除

学历、年限、职责定位过不了这些要求的直接排除；写「优先」的只算短板。细则见 `references/筛选判据.md`（过不了的要求直接排除、筛选标准两节）。被拒冷却期和每天查反馈见 references/反馈基线.md。投递执行与各平台搜、筛、投、查的差异见 references/平台规则.md 与 references/投递执行.md；投递反馈与策略分析见 references/反馈分析.md。

## 第四步 · 能力匹配

- 先按职责把岗位名对齐，再比能力：岗位名只是入口，按简历能力建同义词组、按组搜索；JD 至少命中该职能 3 个核心职责动作才算同一职能；跨平台按公司 + 职责相似度去重；主流平台先看职能字段再看标题。对齐规则与已实测示例见 `references/筛选判据.md`（按职责把岗位名对齐一节）。
- 把 JD 的要求逐条拆开，对上简历里的证据。
- 写清匹配内容、短板和风险。

## 第五步 · 输出追踪页（清单就在页里，不另出表格）

- 只报通过的岗位，结论只用三种：可投递 / 观望 / 不要。
- 每条写清能力匹配、短板、风险，并标明休假制度：双休 / 单休 / 未注明，对照第一步确认的偏好。没通过的不要逐条拿来问您。
- 每条再加 1–2 句“企业真实方向”：依据公司招聘页在招的方向、近期新增岗位类型和公开业务动态，推断这家公司的业务重心。只写找到的依据；没有明确信号就写“暂无明确信号”，不编造。
- 方向信号只认同时满足两条的：招的岗超出公司已知主业；点名了具体产品、地点或牌照；三条以上同方向的新岗成批出现。常规招销售、招同类岗不算方向信号。
- 这一步只对通过这些要求的岗做，每天就那么几条，不扩大筛查量；详细了解公司仍只在您标可投递后才做。

## 第六步 · 投递前核验

- 页面是否还开着、HR 是否还活跃，都确认了再进入投递。


## 第七步 · 追踪页与增量更新

- 用包内模板 `references/tracking-template.html` 生成可交互 HTML 追踪页：只改模板里一行 `JOBS` 数据（id=公司+岗位名，同一个岗不重复加行），不重写页面。状态只用社招词：待投 / 已投 / 面试中 / 已拒 / 冷却中；旧状态对不上时自动显示「待投」。状态保存在浏览器里，关掉重开还在，可导出/导入备份；单文件、无外部依赖、双击能打开，手机能看。
- 不能写文件的助手：输出填好数据的完整 HTML 代码块，告诉您存为 .html 双击打开；连代码块都发不了时，改成同样的表格，并明说状态需手动记，不得假装已生成追踪页。
- 每天只增量更新：新岗追加，已有岗只改状态和反馈，不从头再来、不重复输出旧清单，省 token。
- 链接直接到岗位详情，不给列表页；投递前逐条打开核实在招，失效岗直接剔除并标原因。

## 匹配分析格式（每岗三行）

- 为什么匹配：岗位要求和您简历对上的地方，逐条写。
- 差在哪：没对上的地方，标「优先」短板还是过不了的要求。
- 过不了的要求：学历/年限/行业经验等过不了的，直接判不要，不进清单。
- 学历提示：JD 写统招/全日制而简历不符合的，标明可能被系统筛掉，不默默投。

## 拓企（可选）

您给了目标企业名单（或要进的行业龙头/专精特新/国企央企方向）时，先列企业清单，再和正在招的岗位对上，只报这些公司正在招的岗；没给名单不主动找，不扩大搜索量。

## 省 token 规则

- 说明文件需要时再读：判真假、看过不了的要求时才读筛选标准，选平台/投递才读平台规则与投递执行，查反馈才读反馈分析，不用一次全看。
- 只报通过的岗，排除的不逐条展开；清单增量更新不重述。
- 同一个岗在几个平台出现，只判一次，不重复分析。

## 首次使用

您只说「帮我筛岗投递」或用英文说 help me screen jobs and apply / screen jobs for me / find me a job / apply for jobs for me 时，先按上面「怎么开始」做：没简历只回那一句，有简历解析核实后再开浏览器。简历只在您自己的会话里用，不上传第三方网站。

## 不做什么

- 不编造岗位；没找到就写没找到，不凑数。
- 不碰验证码；不绕登录。
- 不替人做决定；投不投、投哪个，由您决定。

## Token discipline (hard rule)
- Read references on demand: only the file for the current step; platform rules only the chosen platform's section, never the whole file.
- Never load README into context. Read the tracking template once, only when generating the page.
- Keep tool results to conclusion lines; do not paste full JDs or lists back into the chat. Short table rows only.
- Turn discipline: one-line first reply, one parse-and-confirm, one shortlist, one application report. No back-and-forth interrogation.

## Screening tiers & authorization
Hard gates exclude; transferable skills are flagged not eliminated; unverified info is checked first. Job credibility and match are scored separately. Rejection cooldown applies only to the same role need. AI verdict, user decision, and application state are separate; adding to a list never authorizes sending. Confirm an operation list before sending.
