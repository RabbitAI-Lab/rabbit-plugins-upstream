---
name: social-ad-word-check
display_name: 小红书公众号广告词自查发文前找绝对化用语
display_name_en: Social Media Advertising Wording Check
description: 发文前自查中文文案里的绝对化用语和夸张承诺，例如“国家级”“全网第一”“100%”“根治”，逐条给出位置、命中的词和更稳妥的替换建议。适合写小红书笔记、公众号推文、商品详情页、朋友圈带货文案时使用。结果仅供自查，不代表平台审核结论。
description_zh: 发文前自查中文文案里的绝对化用语和夸张承诺，例如“国家级”“全网第一”“100%”“根治”，逐条给出位置、命中的词和更稳妥的替换建议。适合写小红书笔记、公众号推文、商品详情页、朋友圈带货文案时使用。结果仅供自查，不代表平台审核结论。
description_en: Self-check Chinese social media and advertising copy for absolute claims and exaggerated promises such as "national-level", "No.1 online", "100%", "cure". Each hit is reported with line, column, the matched term and a safer wording suggestion. Results are for self-review only and are not a platform moderation verdict.
version: "1.0.0"
author: 乳来摸
examples_zh:
  - 帮我看看这篇小红书笔记有没有容易出问题的夸张用语
  - 公众号推文发出去之前，先自查一遍绝对化用语
  - 检查商品详情页文案，把“最便宜”“永久有效”这类词标出来
examples_en:
  - Check my Xiaohongshu draft for risky absolute claims before posting
  - Self-check this WeChat article for exaggerated wording like "No.1" or "100%"
  - Scan my product page copy and flag terms like "cheapest" or "lifetime valid"
---

# 小红书公众号广告词自查发文前找绝对化用语

## 什么时候用

- 写完小红书笔记、公众号推文、抖音口播稿，准备发布之前
- 写商品详情页、团购文案、朋友圈带货话术时
- 帮别人代写文案，交稿前想先过一遍
- 想统一检查一批历史文案里的夸张表述

## 怎么用

```bash
python3 scripts/social_ad_word_check.py sample.txt
```

加自定义词表（每行一个词，`#` 开头视为注释）：

```bash
python3 scripts/social_ad_word_check.py sample.txt --words my_terms.txt
```

输入是 UTF-8 文本文件（带 BOM 也可以）。程序只读输入文件，不会修改或覆盖它，也不会联网上传任何内容。

## 输出长什么样

```
广告词自查开始（sample.txt）
第1行 第3列 [全网第一] 建议改为“受到很多用户欢迎”
第2行 第1列 [100%] 建议改为“大多数情况下”
自查完成，共发现 2 处可能出问题的用语。
结果仅供自查，不代表平台审核结论，也不代表已了解全部平台规则。
```

每条结果包含：行号、列号（从 1 开始）、命中的词、更稳妥的替换建议。发现问题的退出码仍然是 0，只有文件不存在、是目录、或不是 UTF-8 文本时才报错退出（退出码 2）。

## 内置词

国家级、全网第一、最便宜、顶级、永久有效、根治、100%、绝对安全、无副作用、史上最低。

## 边界

- 结果仅供自查，不代表平台审核结论，也不代表已了解全部平台规则
- 不承诺“过了检查就一定能发布”，也不提供规避平台审核的方法
- 词表是人工整理的常见类型，不可能覆盖所有情况，重要文案请再人工复核
