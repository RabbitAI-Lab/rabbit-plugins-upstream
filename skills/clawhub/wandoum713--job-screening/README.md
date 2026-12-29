# JobSniper

JobSniper (job-screening) — screen first, apply with aim. An AI skill for Chinese job platforms that searches, screens, applies, and tracks feedback all handled for you. For experienced hires only (social recruitment); campus recruiting and internships are not supported.

You can say: help me screen jobs and apply / screen jobs for me / find me a job / apply for jobs for me / 帮我筛岗投递 (Chinese keywords: 找工作 / 投简历)

> ⭐ If this saves you time, please star it — it helps more job seekers find this skill.

## What it is

An AI-agent skill that turns repetitive job screening into a standard, repeatable process. You upload your resume once, the agent checks job posts against your criteria — authenticity, hard requirements, capability match — and hands back one shortlist you can actually apply to. Every job on the list carries a single verdict: **Apply / Watch / Skip**.

## The problem it solves

Screening jobs by hand eats hours: hundreds of posts to read, many of them fake, zombie, or reserve listings that were never really hiring; many more that fail on degree, years of experience, level, or salary before you even get to the match. This skill encodes the whole workflow — what to check, in what order, what counts as a hard fail — so the agent does the repetitive checking and you only make the decisions.

## What I do for you

1. **Multi-keyword search** — search with multiple keyword sets, not one title; verify each post is still open and HR is active, and note where the company is heading, so dead listings never reach you.
2. **Line-by-line match** — match your resume capabilities to each JD line by line, strictly screening out roles with requirements you can't meet: city, salary, degree, industry.
3. **I apply for you** — for roles you mark Apply, I submit and write a greeting tailored to that JD; never one mass message.
4. **HTML tracking page** — a personal, interactive HTML page to mark application statuses, kept up to date as new roles arrive.
5. **Adjust from replies** — read application feedback to adjust your resume and next round of targeting.
6. **No repeat after rejection** — after a rejection, similar roles at that company are not re-recommended for three weeks.

## See it in action

Example run: **42 posts screened, 3 passed**.

**[👉 Live demo: 42 screened, 3 passed](https://wandoum713.github.io/job-screening-skill/)**

![Demo preview](./preview.png)

Example (nothing for you to fill in): Project Manager / Shanghai · Suzhou / expected salary 20K / directions you don't want: none needed / rest-day preference: two-day weekend or single rest day (optional).

## Install

```bash
npx skills add https://github.com/wandoum713/job-screening-skill
# or
npx skills add https://gitee.com/wandoum713/job-screening-skill
```

Or share the `SKILL.md` link with any AI assistant that supports skills and ask it to install it. If the agent does not support skill installation, paste the full text of `SKILL.md` into the chat together with the `references/` files — it works the same way.

## How to use

1. **Upload your latest resume** — this is all you need to give.
2. **Check what I read** — I pull target role, city, expected salary, directions you don't want, and rest-day preference from your resume and ask you to confirm. You don't need to work these out first.
3. **Say the you can say: help me screen jobs and apply / screen jobs for me / find me a job / apply for jobs for me / 帮我筛岗投递** — it opens your own browser, you log in yourself, and screening runs as below.

The skill never touches captchas and never bypasses login. It does not decide for you — whether to apply, and to which job, is always your call.

## How it screens

1. **Read the resume** — confirm targets, requirements you can't meet, and exclusions; keywords are assigned per industry.
2. **Verify authenticity** — only posts from the last 30 days (deadline-based posts such as Guopin announcements use their deadline). Judged by publish date plus HR activity, with platform-specific rules.
3. **Requirements you can't meet** — degree, years of specific-industry experience, and level. A stated "X years of [specific industry] experience" is a requirement you can't meet; "preferred" is a gap to flag, not a blocker.
4. **Match capabilities** — first match titles by duties: a title is only an entry point, so group synonyms by resume capability and count a hit as the same function only when its JD contains at least 3 of the function's core actions; then check each JD requirement line by line against resume evidence; matches, gaps, and risks written out.
5. **Output the tracking page** — only passing jobs, each with match / gaps / risks, rest-day pattern, and a 1–2 sentence note on the employer's **real business direction** (inferred from its hiring page, recent new roles, and public business updates; "no clear signal" when there is none — never fabricated). Verdicts only: Apply / Watch / Skip.
6. **Pre-apply check** — confirm the page is still live and HR is still active before applying.
7. **Keep the page up to date** — statuses live on the HTML tracking page (to apply / applied / interviewing / rejected / cooldown); new roles are appended, existing ones only change status.

Two standing rules: a company that rejects you puts its similar roles on a **3-week cooldown** (judged by JD similarity, not just company or title), and application feedback is checked **every day** on every platform — not only when there is a new message.

## Platforms

Built for the **Chinese job market** and Chinese-language JDs, across the main Chinese platforms — picked for your direction, not all run by default:

- **BOSS Zhipin** (BOSS直聘), **Liepin** (猎聘), **51job** (前程无忧), **Zhaopin** (智联招聘) — general experienced-hire platforms.
- **Guopin** (国聘) — state-owned-enterprise recruiting; announcement/deadline based, silence is not a rejection.
- **Lagou** (拉勾) — internet-industry vertical.
- **Maimai** (脉脉) — referral/network leads, not a standard application entry.

The screening rules in `SKILL.md` and `references/` are written in Chinese. The workflow logic transfers to other markets, but the platform-specific authenticity checks are China-specific.

## Boundaries — what it won't do

- **Campus recruiting and internships are not supported.** Experienced hires (social recruitment) only; we never stretch it to fit campus hiring.
- Fabricate job posts. If nothing is found, it says so — no padding.
- Touch captchas or bypass login. You always log in yourself, in your own browser.
- Decide for you. Apply or not, and to which job, is your decision.
- Pretend: an assistant that cannot operate a browser says so and only does JD analysis, screening judgment, and the tracking page — it never claims to have searched or applied.

## Changelog

- **v1.3.9** — Token-saving: references load on demand, only the chosen platform's section is read, README stays out of context, tool results keep conclusion lines only; description trimmed to 959 characters (under the 1,024 limit) with all six capabilities, platforms and triggers kept. Installed users: re-download or re-run install to update.
- **v1.3.9** — First reply is one line asking for the resume, then parse-and-confirm before searching; Nowcoder and company career-page (Beisen/Moka) rules added from live runs. Installed users: re-download or re-run install to update.
- **v1.3.4** — English edition: English display name (JobSniper), English description and README for international listings; the Chinese trigger phrase 帮我筛岗投递 and search keywords 找工作 / 投简历 are kept. Workflow rules in `SKILL.md` and `references/` unchanged from v1.3.3. Installed users: re-download or re-run install to update.
- **v1.3.3** — English name set to JobSniper (display_name_en); WorkBuddy display fields merged into the standard package. Content otherwise identical to v1.3.2.
- **v1.3.2** — Social-recruitment only: removed the campus/internship mode added in v1.3.0 (triage question, campus rules file, campus/intern tracking states and cohort check deleted); description triggers no longer name campus/internship terms.
- **v1.3.1** — Confusion fixes: the track-triage question is asked in exactly one place; tracking-page status dropdowns are filtered per row track; campus-only fields render only on campus rows; cohort eligibility is an executable graduation-window check.
- **v1.3.0** — Seven-platform rules: added Zhaopin, Guopin, Lagou and Maimai search/screen/apply/feedback differences. Campus/internship mode added in the same release (removed again in v1.3.2).
- **v1.2.6** — Description now ends with an explicit trigger sentence so marketplace search and installed agents match real user phrasing, not only the coined trigger phrase.
- **v1.2.5** — HTML tracking page ships as a bundled single-file template (`references/tracking-template.html`); agents only fill in one `JOBS` data line. Fallback paths for chat-only agents that cannot open a browser or write files.
- **v1.1.2** — Title normalization by duties: normalize by the JD's core duty actions before judging (a hit counts as the same function only with at least 3 core actions), deduplicate across platforms by company plus duty similarity.
- **v1.1.1** — Display name only. Content identical to v1.1.0.
- **v1.1.0** — Screening criteria split out of `SKILL.md` into `references/`; added `slug` / `version` / `displayName`; triggers written into the description; MIT license added.
- **v1.0.2** — Every passing job gets a 1–2 sentence "real business direction" note; "no clear signal" when there is none — never fabricated.
- **v1.0.1** — Earlier single-file version: the whole skill in one `SKILL.md`, no slug or version.

## Links

- GitHub: <https://github.com/wandoum713/job-screening-skill>
- Gitee: <https://gitee.com/wandoum713/job-screening-skill>
- SkillHub: <https://skillhub.cn/skills/indiv-wandoum713/job-screening>

MIT License, Copyright (c) 2026 wandoum713.
