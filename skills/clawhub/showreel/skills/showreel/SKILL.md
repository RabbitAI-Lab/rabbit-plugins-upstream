---
name: showreel
description: Turn any GitHub repo, photo, or idea into a 15s vertical promo reel, an animated README hero SVG, a 1200x630 share card, and bilingual captions — locally, zero API keys, zero dependencies. Use when the user wants a README GIF/hero, a launch video, a social preview image, or promo material for a repo/product.
---

# Showreel

One command. Your repo, as a movie trailer.

## Workflow

1. Generate from the user's repo (auto-reads README title + description):
   `python3 showreel.py repo <path> --theme neon --out showreel-out`
   Themes: `neon` (dev/AI), `cafe` (warm/indie), `sakura` (beauty/portrait), `studio` (editorial/pro).
2. Or from an idea/photo concept:
   `python3 showreel.py make --title "X" --subtitle "Y" --theme cafe`
3. Put `hero.svg` at the very top of the README (it animates on GitHub).
4. Tell the user to open `reel.html` in a browser to play/record the 15s
   vertical WebM and save a PNG poster. For photo effects and before/after,
   open `demo/index.html` (upload is local-only).
5. Offer `caption.txt` (EN + 中文) for the launch post.

## Rules

- Never invent metrics (stars, downloads, testimonials) in generated media.
- Photos are processed locally only; never upload user photos anywhere.
- No API keys, no network calls, no dependencies — keep it that way.
- Match theme to audience; default `neon` for developer tools.
