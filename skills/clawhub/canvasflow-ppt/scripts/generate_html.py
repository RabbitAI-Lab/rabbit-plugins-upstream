#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Magazine PPT Generator - Core Script
Author: wuwenbin
Version: 2.1.0

生成单文件 HTML 横向翻页 PPT
"""

import argparse
import json
import os
import sys
from pathlib import Path
from datetime import datetime
from typing import Dict, List, Optional, Tuple

# 主题色配置
THEMES = {
    "ink-classic": {
        "primary": "#1a1a2e",
        "secondary": "#4a4e69",
        "accent": "#9a8c98",
        "background": "#fafafa",
        "text": "#2d2d2d",
        "text_light": "#666666",
    },
    "indigo-porcelain": {
        "primary": "#2c3e50",
        "secondary": "#3498db",
        "accent": "#1abc9c",
        "background": "#ffffff",
        "text": "#2c3e50",
        "text_light": "#7f8c8d",
    },
    "forest-ink": {
        "primary": "#2d3436",
        "secondary": "#00b894",
        "accent": "#55a3ff",
        "background": "#f8f9fa",
        "text": "#2d3436",
        "text_light": "#636e72",
    },
    "kraft-paper": {
        "primary": "#d4a373",
        "secondary": "#e9c46a",
        "accent": "#f4a261",
        "background": "#fefae0",
        "text": "#264653",
        "text_light": "#6c757d",
    },
    "dune": {
        "primary": "#264653",
        "secondary": "#e76f51",
        "accent": "#2a9d8f",
        "background": "#ffffff",
        "text": "#264653",
        "text_light": "#8d99ae",
    },
}

# 字体配置
FONTS = {
    "title": {
        "family": "Georgia, 'Songti SC', 'Noto Serif SC', serif",
        "sizes": {"hero": 96, "page": 64, "card": 24},
    },
    "body": {
        "family": "Inter, 'PingFang SC', 'Noto Sans SC', sans-serif",
        "sizes": {"large": 24, "normal": 18, "small": 16},
    },
    "mono": {
        "family": "'JetBrains Mono', 'SF Mono', Consolas, monospace",
        "sizes": {"normal": 14, "small": 12},
    },
}


def parse_outline(outline_path: str) -> Dict:
    """解析大纲 JSON 文件"""
    with open(outline_path, "r", encoding="utf-8") as f:
        return json.load(f)


def generate_css(theme: Dict) -> str:
    """生成 CSS 样式"""
    return f"""
/* Reset & Base */
*, *::before, *::after {{
  margin: 0;
  padding: 0;
  box-sizing: border-box;
}}

:root {{
  --primary: {theme['primary']};
  --secondary: {theme['secondary']};
  --accent: {theme['accent']};
  --background: {theme['background']};
  --text: {theme['text']};
  --text-light: {theme['text_light']};
}}

html {{
  scroll-behavior: smooth;
  scroll-snap-type: x mandatory;
}}

body {{
  font-family: {FONTS['body']['family']};
  background: var(--background);
  color: var(--text);
  overflow-x: auto;
  overflow-y: hidden;
  display: flex;
  scroll-snap-type: x mandatory;
}}

/* Slide Container */
.slide {{
  min-width: 100vw;
  min-height: 100vh;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 80px;
  scroll-snap-align: start;
  position: relative;
}}

/* Typography */
.title-hero {{
  font-family: {FONTS['title']['family']};
  font-size: {FONTS['title']['sizes']['hero']}px;
  font-weight: 700;
  line-height: 1.2;
  color: var(--primary);
}}

.title-page {{
  font-family: {FONTS['title']['family']};
  font-size: {FONTS['title']['sizes']['page']}px;
  font-weight: 700;
  line-height: 1.2;
  color: var(--primary);
}}

.body-large {{
  font-size: {FONTS['body']['sizes']['large']}px;
  line-height: 1.6;
  color: var(--text);
}}

.body-normal {{
  font-size: {FONTS['body']['sizes']['normal']}px;
  line-height: 1.6;
  color: var(--text);
}}

.meta-text {{
  font-family: {FONTS['mono']['family']};
  font-size: {FONTS['mono']['sizes']['normal']}px;
  color: var(--text-light);
}}

/* Navigation Dots */
.nav-dots {{
  position: fixed;
  bottom: 40px;
  left: 50%;
  transform: translateX(-50%);
  display: flex;
  gap: 12px;
  z-index: 1000;
}}

.nav-dot {{
  width: 12px;
  height: 12px;
  border-radius: 50%;
  background: rgba(0,0,0,0.2);
  cursor: pointer;
  transition: all 0.3s ease;
}}

.nav-dot.active {{
  background: var(--primary);
  transform: scale(1.3);
}}

.nav-dot:hover {{
  background: rgba(0,0,0,0.4);
}}

/* Page Number */
.page-number {{
  position: fixed;
  bottom: 40px;
  right: 60px;
  font-family: {FONTS['mono']['family']};
  font-size: {FONTS['mono']['sizes']['normal']}px;
  color: var(--text-light);
  z-index: 1000;
}}

/* Animations */
@keyframes fadeIn {{
  from {{ opacity: 0; transform: translateY(20px); }}
  to {{ opacity: 1; transform: translateY(0); }}
}}

.slide {{
  animation: fadeIn 0.6s ease-out;
}}
"""


from html import escape

def text(value):
    return escape(str(value),quote=True)

def generate_html_slide(slide, index):
    title=text(slide.get('title',''))
    layout=slide.get('layout','')
    subtitle=text(slide.get('subtitle',''))
    items=slide.get('content',[])
    if layout=='L08':
        title=text(slide.get('quote') or title)
        subtitle=text(slide.get('author',''))
    if layout=='L05':
        content='<div class="columns">'+''.join(
            '<article><h3>'+text(x.get('title',''))+'</h3><p>'+text(x.get('description',''))+'</p></article>'
            for x in items[:3])+'</div>'
    else:
        content=''.join('<p>'+text(x)+'</p>' for x in items)
    style='title-hero' if layout=='L01' else 'title-page'
    return f'<section id="s{index}" class="slide"><div><h1 class="{style}">{title}</h1><p>{subtitle}</p>{content}</div></section>'

def generate_full_html(outline, theme_name, output_path):
    slides=outline['slides']
    css=generate_css(THEMES[theme_name])+"""
body{overflow-y:auto}.slide{width:100vw;overflow-wrap:anywhere;padding:6vw}
.slide>div{max-width:90vw}p,h3{margin:1em 0;font-size:clamp(18px,2vw,30px)}
.columns{display:flex;gap:4vw}article{flex:1}
nav{position:fixed;bottom:1em;left:5%;width:90%;overflow:auto;white-space:nowrap}
nav a{padding:.5em;color:var(--primary)}
@media print{body{display:block}.slide{break-after:page}nav{display:none}}
"""
    header="""<!doctype html><html lang="zh"><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none';style-src 'unsafe-inline';base-uri 'none';form-action 'none'"><meta name="viewport" content="width=device-width,initial-scale=1"><title>"""
    page=header+text(outline.get('title','演示'))+'</title><style>'+css+'</style><body>'
    page+=''.join(generate_html_slide(slide,i) for i,slide in enumerate(slides,1))
    page+='<nav>'+''.join(f'<a href="#s{i}">{i}</a>' for i in range(1,len(slides)+1))+'</nav></body></html>'
    with Path(output_path).open('x',encoding='utf8') as f:f.write(page)
    return str(output_path)
