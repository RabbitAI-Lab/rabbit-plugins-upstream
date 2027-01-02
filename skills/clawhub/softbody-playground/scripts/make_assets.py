#!/usr/bin/env python3
"""Generate assets/demo.gif + assets/preview.png (jelly + particle galaxy).

Reproducible, PIL only:  python3 scripts/make_assets.py
The GIF is a 640x400, ~3s loop; the preview is 1280x800.
"""
import colorsys
import math
import random
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parent.parent
ASSETS = ROOT / "assets"
random.seed(20261231)

STARS = [(random.random(), random.random(), random.uniform(0.6, 1.8),
          random.uniform(0.25, 0.95)) for _ in range(170)]
# Galaxy particles: (angle, radius, speed, hue, size)
PARTICLES = []
for _ in range(340):
    r = 24 + (random.random() ** 0.65) * 215
    PARTICLES.append((random.random() * math.tau, r, 26.0 / math.sqrt(r + 20),
                      random.uniform(0.5, 0.92), random.uniform(0.8, 2.3)))


def hsl(h, s, l):
    r, g, b = colorsys.hls_to_rgb(h % 1.0, l, s)
    return int(r * 255), int(g * 255), int(b * 255)


def background(w, h):
    img = Image.new("RGB", (w, h), (5, 8, 20))
    glow = Image.new("RGB", (w, h), (0, 0, 0))
    gd = ImageDraw.Draw(glow)
    gd.ellipse([-w * 0.25, -h * 0.55, w * 0.55, h * 0.45], fill=(38, 28, 92))
    gd.ellipse([w * 0.55, -h * 0.5, w * 1.3, h * 0.4], fill=(6, 52, 66))
    glow = glow.filter(ImageFilter.GaussianBlur(w // 9))
    img = Image.blend(img, Image.blend(img, glow, 0.85), 0.9)
    d = ImageDraw.Draw(img, "RGBA")
    for x, y, r, a in STARS:
        d.ellipse([x * w - r, y * h - r, x * w + r, y * h + r],
                  fill=(199, 210, 254, int(255 * a)))
    return img


def draw_scene(w, h, phase):
    """phase in [0,1): one loop of jelly wobble + galaxy rotation."""
    img = background(w, h)
    scale = w / 640.0
    cx, cy = w * 0.5, h * 0.52

    # --- particle galaxy behind the jelly ---
    layer = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    ld = ImageDraw.Draw(layer)
    for ang, r, speed, hue, size in PARTICLES:
        a = ang + phase * math.tau * speed * 2.4
        x = cx + math.cos(a) * r * 1.42 * scale
        y = cy + math.sin(a) * r * 0.80 * scale
        rr = size * scale
        ld.ellipse([x - rr, y - rr, x + rr, y + rr],
                   fill=hsl(hue, 0.95, 0.72) + (225,))
    # glowing core
    for rr, alpha in [(64, 46), (38, 80), (18, 150)]:
        r = rr * scale
        ld.ellipse([cx - r, cy - r, cx + r, cy + r],
                   fill=(167, 139, 250, alpha))
    img.paste(Image.alpha_composite(img.convert("RGBA"), layer).convert("RGB"), (0, 0))

    # --- wobbling jelly blob ---
    bounce = abs(math.sin(phase * math.tau))          # hop cycle
    squash = 1.0 - 0.22 * (1.0 - bounce)              # squash on landing
    stretch = 1.0 + 0.16 * bounce
    jx = cx + math.sin(phase * math.tau * 2) * 46 * scale
    jy = cy + 58 * scale - bounce * 118 * scale
    radius = 86 * scale
    pts = []
    for i in range(48):
        a = i / 48 * math.tau
        wob = 1.0 + 0.055 * math.sin(a * 5 + phase * math.tau * 3)
        pts.append((jx + math.cos(a) * radius * wob * stretch,
                    jy + math.sin(a) * radius * wob * squash))
    jelly = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    jd = ImageDraw.Draw(jelly)
    jd.polygon(pts, fill=(56, 189, 248, 205))
    jd.polygon([(jx + (x - jx) * 0.72, jy + (y - jy) * 0.72 - 14 * scale)
                for x, y in pts], fill=(167, 139, 250, 130))
    jelly = jelly.filter(ImageFilter.GaussianBlur(max(1, int(2 * scale))))
    img.paste(Image.alpha_composite(img.convert("RGBA"), jelly).convert("RGB"), (0, 0))

    d = ImageDraw.Draw(img, "RGBA")
    d.line(pts + [pts[0]], fill=(238, 242, 255, 235), width=max(2, int(3 * scale)))
    # face + blush
    eye = 7 * scale
    for ex in (-27, 27):
        d.ellipse([jx + ex * scale - eye, jy - 12 * scale - eye,
                   jx + ex * scale + eye, jy - 12 * scale + eye], fill=(5, 8, 20, 255))
    for bx in (-48, 48):
        d.ellipse([jx + bx * scale - 11 * scale, jy + 2 * scale,
                   jx + bx * scale + 11 * scale, jy + 18 * scale],
                   fill=(244, 114, 182, 150))
    d.arc([jx - 18 * scale, jy - 2 * scale, jx + 18 * scale, jy + 30 * scale],
          start=15, end=165, fill=(5, 8, 20, 255), width=max(2, int(3.4 * scale)))
    # floor shadow
    shadow_w = radius * (1.25 - 0.45 * bounce)
    d.ellipse([jx - shadow_w, cy + 138 * scale, jx + shadow_w, cy + 158 * scale],
              fill=(0, 0, 0, 110))
    return img


def main():
    ASSETS.mkdir(exist_ok=True)
    frames = [draw_scene(640, 400, i / 36).convert(
        "P", palette=Image.ADAPTIVE, colors=160) for i in range(36)]
    gif_path = ASSETS / "demo.gif"
    frames[0].save(gif_path, save_all=True, append_images=frames[1:],
                   duration=84, loop=0, optimize=True)
    preview = draw_scene(1280, 800, 0.22)
    preview.save(ASSETS / "preview.png", optimize=True)
    print(f"demo.gif  {gif_path.stat().st_size/1024:.0f} KiB, {len(frames)} frames")
    print(f"preview.png {(ASSETS/'preview.png').stat().st_size/1024:.0f} KiB")


if __name__ == "__main__":
    main()
