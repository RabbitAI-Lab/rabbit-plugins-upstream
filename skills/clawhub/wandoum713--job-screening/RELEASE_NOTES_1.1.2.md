# Release Notes — v1.1.2

## English

### v1.1.2 — Title normalization by duties

The same work can carry different titles across platforms, and the same title can mean different work at different companies. The skill now normalizes by the JD's core duty actions **before** judging a post:

- **Group synonyms by capability, search by group** — build one synonym group per function from the resume, then search by group instead of by a single title.
- **Count core actions, not title keywords** — define 4–6 core actions per function; a hit counts as the same function only when its JD contains at least 3 of them. Fewer than 3 is not the same function, even when the title matches.
- **Deduplicate across platforms by company plus duty similarity** — the same company posting the same duties under different titles on different platforms is one post; keep one copy, preferring the Liepin link. Duty similarity of 60%–80% or more counts as the same post.
- **Read the platform function field before the title** — on 51job read the function category first, on Zhilian the function tag first. When title and function field disagree, the function field plus the JD wins.
- **Four verified example groups** — data analysis, brand PR, content operations, and government relations, verified 2026-12-09 in a logged-in session across Liepin nationwide and 51job Shanghai. They are examples to copy the pattern from: replace them with groups built from your own resume.

Nothing else changed: the six steps, the hard-requirement filters, and the "real business direction" note are untouched. If you already have v1.1.1 installed, re-download or `git pull` to get this update — installed copies do not update themselves.

### What v1.1.1 changed (carried over unchanged in v1.1.2)

- **Display name only** — from "求职筛岗 Skill" to "投中啦skill·找工作投简历 一投即中". Content identical to v1.1.0.

### Install

```bash
npx skills add https://github.com/wandoum713/job-screening-skill
# or
npx skills add https://gitee.com/wandoum713/job-screening-skill
```

Also on SkillHub: <https://skillhub.cn/skills/indiv-wandoum713/job-screening>

---

## 中文

### v1.1.2 — 新增按职责归一岗位名

同一份工作在不同平台可能挂不同标题，同一个标题在不同公司也可能指不同工作。现在判断之前，先按 JD 里的核心职责动作归一：

- **按能力建同义词组、按组搜** — 每个职能按简历里的能力建一个同义词组，按组搜索，不只搜一个标题。
- **数核心动作，不看标题关键词** — 每个职能定 4–6 个核心动作，JD 里至少命中 3 个才算同一职能；少于 3 个即使标题一样也不算。
- **跨平台按公司 + 职责相似度去重** — 同一家公司在不同平台用不同标题挂着职责相同的岗，算一个岗，只留一份，优先留猎聘链接。职责相似度 60%–80% 及以上算同一岗。
- **先看平台职能字段，再看标题** — 51JOB 先看「职能类别」，智联先看职能标签；标题和职能字段不一致时，以职能字段 + JD 为准。
- **四组已实测示例** — 数据分析、品牌公关、内容运营、政府关系，2026-12-09 在已登录会话中于猎聘全国、51JOB 上海实测核验。只作建组示范，照着样子换成自己的组就能用。

其他什么都没动：六步流程、硬门槛、「企业真实方向」都原样保留。已经装了 1.1.1 的，重新下载或 `git pull` 才能拿到这一版，已安装的不会自己更新。

### v1.1.1 的更新点（1.1.2 原样保留）

- **仅改显示名** — 从“求职筛岗 Skill”改为“投中啦skill·找工作投简历 一投即中”。内容与 1.1.0 完全一致。

### 安装

```bash
npx skills add https://github.com/wandoum713/job-screening-skill
# 或
npx skills add https://gitee.com/wandoum713/job-screening-skill
```

SkillHub：<https://skillhub.cn/skills/indiv-wandoum713/job-screening>

MIT License，Copyright (c) 2026 wandoum713。
