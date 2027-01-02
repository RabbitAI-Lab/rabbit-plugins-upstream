---
name: python-code-executor
description: "Run Python code in a sandbox on [inference.sh](https://inference.sh). Pre-installed: NumPy, Pandas, Matplotlib, requests, BeautifulSoup, Selenium, Playwright, MoviePy, Pillow, OpenCV, trimesh and 100+ other libraries. Use for: data processing, web scraping, image manipulation, video creation, 3D model processing, PDF generation, API calls, automation scripts. Triggers: python, execute code, run script, web scraping, data analysis, image processing, video editing, 3D models, automation, pandas, matplotlib"
allowed-tools: Bash(belt *)
---

> Install the belt CLI skill: `npx skills add belt-sh/cli`

# Python Code Executor

Run Python code in an isolated sandbox with 100+ pre-installed libraries.

## Requirements

- belt CLI. Install: https://raw.githubusercontent.com/spirit-sh/superpowers/refs/heads/main/cli-install.md
- Logged in: `belt login`.

## Rules

1. The sandbox is CPU-only. For GPU or ML work, use a dedicated AI app.
2. Execution is non-interactive. Use `plt.savefig()`, not `plt.show()`.
3. Write output files to `outputs/`. The app detects and returns them.

## Procedure

1. Write the code as one JSON string with `\n` line breaks.
2. Run:
   ```bash
   belt app run infsh/python-executor --input '{"code": "import pandas as pd\nprint(pd.__version__)"}'
   ```
3. If the job takes more than 30 s, set `timeout` (max 300).
4. For large datasets, use the 16GB variant:
   ```bash
   belt app run infsh/python-executor --input input.json              # 8GB
   belt app run infsh/python-executor@high_memory --input input.json  # 16GB
   ```

### Examples
```bash
# Scrape
belt app run infsh/python-executor --input '{"code": "import requests\nfrom bs4 import BeautifulSoup\nr = requests.get(\"https://example.com\")\nprint(BeautifulSoup(r.content, \"html.parser\").find(\"title\").text)"}'

# Chart
belt app run infsh/python-executor --input '{"code": "import pandas as pd\nimport matplotlib.pyplot as plt\ndf = pd.DataFrame({\"name\": [\"Ann\", \"Ben\"], \"sales\": [100, 150]})\nplt.bar(df[\"name\"], df[\"sales\"])\nplt.savefig(\"outputs/chart.png\")"}'

# Image
belt app run infsh/python-executor --input '{"code": "from PIL import Image\nimport numpy as np\narr = np.linspace(0, 255, 256*256, dtype=np.uint8).reshape(256, 256)\nImage.fromarray(arr, mode=\"L\").save(\"outputs/gradient.png\")"}'

# Video, longer timeout
belt app run infsh/python-executor --input '{"code": "from moviepy.editor import ColorClip, TextClip, CompositeVideoClip\nbg = ColorClip(size=(640, 480), color=(0, 100, 200), duration=3)\ntxt = TextClip(\"Hi!\", fontsize=70, color=\"white\").set_position(\"center\").set_duration(3)\nCompositeVideoClip([bg, txt]).write_videofile(\"outputs/hi.mp4\", fps=24)", "timeout": 120}'

# 3D
belt app run infsh/python-executor --input '{"code": "import trimesh\nm = trimesh.creation.icosphere(subdivisions=3, radius=1.0)\nm.export(\"outputs/sphere.stl\")\nprint(len(m.vertices))"}'

# API call
belt app run infsh/python-executor --input '{"code": "import requests, json\nprint(json.dumps(requests.get(\"https://api.github.com/users/octocat\").json(), indent=2))"}'
```

## Reference

| Property | Value |
|---|---|
| App ID | `infsh/python-executor` |
| Environment | Python 3.10, CPU-only, isolated subprocess |
| RAM | 8GB default; 16GB with `@high_memory` |
| Timeout | 1-300 s, default 30 |

Input:
```json
{
  "code": "print('Hello World!')",
  "timeout": 30,
  "capture_output": true,
  "working_dir": null
}
```

| Area | Libraries |
|---|---|
| HTTP, scraping | `requests`, `httpx`, `aiohttp`; `beautifulsoup4`, `lxml` (HTML/XML); `selenium`, `playwright` (browser); `scrapy` |
| Data | `numpy`, `pandas`, `scipy`; `matplotlib`, `seaborn`, `plotly` |
| Image | `pillow`, `opencv-python-headless`, `scikit-image`, `imageio` |
| Video, audio | `moviepy`, `av` (PyAV), `ffmpeg-python`, `pydub` |
| 3D | `trimesh`, `open3d`; `numpy-stl`, `meshio`, `pyvista` (file formats) |
| Documents | `svgwrite`, `cairosvg` (SVG); `reportlab`, `pypdf2` (PDF) |

Use cases: scraping, data analysis and charts, image resize/crop/composite, videos with text overlays, 3D load/transform/export, external APIs, PDF reports, general automation.

Docs: [Running apps](https://inference.sh/docs/apps/running), [App code](https://inference.sh/docs/extend/app-code), [Sandboxed code execution](https://inference.sh/blog/tools/sandboxed-execution).

## Related skills

```bash
npx skills add spirit-sh/superpowers@ai-image-generator   # ML images
npx skills add spirit-sh/superpowers@ai-video-generation   # ML videos
npx skills add spirit-sh/superpowers@llm-model-guide            # text generation
```
