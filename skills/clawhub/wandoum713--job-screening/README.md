# 投中啦skill·找工作投简历 一投即中

Touzhongla (job-screening) · Screen your way to the right job — a job-search tool that searches, screens, applies and tracks feedback in one flow. For job seekers, career switchers, new graduates, people in a career gap, or anyone watching for opportunities. Core capabilities: ① Multi-keyword job search: searches multiple platforms with multiple keywords, verifies each posting is still open and the recruiter is active (no dead postings); ② Precise screening: matches your abilities to the JD (no rigid filtering), strictly filters by city, salary, education, industry and other hard requirements; ③ Application feedback: generates a personal HTML job-tracking page where you can mark application status, updated incrementally; ④ Feedback analysis: analyzes application strategy from feedback, digs into target companies' stage goals, and adjusts resume updates and application approach; ⑤ Rejection cooldown: no repeat recommendations within three weeks after a rejection; ⑥ One greeting per job: a greeting tailored to each JD, never the same line blasted to everyone. Trigger: help me screen and apply for jobs

> ⭐ If this saves you time, please star it — it helps more job seekers find this skill.

## English

### What it is

An AI-agent skill that turns repetitive job screening into a standard, repeatable process. You upload your resume once, the agent checks job posts against your criteria — authenticity, hard requirements, capability match — and hands back one shortlist you can actually apply to. Every job on the list carries a single verdict: **Apply / Watch / Skip**.

### The problem it solves

Screening jobs by hand eats hours: hundreds of posts to read, many of them fake, zombie, or reserve listings that were never really hiring; many more that fail on degree, years of experience, level, or salary before you even get to the match. This skill encodes the whole workflow — what to check, in what order, what counts as a hard fail — so the agent does the repetitive checking and you only make the decisions.

### See it in action

Example run: **42 posts screened, 3 passed**.

**[👉 Live demo: 42 screened, 3 passed](https://wandoum713.github.io/job-screening-skill/)**

![Demo preview](./preview.png)

Example conditions: Project Manager / Shanghai · Suzhou / salary floor 20K / exclusions filled in by the user — leave blank if none / rest-day preference: two-day weekend or single rest day (optional).

### Install

```bash
npx skills add https://github.com/wandoum713/job-screening-skill
# or
npx skills add https://gitee.com/wandoum713/job-screening-skill
```

Or share the `SKILL.md` link with any AI agent that supports skills and ask it to install it. If the agent does not support skill installation, paste the full text of `SKILL.md` into the chat — it works the same way.

### How to use

Say "help me screen and apply for jobs" — the agent opens your own browser, you log in yourself, and the six steps below run in order.

1. **Search jobs** — upload your latest resume (the only required input) and confirm your targets: target role, city, salary floor, exclusions (fill in your own, or leave blank if none), and rest-day preference (two-day weekend / single rest day). Anything you skip is inferred from your resume first, then confirmed with you. The agent then searches multiple platforms with multiple keywords, verifying each posting is still open and the recruiter is active.
2. **Screen jobs** — match your abilities to each JD (no rigid filtering), strictly filter by city, salary, education, industry and other hard requirements, and hand back one shortlist. Verdicts only: Apply / Watch / Skip, each with match / gaps / risks and rest-day pattern.
3. **Application-feedback HTML tracking page** — a personal HTML job-tracking page where you can mark application status, updated incrementally as you apply and hear back.
4. **Feedback analysis** — analyze your application strategy from the feedback, dig into target companies' stage goals, and adjust resume updates and application approach. Feedback is checked every day on every platform — not only when there is a new message.
5. **Rejection cooldown** — after a rejection, similar roles are not recommended again for three weeks (judged by JD duty similarity, not just company or title).
6. **One greeting per job** — a greeting tailored to each JD, never the same line blasted to everyone.

The skill never touches captchas and never bypasses login. It does not decide for you — whether to apply, and to which job, is always your call.

### How it works — six steps

1. **Search jobs** — read the resume, confirm targets, hard requirements, and exclusions (fill in your own, or leave blank if none); keywords are assigned per industry, then multiple platforms are searched with multiple keywords, verifying each posting is still open and the recruiter is active.
2. **Screen jobs** — verify authenticity first (only posts from the last 30 days; judged by publish date plus HR activity, with platform-specific rules — HR inactive for 30+ days means a fake or zombie post, excluded), then the hard-requirement filter (degree, years of specific-industry experience, and level; a stated "X years of [specific industry] experience" is a hard gate, "preferred" is a gap to flag, not a blocker), then match capabilities: normalize titles by duties first (a hit counts as the same function only when its JD contains at least 3 of the function's core actions), check each JD requirement line by line against resume evidence, and output only passing jobs with match / gaps / risks, rest-day pattern, and a 1–2 sentence note on the employer's **real business direction** ("no clear signal" when there is none — never fabricated). Confirm the page is still live and HR is still active before applying.
3. **Application-feedback HTML tracking page** — generate a personal HTML page to mark application status, updated incrementally.
4. **Feedback analysis** — analyze application strategy from feedback, dig into target companies' stage goals, and adjust resume updates and application approach.
5. **Rejection cooldown** — no repeat recommendations of similar roles within three weeks after a rejection.
6. **One greeting per job** — tailor the greeting to each JD; never blast the same line to everyone.

### What it won't do

- Fabricate job posts. If nothing is found, it says so — no padding.
- Touch captchas or bypass login.
- Decide for you. Apply or not, and to which job, is your decision.

### Scope

Built for the **Chinese job market** — Liepin, BOSS Zhipin, and 51job — and Chinese-language JDs. The screening rules in `SKILL.md` are written in Chinese. The workflow logic transfers to other markets, but the platform-specific authenticity checks are China-specific.

### Version

- **v1.2.3** — Usage steps updated to the six-step flow: search jobs / screen jobs / application-feedback HTML tracking page / feedback analysis / rejection cooldown / one greeting per job. Example conditions no longer preset exclusions — exclusions are filled in by the user, or left blank if none.
- **v1.1.2** — Title normalization by duties: the same work can carry different titles across platforms, and the same title can mean different work at different companies — so the skill now normalizes by the JD's core duty actions before judging (a hit counts as the same function only when its JD contains at least 3 of the function's core actions), deduplicates across platforms by company plus duty similarity, and reads the platform function field before the title on 51job and Zhilian. Includes four verified example groups (data analysis, brand PR, content operations, government relations) to copy the pattern from and replace with your own.
- **v1.1.1** — Display name only. Content is identical to v1.1.0.
- **v1.1.0** — Screening criteria split out of `SKILL.md` into `references/` (change the criteria in one file); added `slug` / `version` / `displayName`; triggers written into the description; MIT license added. Criteria content unchanged from v1.0.2.
- **v1.0.2** — Every passing job gets a 1–2 sentence "real business direction" note, inferred from the hiring page, recent new roles, and public business updates; "no clear signal" when there is none — never fabricated.
- **v1.0.1** — Earlier single-file version: the whole skill in one `SKILL.md`, no slug or version.

### Links

- GitHub: <https://github.com/wandoum713/job-screening-skill>
- Gitee: <https://gitee.com/wandoum713/job-screening-skill>
- SkillHub: <https://skillhub.cn/skills/indiv-wandoum713/job-screening>

MIT License, Copyright (c) 2026 wandoum713.

---

## 中文

> ⭐ 如果它帮你省了时间，请点个 Star，让更多找工作的人找到它。

# 投中啦skill·找工作投简历 一投即中

把筛岗变成标准流程，重复工作交给 AI Agent。

## 👀 先看跑完的样子

**[👉 点开看展示页：初筛 42 个，通过 3 个](https://wandoum713.github.io/job-screening-skill/)**

![展示页预览](./preview.png)

示例条件：项目经理 / 上海 · 苏州 / 薪资下限 20K / 排除项使用者自己填，没有就不填 / 休假偏好 双休 / 单休（可选）

## 安装

```bash
npx skills add https://gitee.com/wandoum713/job-screening-skill
# 或
npx skills add https://github.com/wandoum713/job-screening-skill
```

## 使用步骤

1. **搜岗** — 复制或安装这份 Skill，上传最新版简历（唯一必填的输入），确认目标岗位、城市、薪资下限、排除项（使用者自己填，没有就不填）、休假偏好（双休 / 单休）；不填的先从简历反推，再逐项跟你确认。然后多关键词、多平台搜岗，逐条核实在招岗位与 HR 活跃度，杜绝失效岗。
2. **筛岗** — 按能力匹配 JD（不生硬过滤），城市、薪资、学历、行业等硬要求严格过滤；每次跑完交出的都是同一份筛选清单，每条标明休假制度（双休 / 单休 / 未注明），结论只有三种：可投递 / 观望 / 不要。
3. **投递反馈 HTML 追踪页** — 生成个人定制 HTML 岗位追踪页面，可标记投递状态、增量更新；投递反馈每天查一次，每个平台都要看，不只看新消息。
4. **反馈分析** — 根据反馈分析投递策略，挖掘目标企业阶段目标，更新简历及投递思路。
5. **拒岗冷却** — 被拒后三周内不重复推荐同类岗位（按岗位职责相似度判，不只看公司名或岗位名）。
6. **一岗一用** — 打招呼用语按每个 JD 定制，不群发同一句。

## 执行步骤：六步

搜岗、筛岗、投递、查反馈一站式，六步走完。

1. **搜岗** — 先解读简历，确认目标岗位、城市、薪资下限、排除项（使用者自己填，没有就不填）和休假偏好，判断能力、经验与硬性标准，关键词按行业分配；再多关键词、多平台搜岗，逐条核实在招岗位与 HR 活跃度。
2. **筛岗** — 先判真假：按照对应平台发布特点和 HR 活跃度判真假，失效岗排除；再过硬门槛：学历、年限、职责定位过不了的直接排除，写「优先」的只算短板；再按职责归一岗位名（JD 至少命中 3 个核心职责动作才算同一职能），把 JD 逐条对上简历证据，写清匹配、短板和风险；只报通过的岗位，结论只用可投递 / 观望 / 不要，每条标明休假制度：双休 / 单休 / 未注明；每条再加 1–2 句“企业真实方向”，依据招聘页方向、近期新岗类型和公开业务动态推断业务重心，无明确信号写“暂无明确信号”，不编造。投递前再确认页面还开着、HR 还活跃。
3. **投递反馈 HTML 追踪页** — 生成个人定制 HTML 岗位追踪页面，可标记投递状态、增量更新。
4. **反馈分析** — 根据反馈分析投递策略，挖掘目标企业阶段目标，更新简历及投递思路；投递反馈每天查一次，每个平台都要看。
5. **拒岗冷却** — 被一家公司拒了，同类岗位进 3 周冷却期，不重复推荐。
6. **一岗一用** — 打招呼用语按每个 JD 定制，一岗一用，不群发。

## 不做什么

- 不编造岗位。没找到就写没找到，不凑数。
- 不碰验证码。不绕登录。
- 不替人做决定。投不投、投哪个，由我决定。

## 怎么用

1. 复制 Skill，粘贴进任意 AI 对话框，并发送简历。
2. 确认目标岗位、城市、薪资下限、排除项（使用者自己填，没有就不填）和休假偏好（双休 / 单休）。
3. 即可开始：搜岗 → 筛岗 → 投递反馈 HTML 追踪页 → 反馈分析 → 拒岗冷却 → 一岗一用。

## 看效果

- [筛选效果展示](./展示页.html) — 按示例条件跑出来的一份清单长这样（初筛 42 个，通过 3 个）。
- [完整说明页（带样式）](./说明页.html)
- [SKILL.md 全文](./SKILL.md) — 复制后粘贴进任意 AI 对话框。

## 版本

- **1.2.3** — 使用步骤更新为六步：搜岗 / 筛岗 / 投递反馈 HTML 追踪页 / 反馈分析 / 拒岗冷却 / 一岗一用；示例条件不再预设排除项，改为排除项使用者自己填，没有就不填。
- **1.1.2** — 新增按职责归一岗位名：同一份工作在不同平台可能挂不同标题，同一个标题在不同公司也可能指不同工作；现在先按 JD 里的核心职责动作归一再判断，JD 至少命中 3 个核心动作才算同一职能，跨平台按公司 + 职责相似度去重，51JOB/智联先看职能字段再看标题。附四组已实测的归一示例（数据分析、品牌公关、内容运营、政府关系），照着样子换成自己的组就能用。
- **1.1.1** — 仅改显示名，内容与 1.1.0 一致。
- **1.1.0** — 判据从 `SKILL.md` 拆进 `references/`，补齐 `slug` / `version` / `displayName`，把触发词写进 `description`，加上 MIT 许可。判据内容跟 1.0.2 一字未改，只换了摆放方式。
- **1.0.2** — 每条通过的岗加 1–2 句“企业真实方向”，依据招聘页方向、近期新岗类型和公开业务动态推断业务重心；无明确信号写“暂无明确信号”，不编造。
- **1.0.1** — SkillHub 上的旧版，单文件 `SKILL.md` 全文塞在一个文件里，没有 slug 和 version。

## 仓库

- GitHub：<https://github.com/wandoum713/job-screening-skill>
- Gitee：<https://gitee.com/wandoum713/job-screening-skill>
- SkillHub：<https://skillhub.cn/skills/indiv-wandoum713/job-screening>

MIT License，Copyright (c) 2026 wandoum713。

---

本页示例统一使用：项目经理 / 上海·苏州 / 薪资下限 20K / 排除项使用者自己填，没有就不填。
