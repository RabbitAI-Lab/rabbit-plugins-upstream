---
name: sofagent-seal
slug: sofagent-seal
version: 1.0.0
displayName: seal 签章审计
description: 要在提交或合并前拦一次 diff（含密钥泄漏检查），验一条哈希链账本是否被改，或排查 seal 体检告警时使用。
summary: 围绕 git diff 的机械审计引擎：拦得住、记得住、改不了。
tags:
  - audit
  - git-diff
  - hash-chain
  - secret-scan
license: LicenseRef-MITNC-1.1
homepage: https://github.com/KongFangXun/sofagent-seal
---

# sofagent-seal · 提交前拦截与可验链

seal 对 diff 跑 16 个面的规则（标签 17 条、面 16 个，一面可挂多标签），任一 fail 即拦；非 pass 判定可显式落链，事后可验。
本件随本仓版本（1.0.0）；Node ≥ 24，零运行时依赖；需先 `npm run build` 产出 `dist/`。

## 1. 何时用

- 要在一次提交 / 合并前跑 `check`，看有没有密钥泄漏或规则命中。
- 要用 `trail --verify` 验账本：`ok` 才算验过，其余一律不算通过。
- 要用 `doctor` 体检环境与规则装载。
- 不触发：要写一条签名留痕（走 `record --event <json>` 显式落链，本件不展开）；要出 approval。

## 2. 步骤

1. 体检：`node dist/cli.js doctor` 恒出七项（见 §3），标 ✔/!/✖；critical 失败打 ✖ 且 rc=2，非 critical 告警打 ! 不拦截。
2. 拦 diff：`node dist/cli.js check`（默认取当前 diff；`--staged` 只看暂存区，`--diff <git ref>` 指定基线，ref 是 git 提交不是 diff 文件）。
3. 读汇总行：`拦截` 或 `未覆盖` 开头，后接 `文件 N · fail N · warn N · 覆盖 N/16`——覆盖分子是产出判定的面数，分母是跑过的面数。
4. 要留痕：加 `--record`，非 pass 判定才写账本；默认无状态。
5. 验链：`node dist/cli.js trail --verify`，只有 `验链：ok` 才算验过。

```sh
node dist/cli.js check
```

→ 有命中时出 `<文件>:<行>  <规则>  fail  <说明>` 与 `拦截 · 文件 N（+a/-r）· fail N · warn N · 覆盖 N/16`，rc=2。
无改动时出 `未覆盖 · 文件 0（+0/-0）· fail 0 · warn 0 · 覆盖 0/16`，**rc 仍为 2**——零覆盖不是通过。

## 3. 最小判据

- 退出码：`check` 任一 fail 或零覆盖 → 2；`trail --verify` 仅 `ok` → 0，`tampered` / `unverifiable` /
  `insufficient` → 2；用法错 → 1；`doctor` 有告警也 → 0（critical 失败则 → 2）。
- 真拦截样例：diff 含 OpenAI 风格密钥或 PEM 私钥头，出 `A2 不泄密钥` fail，rc=2。
- 无账本态 `trail --verify`：出 `验链：insufficient · 0 条` 与 `原因：no-records`，rc=2——账本被删不能洗绿。
- `doctor` 七项：node · git · rules-load · rules-selfcheck · policy · trail · workspace-scan（critical 打 ✖，rc=2）。

## 4. 反例

- 把 `insufficient` 当通过：空账本 / 不足 2 条是「没得验」，rc=2，不是 ok。
- 只看 `doctor` rc=0 就放心：它有告警也不拦，`!` 行要逐条读。
- 带 NUL 字节的文件（含 `logo.png` 等二进制）当文本审：一律按不可判拦，不记为已覆盖。

## 5. 下一步读哪里

`README.md §2 Quickstart`（Quickstart、退出码与读者路径）· `docs/three-phase.md`（未触及 ≠ 通过 · fail-closed 与只 record 两种立场）。
