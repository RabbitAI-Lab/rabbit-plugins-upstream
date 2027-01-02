# EduSpark — turn any hard homework problem into a lab kids can play 🧧


> **Phase 1 in progress**: `lab.html` (photo/text → interactive lab, 8 templates), Lesson DSL + solver validation (`lesson_dsl.py`), recognition pipeline (`pipeline.py`, `worker/`). See `docs/PHASE1.md` and `docs/FLAGSHIP-PLAN.md`.

> **Data flow**: generated lesson pages and `index.html` are offline. In `lab.html`, a photo is uploaded only if the page is opened with `?api=<Worker URL>`; the optional `worker/` gateway then sends the compressed photo to Google's Gemini API for recognition and does not store it. See [SECURITY.md](SECURITY.md).

![EduSpark hero](assets/hero.svg)

**English** | [中文说明](README_CN.md)

[![License: MIT](https://img.shields.io/badge/license-MIT-green.svg)](LICENSE)
![Zero dependencies](https://img.shields.io/badge/dependencies-0-blue.svg)
![No API key](https://img.shields.io/badge/API%20key-not%20needed-purple.svg)
![Offline](https://img.shields.io/badge/works-100%25%20offline-orange.svg)

Chinese primary/middle-school kids don't learn 鸡兔同笼 (chicken-and-rabbit
problems) from a formula. They learn it by **dragging a slider and watching
the rabbits appear**. EduSpark turns classic problems, poems, drills and
wrong questions into single-file interactive pages — no app, no sign-up,
no network, and the generated pages can be hosted as static files.

## 🎆 Flagship demo: Spring-Festival family lab (`index.html`)

Open it on a phone at the family dinner table. Three modules:

- 🧮 **Math lab** — 鸡兔同笼 with live sliders (heads/feet → chickens &
  rabbits animate, 假设法拆解 step by step, guess-the-rabbits quiz) and
  相遇/追及 travel problems (drag speeds, play the two-car animation,
  formula derives itself).
- 📜 **Poetry theatre** — 王安石《元日》· 李白《静夜思》《望庐山瀑布》:
  tap a line for plain-language notes, browser read-aloud (Web Speech),
  hide-characters recitation mode, fill-in-the-blank challenge.
- 🏆 **Parent-child PK + certificate** — 60-second turn-based 口算 / English
  word battle (grandma vs kid, same screen), then one tap generates a
  festive 2027 award-certificate PNG to share in the family group chat.

Plus fireworks, sound effects, and a 3-minute grandparent coaching guide.
Everything runs locally; a child's name never leaves the device.

## Install

```bash
npx skills add ruslaimob/edu-spark-skill
```

Or manually:

```bash
git clone https://github.com/ruslaimob/edu-spark-skill
cd edu-spark-skill
```

Works with Claude Code, Cursor, Codex and OpenClaw via `SKILL.md`.

## First prompt (copy-paste to your agent)

```text
Use the EduSpark skill: my kid (grade 4) keeps failing 鸡兔同笼 problems.
Generate an interactive page for 12 heads / 34 feet and tell me how to
coach her through it in 3 minutes.
```

## CLI — one topic in, one interactive lesson out

```bash
# Classic problem, visualised
python3 edu_spark.py make --topic "鸡兔同笼" --heads 12 --feet 34

# Travel / meeting problem
python3 edu_spark.py make --topic "相遇问题" --distance 300 --v1 60 --v2 40

# Poem theatre （元日 / 静夜思 / 望庐山瀑布 built in)
python3 edu_spark.py make --topic "静夜思"

# Any topic or wrong question → steps + quiz page
python3 edu_spark.py make --topic "分数加减法" --grade 5 \
  --points "先通分;再相加;最后约分" \
  --question "1/2 + 1/3 = ?" --answer "5/6" --choices "2/5,5/6,1/6,2/6"

python3 edu_spark.py list    # templates
python3 edu_spark.py doctor  # runtime check
```

Each command writes one self-contained `.html` (inline CSS/JS, no external
requests) that opens from `file://` or GitHub Pages.

## Why parents trust it

| Pain point | EduSpark answer |
|---|---|
| "I explained 鸡兔同笼 ten times" | Child drags sliders, sees *why* 假设法 works, re-tells it |
| Poem memorisation = rote drilling | Scene + read-aloud + hide-characters + fill-blank game |
| 口算/单词 practice is a fight | 60s grandma-vs-kid PK, streak bonuses, certificate |
| Apps want sign-up / payment / data | One link, offline lessons, no sign-up or accounts |

## Tests

```bash
python3 -m unittest discover -s tests -v
```

## License

MIT. Made for families who'd rather play together than drill alone. 🧧
