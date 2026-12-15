# Release Notes — v1.1.1

## English

### v1.1.1 — Display name only

This release changes **only the display name**, from "求职筛岗 Skill" to "投中啦skill·找工作投简历 一投即中". The skill content is **identical to v1.1.0** — no screening rule, step, or criterion was changed. If you already have v1.1.0 installed, there is nothing new to learn; the new name is the only difference.

### What v1.1.0 added (carried over unchanged in v1.1.1)

- **Real business direction** — every job that passes the screening now gets a 1–2 sentence note on the employer's real business direction, inferred from its hiring page, the types of roles it recently posted, and public business updates. When there is no clear signal, the note says "no clear signal" — never fabricated. The note only appears on passing jobs; it does not expand the screening workload, and full background checks still happen only after you mark a job as apply-able.
- **Criteria split into `references/`** — the screening criteria moved out of `SKILL.md` into `references/筛选判据.md` (authenticity checks, hard-requirement filters, detailed standards) and `references/反馈基线.md` (rejection cooldown, daily feedback checks). To change a standard, edit one file. The criteria themselves are unchanged from v1.0.2 — only the layout moved.
- **Package metadata** — added `slug`, `version`, and `displayName`; triggers written into the description; MIT license included.

### Install

```bash
npx skills add https://github.com/wandoum713/job-screening-skill
# or
npx skills add https://gitee.com/wandoum713/job-screening-skill
```

Also on SkillHub: <https://skillhub.cn/skills/indiv-wandoum713/job-screening>

---

## 中文

### v1.1.1 — 仅改显示名

这一版只改了显示名，从“求职筛岗 Skill”改为“投中啦skill·找工作投简历 一投即中”。内容与 v1.1.0 **完全一致**，筛岗的步骤、判据、规则一个字没动。已经装了 1.1.0 的，不用重新学，名字变了而已。

### v1.1.0 的更新点（1.1.1 原样保留）

- **企业真实方向** — 每条通过的岗加 1–2 句“企业真实方向”，依据公司招聘页在招的方向、近期新增岗位类型和公开业务动态推断业务重心；无明确信号写“暂无明确信号”，不编造。只对通过硬门槛的岗做，不扩大筛查量；全量背调仍只在使用者标可投递后才做。
- **判据拆进 `references/`** — 筛选判据从 `SKILL.md` 拆进 `references/筛选判据.md`（判真假、硬门槛、逐条筛选标准）和 `references/反馈基线.md`（被拒冷却期、每天核对投递反馈）。要改标准，改一个文件就行。判据内容跟 1.0.2 一字未改，只换了摆放方式。
- **补齐包信息** — 补了 `slug` / `version` / `displayName`，把触发词写进 `description`，加上 MIT 许可。

### 安装

```bash
npx skills add https://github.com/wandoum713/job-screening-skill
# 或
npx skills add https://gitee.com/wandoum713/job-screening-skill
```

SkillHub：<https://skillhub.cn/skills/indiv-wandoum713/job-screening>

MIT License，Copyright (c) 2026 wandoum713。
