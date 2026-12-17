"""python3 scripts/test_render.py - the page shows the script's chart and never runs the reading's text."""
from datetime import datetime

from reading import build
from render import page, tone

chart = build(datetime(1990, 5, 15, 14, 30), "female", "en")
html = page(chart, {"question": "<script>alert(1)</script>", "art": "dream",
                    "cards": [{"title": "A", "tone": '"><b>', "body": "one\n- <img src=x>"}],
                    "next": ["And love?"], "labels": {"reading": "Lectura"}}, "es")

assert "<script" not in html and "<img src=x>" not in html and '"><b>' not in html, "unescaped input"
assert html.count("<details class=\"cell") == 8 and "庚午" in html and "Lectura" in html
assert "<li><" not in html and "And love?" in html and 'lang="es"' in html
assert tone({"score": 95, "patterns": ["六儀擊刑: 極凶"]}) == "avoid", "severe pattern beats a high score"
assert "waiting" not in page(chart, {}, "zh") and "解讀撰寫中" in page(chart, {}, "zh"), "chart-only page"
print("ok")
