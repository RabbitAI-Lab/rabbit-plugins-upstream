<p align="center">
  <img src="https://raw.githubusercontent.com/ketherchau/chinese-fortune-teller/main/docs/logo.png" alt="ParallelU compass" width="120">
</p>

<h1 align="center">Chinese Fortune Teller</h1>

<p align="center">
  <b>English</b> ·
  <a href="https://github.com/ketherchau/chinese-fortune-teller/blob/main/docs/README.zh-TW.md">繁體中文</a> ·
  <a href="https://github.com/ketherchau/chinese-fortune-teller/blob/main/docs/README.zh-CN.md">简体中文</a> ·
  <a href="https://github.com/ketherchau/chinese-fortune-teller/blob/main/docs/README.ja.md">日本語</a> ·
  <a href="https://github.com/ketherchau/chinese-fortune-teller/blob/main/docs/README.ko.md">한국어</a> ·
  <a href="https://github.com/ketherchau/chinese-fortune-teller/blob/main/docs/README.es.md">Español</a> ·
  <a href="https://github.com/ketherchau/chinese-fortune-teller/blob/main/docs/README.fr.md">Français</a> ·
  <a href="https://github.com/ketherchau/chinese-fortune-teller/blob/main/docs/README.de.md">Deutsch</a> ·
  <a href="https://github.com/ketherchau/chinese-fortune-teller/blob/main/docs/README.pt-BR.md">Português</a> ·
  <a href="https://github.com/ketherchau/chinese-fortune-teller/blob/main/docs/README.vi.md">Tiếng Việt</a>
</p>

<p align="center"><b>Daily and life readings from Qimen Dunjia (奇門遁甲) and BaZi (八字), for your AI agent.</b></p>

<p align="center">The chart is calculated on your machine. Your agent writes the reading.</p>

<p align="center">
  <a href="https://github.com/ketherchau/chinese-fortune-teller/blob/main/LICENSE"><img src="https://img.shields.io/badge/license-MIT--0-blue" alt="License: MIT-0"></a>
  <img src="https://img.shields.io/badge/python-%3E%3D3.10-brightgreen" alt="Python 3.10 or newer">
</p>

<p align="center">
  <a href="#quick-start"><img src="https://img.shields.io/badge/Install_the_skill-12172A?style=for-the-badge" height="40" alt="Install the skill"></a>&nbsp;
  <a href="https://parallelu.novacolleague.com"><img src="https://img.shields.io/badge/Open_ParallelU_on_the_web-2E7D66?style=for-the-badge" height="40" alt="Open ParallelU on the web"></a>
</p>

<p align="center">
  <a href="#quick-start">Quick start</a> ·
  <a href="#what-you-can-ask">What you can ask</a> ·
  <a href="#how-it-works">How it works</a> ·
  <a href="#privacy-and-limits">Privacy</a> ·
  <a href="https://parallelu.novacolleague.com">ParallelU</a>
</p>

<p align="center">
  <a href="https://github.com/ketherchau/chinese-fortune-teller/blob/main/docs/hero.mp4"><img src="https://raw.githubusercontent.com/ketherchau/chinese-fortune-teller/main/docs/hero.webp" width="100%" alt="Asking what the day looks like: the nine-palace chart fills in and the strongest directions light up"></a>
</p>

<p align="center"><sub>The chart shown is the script's output for 16 Dec 2026, 09:00. The reply is a shortened example.</sub></p>

Ask your agent about today, a decision, your life chart or a dream. A small Python script works out the Qimen chart, and the agent reads it using the templates in [`references/`](https://github.com/ketherchau/chinese-fortune-teller/tree/main/references). No account, no server, no extra API key.

## Ways to use it

| | Best for | Start |
|---|---|---|
| **Your coding agent** | Claude Code, Codex, Cursor and other agents that support skills | `npx skills add ketherchau/chinese-fortune-teller` |
| **Claude Code plugin** | Managing it with `/plugin` | [Plugin commands](#quick-start) |
| **A visual page** | Board, cards and tables in an artifact, canvas or browser | `python3 scripts/render.py --out chart.html` |
| **The script on its own** | Getting the chart as JSON | `python3 scripts/reading.py` |
| **ParallelU on the web** | Nothing to install (sign-in needed) | [parallelu.novacolleague.com](https://parallelu.novacolleague.com) |

## What you can ask

<table>
  <tr>
    <td width="25%" align="center" valign="top"><img src="https://raw.githubusercontent.com/ketherchau/chinese-fortune-teller/main/docs/card-today.jpg" alt="Sunrise over mountains with a compass" width="100%"><br><b>Today</b><br><sub>"What does my day look like?"<br>「今日運程如何？」</sub></td>
    <td width="25%" align="center" valign="top"><img src="https://raw.githubusercontent.com/ketherchau/chinese-fortune-teller/main/docs/card-decision.jpg" alt="A forked path lit by two lanterns" width="100%"><br><b>A decision</b><br><sub>"Should I accept the offer this week?"</sub></td>
    <td width="25%" align="center" valign="top"><img src="https://raw.githubusercontent.com/ketherchau/chinese-fortune-teller/main/docs/card-match.jpg" alt="Two koi circling each other" width="100%"><br><b>Compatibility</b><br><sub>"Are we a good match?"</sub></td>
    <td width="25%" align="center" valign="top"><img src="https://raw.githubusercontent.com/ketherchau/chinese-fortune-teller/main/docs/card-dream.jpg" alt="A crescent moon above a wave" width="100%"><br><b>Dreams</b><br><sub>"I dreamt about flooding. 解夢"</sub></td>
  </tr>
</table>

| Reading | Try saying | It needs |
|---|---|---|
| Today or the next two hours | "What does my day look like?" | nothing |
| A decision | "Should I accept the offer this week?" | your question |
| Life chart (終身盤) | "Read my life chart: born 15 May 1990, 14:30, female." | birth date, time, gender |
| Ideal partner | "What kind of partner suits me?" | your birth details |
| Love timing by year | "Which years look good for love?" | your birth details |
| Compatibility | "Are we a good match?" | both birth times |
| Dream | "I dreamt about flooding last night. 解夢" | the dream |
| Self-reflection quiz | "Give me a quick self-reflection reading." | your answers |

Readings come in your language. The prompt templates are in Chinese and English; for other languages the agent works from the English one and writes in yours.

## Quick start

**1. Install the skill.** With the [skills](https://skills.sh) command line:

```bash
npx skills add ketherchau/chinese-fortune-teller
```

As a Claude Code plugin:

```text
/plugin marketplace add ketherchau/chinese-fortune-teller
/plugin install chinese-fortune-teller@parallelu
```

Or clone it into your agent's skills folder (for Codex, use `~/.codex/skills/` instead):

```bash
git clone https://github.com/ketherchau/chinese-fortune-teller ~/.claude/skills/chinese-fortune-teller
```

**2. Add the one library.** You need Python 3.10 or newer.

```bash
pip install sxtwl==2.0.7
```

`sxtwl` has no prebuilt package for some systems, including Apple Silicon Macs, so pip compiles it there. You then need a C++ compiler (on a Mac: `xcode-select --install`).

**3. Ask.** For example: _What does my day look like?_

To check the install, run this from the skill folder:

```bash
python3 scripts/test_reading.py
```

## How it works

```mermaid
flowchart LR
  A[You ask] --> B["reading.py<br>calculates the chart"]
  B --> C["Agent picks a<br>template in references/"]
  C --> D[Reading in your language]
```

Run the script yourself to see what the agent sees:

```bash
python3 scripts/reading.py --at "1990-05-15 14:30" --gender female --lang en
```

It prints JSON with the four pillars (八字), the chart of the nine palaces, a score and pattern notes (格局) per direction, plum blossom hexagrams and, when `--gender` is given, the luck cycles. Leave out `--at` for the current moment.

## Why this one

- **Calculated, not guessed.** The agent is told to use only symbols that appear in the script's output.
- **Warnings count.** A high-scoring direction with a severely inauspicious pattern, such as 六儀擊刑, goes under cautions, not recommendations.
- **Calculated on your machine.** The script makes no network requests.
- **Free to reuse.** MIT-0, no credit required.

## Privacy and limits

- Your agent's model provider still sees what you type and the chart, as in any conversation.
- Times are local clock time at the birthplace; there is no true solar time correction.
- Direction scores are a rough ranking.
- Readings are for reflection and entertainment, not medical, legal or financial advice.

## Licence

[MIT-0](https://github.com/ketherchau/chinese-fortune-teller/blob/main/LICENSE): use it however you like.

---

<p align="center">From <a href="https://parallelu.novacolleague.com">ParallelU</a>.<br><sub>Card art and header background generated with Google Gemini; header animated with <a href="https://github.com/heygen-com/hyperframes">HyperFrames</a>.</sub></p>
