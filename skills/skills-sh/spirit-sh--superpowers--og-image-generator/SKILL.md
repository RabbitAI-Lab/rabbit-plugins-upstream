---
name: og-image-generator
description: "Design Open Graph and social sharing images: platform specs, text placement, branding. Covers OG meta tags, Twitter cards, LinkedIn previews and dynamic generation. Use for: social sharing images, blog thumbnails, link previews, social cards. Triggers: og image, open graph, social sharing image, twitter card, social card, link preview image, og meta, sharing preview, social thumbnail, meta image, og:image, twitter:image, linkedin preview"
allowed-tools: Bash(belt *)
---

> Install the belt CLI skill: `npx skills add belt-sh/cli`

# OG Image Design

Make Open Graph (social sharing) images with [inference.sh](https://inference.sh) apps.

## Requirements

- belt CLI. Install: https://raw.githubusercontent.com/spirit-sh/superpowers/refs/heads/main/cli-install.md
- Logged in: `belt login`.

## Rules

1. Set `og:image` on every page. Without it, platforms show a random page element or nothing.
2. Use 1200 x 630 px, PNG or JPG, under 5 MB, for all platforms. Ideally under 1 MB.
3. Serve the image over HTTPS with a full absolute URL. Relative paths do not resolve.
4. Keep min 40px padding from all edges. Some platforms crop edges or round corners. No critical text in the outer 5%.
5. Put only title, subtitle and brand on the image.

## Procedure

1. Use this layout on a 1200 x 630 canvas:
   - Left block: title (max 60 characters), subtitle (max 100 characters), author or site name.
   - Right block: logo or visual.
2. Select the background. Prefer dark: most feeds are white or light, so dark images stand out.
3. Render the image with `infsh/html-to-image`. Templates:
   ```bash
   # Blog post
   belt app run infsh/html-to-image --input '{
     "html_content": "<div style=\"width:1200px;height:630px;background:linear-gradient(135deg,#667eea,#764ba2);display:flex;align-items:center;padding:60px;font-family:system-ui,sans-serif;color:white\"><div style=\"flex:1\"><p style=\"font-size:18px;text-transform:uppercase;letter-spacing:2px;opacity:0.8;margin:0\">Engineering Blog</p><h1 style=\"font-size:52px;margin:16px 0 0;line-height:1.2;font-weight:800\">Cutting Build Times by 80%</h1><p style=\"font-size:22px;opacity:0.9;margin-top:16px\">Inside our CI/CD changes</p></div></div>"
   }'

   # Product launch
   belt app run infsh/html-to-image --input '{
     "html_content": "<div style=\"width:1200px;height:630px;background:#0f0f0f;display:flex;align-items:center;justify-content:center;font-family:system-ui;color:white;text-align:center\"><div><p style=\"font-size:20px;color:#22c55e;text-transform:uppercase;letter-spacing:3px\">Now Available</p><h1 style=\"font-size:64px;margin:12px 0;font-weight:900\">DataFlow 2.0</h1><p style=\"font-size:24px;opacity:0.7\">Automated reports. Zero configuration.</p></div></div>"
   }'

   # Tutorial
   belt app run infsh/html-to-image --input '{
     "html_content": "<div style=\"width:1200px;height:630px;background:linear-gradient(to right,#1a1a2e,#16213e);display:flex;align-items:center;padding:60px;font-family:system-ui;color:white\"><div><div style=\"display:inline-block;background:#e74c3c;color:white;padding:8px 16px;border-radius:4px;font-size:16px;font-weight:bold;margin-bottom:16px\">TUTORIAL</div><h1 style=\"font-size:48px;margin:0;line-height:1.2\">A Node.js REST API in 10 Minutes</h1><p style=\"font-size:20px;opacity:0.7;margin-top:16px\">Steps and code samples</p></div></div>"
   }'
   ```
4. If a visual without text is better, use FLUX:
   ```bash
   belt app run falai/flux-dev-lora --input '{
     "prompt": "professional social card, dark gradient background, abstract geometric shapes, modern tech style, minimal, no text, 1200x630 equivalent aspect ratio",
     "width": 1200,
     "height": 630
   }'
   ```
5. Add the meta tags:
   ```html
   <!-- Essential (Facebook, LinkedIn, Discord, Slack) -->
   <meta property="og:title" content="Title here (60 chars max)" />
   <meta property="og:description" content="Description (155 chars max)" />
   <meta property="og:image" content="https://yoursite.com/og-image.png" />
   <meta property="og:url" content="https://yoursite.com/page" />
   <meta property="og:type" content="article" />

   <!-- Twitter/X specific -->
   <meta name="twitter:card" content="summary_large_image" />
   <meta name="twitter:title" content="Title here" />
   <meta name="twitter:description" content="Description" />
   <meta name="twitter:image" content="https://yoursite.com/og-image.png" />

   <!-- Image dimensions (optional but recommended) -->
   <meta property="og:image:width" content="1200" />
   <meta property="og:image:height" content="630" />
   ```
6. Test the preview with the tools in Reference. To find more tools:
   `belt app run tavily/search-assistant --input '{"query": "open graph image debugger preview tool test og:image"}'`

## Reference

### Platforms
| Platform | Size | Ratio | Max file | Format |
|---|---|---|---|---|
| Facebook | 1200 x 630 px | 1.91:1 | < 8 MB | JPG, PNG |
| Twitter/X `summary_large_image` | 1200 x 628 px | 1.91:1 | < 5 MB | JPG, PNG, WEBP, GIF |
| Twitter/X `summary` | 800 x 418 px | 1.91:1 | < 5 MB | JPG, PNG |
| LinkedIn | 1200 x 627 px | 1.91:1 | < 5 MB | JPG, PNG |
| Discord | 1200 x 630 px | 1.91:1 | < 8 MB | JPG, PNG |
| Slack, iMessage | 1200 x 630 px | 1.91:1 | - | JPG, PNG |

Twitter card: `summary` (800 x 418, small thumbnail) for short updates and links. `summary_large_image` (1200 x 628, full width) for posts, articles, announcements. Use `summary_large_image` by default; it gets more clicks.

### Text
| Item | Value |
|---|---|
| Title size | 48-64px; min 48px at 1200px width |
| Subtitle size | 20-28px |
| Title length | Max 60 characters; some platforms cut longer titles |
| Subtitle length | Max 100 characters |
| Title line height | 1.2-1.3 |
| Weight | Bold/Black title, Regular subtitle |
| Contrast | Min WCAG AA, 4.5:1 |

Background: solid brand color (series, corporate), gradient (modern), photo with overlay (blog, editorial), dark (contrast in feeds).

### Series template
For many pages, keep these the same: background style, font family, layout, logo position (corner), category badge style, title size and weight. Change only the badge color per category and the title text.

### Test tools
| Tool | URL |
|---|---|
| Facebook Sharing Debugger | developers.facebook.com/tools/debug/ |
| Twitter/X Card Validator | cards-dev.twitter.com/validator |
| LinkedIn Inspector | linkedin.com/post-inspector/ |
| OpenGraph.xyz | opengraph.xyz |

## Errors

| Symptom | Cause | Action |
|---|---|---|
| Random element or no preview | No `og:image` | Set `og:image` |
| Image lost in feed | Light background | Dark or saturated background |
| Cluttered card | Too much text | Title + subtitle + brand only |
| Image does not load | File > 5 MB | Reduce, ideally < 1 MB |
| Text cropped | No safe zone | 40px padding |
| Previews differ by platform | One image per platform | 1200 x 630 everywhere |
| Image blocked | HTTP URL | HTTPS |
| Image not found when shared | Relative path | Absolute URL |

## Related skills

```bash
npx skills add spirit-sh/superpowers@ai-image-generation
npx skills add spirit-sh/superpowers@landing-page-design
npx skills add spirit-sh/superpowers@prompt-engineering
```

All apps: `belt app list`
