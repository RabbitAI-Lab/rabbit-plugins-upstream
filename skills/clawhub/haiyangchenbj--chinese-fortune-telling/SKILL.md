---
name: chinese-fortune-telling
slug: chinese-fortune-telling
displayName: "命理占卜 · Chinese Fortune Telling"
version: "1.2.11"
description: "Compute and explain BaZi and Zi Wei Dou Shu charts locally. Check BaZi year/month cycles, cross-chart pillar relations, almanac fields, and Liu Yao or Mei Hua hexagrams from explicit inputs. No profile storage, automatic delivery, or compatibility scores."
summary: "Compute and explain BaZi and Zi Wei Dou Shu charts locally. Check BaZi year/month cycles, cross-chart pillar relations, almanac fields, and Liu Yao or Mei Hua hexagrams from explicit inputs. No profile storage, automatic delivery, or compatibility scores."
description_zh: "本地可复算八字四柱、大运和指定时点的流年流月，紫微十二宫与运限；支持闰月、晚子时、近似真太阳时、指定口径夏令时、历书、六爻和梅花本变卦及跨盘干支关系。不建档、不推送、不打配对分。"
read_when: ["Calculate a BaZi or Zi Wei chart", "Compare two sets of supplied pillars", "Explain this chart or derive a hexagram from recorded inputs"]
not_for: ["Consequential decisions", "Automated monitoring or profile storage", "Unvalidated chart generators"]
allowed-tools: [execute_command]
metadata:
  openclaw:
    permissions: ["execute_command: one explicitly requested local Node chart process; operator-only dependency setup, no automatic installation"]
---

# Chinese Fortune Telling

An offline calculator and cultural interpretation workflow. Use the engine for chart fields and explain the resulting symbols with a declared tradition. Keep a calculated field, a school-specific reading, and any unsupported conclusion separate. Do not use these methods for medical, legal, investment, safety, or other consequential decisions. Do not imply that symbolic output establishes a real event, diagnosis, personality, or couple outcome.

## Supported scope

| Mode | What the engine returns |
| --- | --- |
| BaZi | Four pillars, day master, stems and hidden stems, ten-god labels, traditional relations, and decade cycles. An explicit target date and time add the year and month pillars, ten-god labels relative to the natal day stem, and selected relations to the natal pillars. |
| Zi Wei Dou Shu | Twelve palaces, reflections of the selected late-Zi convention, stars, transformations, and decade records; optional decade, year, month, and day scopes for a specified date |
| Almanac | Gregorian and lunar calendar labels, sexagenary date, solar-term fields and traditional almanac categories; no recommended course of action |
| Liu Yao | Original and changed hexagrams, with received Zhou Yi names and numbers, from six supplied toss totals. Does not assign Na Jia, Six Relations, Self/Other lines, or predictions. |
| Mei Hua | Original and changed hexagrams, with names and numbers, using explicit upper, lower, and moving-line numbers. Missing numbers are not filled. |
| Compare | Compare same-position pillars and identify stem combinations, branch combinations, clashes, and harms across all 16 pairings of two de-identified Four Pillars charts. No transformation inference, scores, or relationship verdicts. |

Qi Men, Da Liu Ren, Qi Zheng Si Yu, Western classical astrology, and full date selection are not computed by this edition. Discuss supplied symbolic fields, historical sources, and school distinctions where evidence is available; do not present the old calculators as validated or silently substitute a different school. Explain pattern and useful-god interpretations as school-specific readings, not deterministic fields.

## Rules for calculation and private input

1. **Route [Deterministic].** Pick one named system. If the user has a redacted chart already, read that first; do not request birth inputs just to explain existing labels. If calculation is requested, use only the required date/time and conventions. Ask for precision only where it can change the result. Never require a name, account, full report, or document. If a chart concerns another person, use only material they have consented to share or ask for nonidentifying symbolic fields instead.
2. **Calculate [Deterministic].** If Node 24 and the pinned local dependencies are already available, invoke only `node scripts/chart.mjs` with one JSON request supplied through standard input. Do not put birth data in process arguments, embed it in a generated shell command, use temporary files, or attempt automatic installation. If the host cannot provide private stdin without writing or exposing the values in the command, give the input schema for the user to run locally, or interpret redacted chart fields instead. The calculator has no runtime network, settings store, persistence or delivery workflow. Host terminal/chat retention is separate from the calculator.
3. **Check boundaries [Deterministic].** For lunar inputs declare whether it is a leap month. For a chart based on civil time, record that no solar correction was applied. For approximate true-solar time, record standard-meridian and daylight-saving assumptions without reproducing the birth request. A missing time never becomes an invented hour. If a corrected time is within 20 minutes of a branch boundary or midnight, keep the chart provisional; compare both plausible times if a bounded time range was supplied. A skipped or repeated daylight-saving clock label requires an explicit roll-forward/offset clarification; do not pick one silently.
4. **Explain [LLM].** Identify which field supports each reading. If the source/school is unclear, give a terminology-level reading and label it accordingly. Do not invent citations, fake certainty about exact timing, or convert traditional categories into scores, action recommendations or predictions.

## Runtime setup and input

Installation is optional for users who only want interpretation. To enable calculation, the operator must set up the reviewed, locked dependencies locally with `npm ci --ignore-scripts` from the skill's directory. This setup can fetch package artifacts; it does not receive birth data, and the agent must not run it automatically. See [engine contract and limits](engine-contract.md) for the exact input schema and examples.
