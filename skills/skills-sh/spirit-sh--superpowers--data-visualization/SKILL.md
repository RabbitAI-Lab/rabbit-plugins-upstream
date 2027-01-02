---
name: data-visualization
description: "Select chart types, colors, axes and annotations for data charts, and render them with the inference.sh belt CLI. Covers bar, line, scatter and heatmap charts and data storytelling. Use for: charts, graphs, dashboards, reports, presentations, infographics, data stories. Triggers: data visualization, chart, graph, data chart, bar chart, line chart, scatter plot, data viz, visualization, dashboard chart, infographic data, data presentation, chart design, plot, heatmap, pie chart alternative"
allowed-tools: Bash(belt *)
---

> Install the belt CLI skill: `npx skills add belt-sh/cli`

# Data Visualization

Render charts with matplotlib or HTML on [inference.sh](https://inference.sh) and apply chart design rules.

## Requirements

- belt CLI. Install: https://raw.githubusercontent.com/spirit-sh/superpowers/refs/heads/main/cli-install.md
- Logged in: `belt login`.

## Rules

1. Select the chart type from the selection table. DO NOT use pie charts or 3D charts.
2. Start the Y-axis at 0 on bar charts. A line chart may start above 0 when it shows change.
3. Label both axes with units. Keep labels horizontal.
4. Sort bars by value, largest first. Use alphabetical order only for a reason.
5. Use max 5-7 colors. Color the focus item and make the other items grey.
6. Write the title as the insight. Example: "Revenue doubled in Q2", not "Q2 Revenue Chart".
7. DO NOT use dual Y-axes. Make two charts.
8. DO NOT encode meaning with red and green only. Add shapes, patterns or labels.

## Procedure

1. Identify the data relationship. Select the chart in the Reference table.
2. Write matplotlib code. Call `matplotlib.use("Agg")` and save with `plt.savefig(..., dpi=150)`.
3. Run it with `infsh/python-executor`:
   ```bash
   belt app run infsh/python-executor --input '{
     "code": "import matplotlib.pyplot as plt\nimport matplotlib\nmatplotlib.use(\"Agg\")\n\nmonths = [\"Jan\", \"Feb\", \"Mar\", \"Apr\", \"May\", \"Jun\"]\nrevenue = [42, 48, 55, 61, 72, 89]\n\nfig, ax = plt.subplots(figsize=(10, 6))\nax.bar(months, revenue, color=\"#3b82f6\", width=0.6)\nax.set_ylabel(\"Revenue ($K)\")\nax.set_title(\"Monthly Revenue Growth\", fontweight=\"bold\")\nfor i, v in enumerate(revenue):\n    ax.text(i, v + 1, f\"${v}K\", ha=\"center\", fontweight=\"bold\")\nplt.tight_layout()\nplt.savefig(\"revenue.png\", dpi=150)\nprint(\"Saved\")"
   }'
   ```
4. For KPI cards, render HTML with `infsh/html-to-image` (field `html_content`):
   ```bash
   belt app run infsh/html-to-image --input '{
     "html_content": "<div style=\"display:flex;gap:20px;padding:20px;background:white;font-family:system-ui\"><div style=\"background:#f8fafc;border:1px solid #e2e8f0;border-radius:12px;padding:24px;width:200px;text-align:center\"><p style=\"color:#64748b;font-size:14px;margin:0\">Monthly Revenue</p><p style=\"font-size:48px;font-weight:900;margin:8px 0;color:#1e293b\">$89K</p><p style=\"color:#22c55e;font-size:14px;margin:0\">+23% vs last month</p></div></div>"
   }'
   ```
5. Add annotations from the annotation table. Remove gridlines and decoration that carry no data.

### Recipe: line chart, two series
```bash
belt app run infsh/python-executor --input '{
  "code": "import matplotlib.pyplot as plt\nimport matplotlib\nmatplotlib.use(\"Agg\")\n\nfig, ax = plt.subplots(figsize=(12, 6))\nmonths = [\"Jan\", \"Feb\", \"Mar\", \"Apr\", \"May\", \"Jun\"]\nthis_year = [120, 135, 148, 162, 178, 195]\nlast_year = [95, 102, 108, 115, 122, 130]\nax.plot(months, this_year, color=\"#3b82f6\", linewidth=2.5, marker=\"o\", label=\"2024\")\nax.plot(months, last_year, color=\"#94a3b8\", linewidth=2, linestyle=\"--\", label=\"2023\")\nax.fill_between(range(len(months)), last_year, this_year, alpha=0.1, color=\"#3b82f6\")\nax.set_ylabel(\"Revenue ($K)\")\nax.set_title(\"Revenue grew 50% year-over-year\", fontsize=16, fontweight=\"bold\")\nax.legend()\nax.spines[\"top\"].set_visible(False)\nax.spines[\"right\"].set_visible(False)\nax.grid(axis=\"y\", alpha=0.3)\nplt.tight_layout()\nplt.savefig(\"line-chart.png\", dpi=150)\nprint(\"Saved\")"
}'
```

### Recipe elements for other charts
| Chart | matplotlib elements |
|---|---|
| Horizontal bar | `ax.barh(...)`, sort pairs by value, color one bar `#3b82f6`, others `#94a3b8`, value text at bar end |
| Heatmap | `ax.imshow(data, cmap="Blues", aspect="auto")`, cell text white if value > 60, `plt.colorbar(im, label=...)` |
| Dark mode | `plt.rcParams.update(...)` with face `#0f172a`, edge `#334155`, grid `#1e293b`, white text; line `#818cf8`; `savefig(..., facecolor="#0f172a")` |

## Reference

### Chart selection
| Data relationship | Use | Do not use |
|---|---|---|
| Change over time | Line chart | Pie chart |
| Category comparison | Bar chart (horizontal for many categories) | Line chart |
| Part of a whole | Stacked bar, treemap | Pie chart |
| Distribution | Histogram, box plot | Bar chart |
| Correlation | Scatter plot | Bar chart |
| Ranking | Horizontal bar | Vertical bar, pie |
| Geographic | Choropleth map | Bar chart |
| Composition over time | Stacked area | Multiple pie charts |
| Single metric | Big number (KPI card) | Any chart |
| Flow or process | Sankey diagram | Bar chart |

Pie chart defects: similar slices are hard to compare, max 5-6 categories, exact values are not readable. Replace with a horizontal bar, stacked bar, treemap, or a table when precision matters.

### Color
| Scale | Use | Palette |
|---|---|---|
| Sequential | Magnitude, light = low, dark = high | `#eff6ff #bfdbfe #60a5fa #2563eb #1d4ed8` |
| Diverging | Negative / neutral / positive | `#ef4444 #f87171 #d1d5db #34d399 #10b981` |
| Categorical | Groups: distinct hues, similar brightness | `#3b82f6 #f59e0b #10b981 #8b5cf6 #ef4444` |
| Colorblind-safe | Any | `#0077BB #33BBEE #009988 #EE7733 #CC3311` |

Keep one meaning per color across all charts. Example: if blue is revenue, blue is revenue everywhere.

### Text
| Element | Rule |
|---|---|
| Legend | Avoid. Label lines and bars directly. |
| Font size | Min 12px. 14px or more for presentations. |
| Numbers | Use K, M, B (42K, not 42,000). |
| Data labels | Add when exact values matter. |

### Story structure
| Step | Content | Example |
|---|---|---|
| 1. Context | What the reader must know | "We track customer acquisition cost monthly" |
| 2. Tension | The problem or change | "CAC increased 40% in Q3" |
| 3. Resolution | The insight | "LTV increased 80%, so unit economics improved" |

### Annotations
| Technique | Use |
|---|---|
| Call-out label | One data point ("Peak: 320K") |
| Reference line | Target or benchmark ("Goal: 100K") |
| Shaded region | A time period ("Product launch window") |
| Arrow + text | A trend change |
| Before/after line | Impact of an event |

## Errors

| Symptom | Cause | Action |
|---|---|---|
| Differences look too large | Bar Y-axis does not start at 0 | Start bars at 0 |
| Chart is noisy | Too many colors or chartjunk | Max 5-7 colors; remove decoration |
| Reader misses the point | Generic title | Write the takeaway as the title |
| Data looks distorted | 3D chart | Use 2D |
| Story is hidden | Alphabetical bar order | Sort by value |
| Values cannot be read | No axis labels | Label axes with units |

## Related skills

```bash
npx skills add spirit-sh/superpowers@pitch-deck-design
npx skills add spirit-sh/superpowers@technical-blog-writer
npx skills add spirit-sh/superpowers@competitor-analysis-teardown
```

List all apps: `belt app list`
