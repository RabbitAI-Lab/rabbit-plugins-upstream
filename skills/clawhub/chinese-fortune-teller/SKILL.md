---
name: chinese-fortune-teller
license: MIT-0
metadata:
  openclaw:
    requires:
      bins: [python3]
description: Chinese fortune telling from ParallelU, using Qimen Dunjia (奇門遁甲) and BaZi - daily or two-hour outlook, lucky directions, a question about a decision, life chart (終身盤), relationship compatibility, ideal partner, love timing, dream interpretation. Use when the user asks for a fortune, horoscope-style or BaZi/Qimen reading, 運程, 运势, 算命, 奇門, 八字, 解夢, 占い, 四柱推命, 사주 or 운세, in any language. Can show the reading as a visual page or app with the nine-palace board, cards and tables.
---

# Chinese Fortune Teller

The script calculates the chart on this machine. You write the reading from it.

## 1. Get what you need

| Reading | Ask for | Chart time (`--at`) | Template in `references/` |
|---|---|---|---|
| Today / next two hours | nothing | omit (now) | `daily` |
| A question or decision | the question | omit (now) | `question`, then `deep-follow-up` if they want depth |
| Life chart | birth date, time, gender | birth | `life` |
| Ideal partner | birth date, time, gender | birth | `ideal-partner` |
| Love timing, year by year | birth date, time, gender | birth | `destiny-timing` |
| Compatibility | both people's birth date, time, gender | run once per person | `compatibility` |
| Dream | the dream, any sign noticed on waking | omit (now), or when they woke | `dream` |
| Short self-reflection quiz | ask them a few either/or questions | omit (now) | `quiz` |

Birth times are local clock time at the birthplace. If the user does not know the time, say the reading will be much less reliable.

## 2. Run the script

```bash
python3 <this skill's folder>/scripts/reading.py --at "1990-05-15 14:30" --gender female --lang en
```

Use `--lang zh` for Chinese (Traditional or Simplified) and `en` for every other language. If it reports a missing dependency, tell the user the `pip install` command and ask before installing.

## 3. Write the reading

- Read `references/<name>.zh.md` for Chinese, `references/<name>.en.md` for any other language, and follow it.
- Fill its `{placeholders}` from the script's JSON. `{language}` is the user's language, named exactly (繁體中文, 简体中文, 日本語, 한국어, Español and so on). Write the whole reading in it, headings included; keep Qimen and BaZi terms in their Chinese characters with a short explanation.
- Where a template asks for JSON output, write the same sections as readable headings instead.
- Use only symbols that appear in the script output. Never invent stems, stars, doors or spirits.
- `palace_scores` (0-100) ranks directions; `hexagrams` is for dream readings. Before recommending a direction, check that palace's `patterns` (格局註記): a high score does not override a severely inauspicious pattern such as 六儀擊刑 (described as 極凶) — never put such a palace in the auspicious directions; mention it under cautions instead.
- Say once that this is for reflection and entertainment, not medical, legal or financial advice.

## 4. Show it, not only tell it

Use the richest option your host has. The flow the user should see is **question → chart → reading → ask next**.

### A. You can show HTML (artifact, canvas, space, built-in app or browser, preview pane)

`scripts/render.py` draws the whole flow as one page: progress steps, four pillars, the nine-palace board (tap a palace for its pattern notes), your reading as cards, a ranked directions table, luck cycles, hexagrams for dreams and follow-up questions.

```bash
python3 <this skill's folder>/scripts/render.py --at "<time from the chart JSON>" --lang zh-TW --reading reading.json --out reading.html
```

Add `--gender` for birth charts and `--partner-at` for compatibility. Run it once without `--reading` to show the chart while you write, then again with it to the same `--out`. Open or publish the file the way your host does that, and keep the chat reply to a short summary.

`reading.json` is yours to write (plain text; a blank line starts a paragraph, `- ` starts a bullet):

```json
{
  "lang": "zh-TW",
  "question": "今天運程如何？",
  "art": "today",
  "cards": [{"title": "整體氣氛", "tone": "good", "body": "…"}],
  "next": ["我下午適合談加薪嗎？"]
}
```

- One card per section of the template. `tone` is `good`, `caution`, `avoid` or left out.
- `art` picks a picture if this install has one: `today`, `decision`, `match` or `dream` (`dream` also shows the hexagrams).
- `next`: two or three follow-up questions.
- The page's own labels are English or Traditional Chinese. For any other language, add `"labels": {...}` with your translations, using the keys in `LABELS` at the top of `scripts/render.py`. Pattern notes from the engine stay in Chinese or English.

If your host has you build apps in its own framework instead, build one with the same four steps. Take every chart value from the script's JSON and re-run the script for new input; never calculate or guess a chart in the app. Keep the colour rule: a palace with a 極凶 pattern is shown as avoid, whatever its score.

### B. Chat with Markdown

- One line with time, 局 and 節氣, then the four pillars as a one-row table.
- The board as a 3×3 table, rows in this order: 巽 離 坤 / 震 中 兌 / 艮 坎 乾 (south on top), each cell with door, star, spirit and score.
- A directions table sorted by score, marking palaces to avoid.
- A short heading for each section of the reading, then the follow-up questions as a numbered list.

### C. Plain text only

The same order as B, as short lists.

### Forms, images and privacy

- If your host offers buttons or a form, use them to pick the reading type and collect birth details.
- For an image to save or share, screenshot the page if you have a browser. An image generator may make decoration only, never text or chart values.
- The page holds the question and, for birth charts, the birth date and time. Keep it private, and ask before publishing or sharing it.
