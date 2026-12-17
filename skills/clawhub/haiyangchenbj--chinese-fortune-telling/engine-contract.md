# Engine contract

Send one UTF-8 JSON object (16 KiB maximum) over standard input to `node scripts/chart.mjs`. On success the engine emits one JSON result. Errors are reported without echoing the request or returning partial chart output. The engine does not accept file paths, profile names, URLs or arbitrary command parameters.

## Inputs

| `op` | Fields |
| --- | --- |
| `bazi` | `calendar` (`solar` or `lunar`), `date` (`YYYY-MM-DD`), `time` (`HH:MM` or `HH:MM:SS`), `gender` (`0` or `1`, solely the upstream cycle convention), `sect` (`1` advances the day stem-branch for late Zi; `2` keeps it), optional Gregorian `targetDate` for almanac fields, and optional `targetTime` (`HH:MM` or `HH:MM:SS`) on that date for year/month cycle fields |
| `ziwei` | Same calendar, date, time and gender inputs; `fixLeap` boolean, `algorithm` (`default` or `zhongzhou`), `dayDivide` (`current` or `forward`), and optional `targetDate` for additional cycle fields |
| `almanac` | `date` (`YYYY-MM-DD`, Gregorian) |
| `liuyao` | `tosses`: six totals (6, 7, 8 or 9), bottom line first; 6 and 9 change |
| `meihua` | `upperNumber`, `lowerNumber`, `movingNumber`: positive integers, reduced modulo 8, 8 and 6 with zero residues mapped to 8 or 6 respectively |
| `compare` | `a` and `b`: four sexagenary pairs in year/month/day/hour order |

For lunar charts, `leapMonth` must be explicitly `true` or `false`; it is rejected for Gregorian inputs. Gregorian dates must fall within 1901–2099 after conversion and optional correction. Results near calendar-library or time-rule boundaries require comparison under the intended convention before interpretation. No day or hour is inferred from an incomplete input.

Optional `solarCorrection` for a birth chart: `longitude`, `standardLongitude` (both numeric degrees east) and `dstMinutes` (explicit integer minute offset). Alternatively, with standard meridian 120° east and a date in 1986–1991, pass `dstRule: "shanghai-1986-1991"` instead of `dstMinutes` to apply the installed IANA historical zone data. Nonexistent and repeated civil times fail rather than silently adjusting. The equation-of-time correction is an approximation. The Zi Wei target-date cycle calculation uses the library's fixed date interpretation with time index 0; do not present it as an hourly forecast.

```json
{"op":"bazi","calendar":"solar","date":"1990-05-20","time":"08:00","gender":1,"sect":2}
```

This synthetic fixture in civil time returns `庚午 辛巳 乙酉 庚辰`. The repository tests also check the 2023 leap-second-month conversion, the 23:00 boundary, daylight-saving transitions, twelve palace structure, and rejection of incomplete input. They do not establish universal agreement between schools or the validity of predictions.

## BaZi year/month fields and chart comparison

- Interpret a target time as a UTC+08:00 clock label. The year changes at Li Chun; the month changes at the twelve opening solar terms (jie), not at lunar new year, the first day of a lunar month, or an intervening mid-term. Convert target times from other zones before supplying them. Birth-time correction is not applied to the target. With a date but no time, the engine returns almanac fields without inventing a cycle time. Near a transition, verify the solar-term instant against an authoritative almanac.
- Each target pillar returns its pair, stem and hidden-stem ten-god labels relative to the natal day stem, and matching relations to the four natal pillars. This is a point-in-time result, not a range forecast or a claim about events.
- `compare` checks all 16 cross-chart pairings as well as exact matches in the same position. `stemCombine` is the five stem combinations; `branchCombine`, `branchClash`, and `branchHarm` are the six traditional pairs in each category. Indexes are zero-based in year/month/day/hour order. A pair can have multiple labels. The engine does not infer a transformed element, three-branch configurations, or compatibility.

## Hexagram fields

`liuyao` and `meihua` return the six lines from bottom to top (`1` for yang, `0` for yin), the upper and lower trigrams, and the name and number in the received Zhou Yi sequence. The same fields are returned for the changed hexagram. For example, upper Kan and lower Zhen is no. 3, Zhun (屯); upper Kun and lower Gen is no. 15, Qian (谦). These fields do not constitute Na Jia assignment or a reading of outcomes.

## Reading a result

Report the calendar and boundary conventions before interpreting a chart. Distinguish observed chart fields from school-specific readings. For BaZi, treat pattern classification (such as in *Zi Ping Zhen Quan*) and seasonal adjustment (such as in *Qiong Tong Bao Jian*) as separate readings; one does not validate or replace the other. Cite a specific passage only if you can verify it from the edition used. For Zi Wei, name the selected calculation convention; avoid turning a single star or transformation into a conclusion. To check another report, request only the relevant labeled fields and compare like with like. Where a field is missing or a system is unimplemented, stop at the evidence provided.
