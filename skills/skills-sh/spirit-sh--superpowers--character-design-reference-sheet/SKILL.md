---
name: character-design-reference-sheet
description: "Keep one character consistent across AI-generated images with reference sheets, description anchors and LoRA, using the inference.sh belt CLI. Covers turnaround views, expression sheets, color palettes and style consistency. Use for: character design, game art, illustration, animation, comics, visual novels. Triggers: character design, character sheet, character consistency, character reference, turnaround sheet, expression sheet, character art, consistent character, character concept, reference sheet, character creation, oc design, character bible"
allowed-tools: Bash(belt *)
---

> Install the belt CLI skill: `npx skills add belt-sh/cli`

# Character Design Sheet

Generate reference sheets on [inference.sh](https://inference.sh) that keep one character the same across many images.

## Requirements

- belt CLI. Install: https://raw.githubusercontent.com/spirit-sh/superpowers/refs/heads/main/cli-install.md
- Logged in: `belt login`.

## Rules

1. The same prompt gives a different character each time. Use a technique from the consistency table.
2. Write a description anchor of 50+ words. Paste the exact block into every prompt. Change only action, pose or scene.
3. Keep the prompt structure the same for all images.
4. Record exact hex codes for every color.
5. State age exactly ("mid-twenties", not "young"). Put eye color early in the prompt.
6. If the project needs 10+ images, train a LoRA.

## Procedure

1. Write the anchor from the template. Example:
   ```
   young woman in her mid-twenties with short asymmetric auburn red hair
   swept to the right side, bright emerald green eyes, light warm skin
   with a small beauty mark below her left eye, wearing a fitted navy
   blue bomber jacket with silver zipper over a white crew-neck t-shirt,
   dark slate slim jeans, and bright red canvas sneakers, small silver
   stud earrings
   ```
2. Generate the turnaround: front, 3/4, side, back. Use 768 x 1024. Run views in parallel with `--no-wait`:
   ```bash
   belt app run falai/flux-dev-lora --input '{
     "prompt": "character design, front view, young woman with short asymmetric red hair, bright green eyes, wearing navy blue bomber jacket over white graphic tee, dark jeans, red sneakers, standing in neutral pose, full body, clean white background, concept art, sharp details",
     "width": 768,
     "height": 1024
   }' --no-wait
   ```
   For the other views, replace "front view" with "three-quarter view", "side profile view" or "back view". Omit eye color in the back view.
3. Stitch views with `infsh/stitch-images`. Each call takes two images. Repeat the call to add views:
   ```bash
   belt app run infsh/stitch-images --input '{
     "image1": "front.png",
     "image2": "three-quarter.png",
     "orientation": "horizontal"
   }'
   ```
4. Generate the expression sheet at 512 x 512. Min 6 expressions: neutral, happy, angry, sad, surprised, thinking.
   ```bash
   belt app run falai/flux-dev-lora --input '{
     "prompt": "character portrait, close-up face, young woman with short red hair and green eyes, neutral calm expression, clean white background, concept art, consistent character design",
     "width": 512,
     "height": 512
   }' --no-wait
   ```
   Replace the expression phrase per image, for example "warm genuine smile, happy expression" or "furrowed brows, angry determined expression".
5. Optional: generate an outfit sheet and a color palette sheet (Reference).
6. Write the character bible (Reference).
7. If you have a trained LoRA, pass it in `loras`:
   ```bash
   belt app run falai/flux-dev-lora --input '{
     "prompt": "maya_chen character, sitting at a cafe reading a book, warm afternoon light, candid photography style",
     "loras": [{"path": "path/to/maya-chen-lora.safetensors", "scale": 0.8}]
   }'
   ```

## Reference

### Consistency techniques (most effective first)
| Technique | Consistency | Effort | Use for |
|---|---|---|---|
| FLUX LoRA trained on the character | Very high | High (needs training data) | Long projects, many images |
| Description anchor | Medium-high | Low | Short projects, few images |
| Same seed + similar prompt | Medium | Low | Variations of one pose |
| Image-to-image refinement | Medium | Medium | Refining existing images |
| Reference image in prompt | Varies | Low | Apps that support it |

### Anchor template
```
[age] [gender] with [hair: color, length, style], [eye color] eyes,
[skin tone], [facial features: any distinctive marks],
wearing [top: specific color and style], [bottom: specific color and style],
[shoes: specific color and style], [accessories: specific items]
```

### LoRA training
- Use 10-20 reference images in one consistent style.
- Train on a trigger word, for example `maya_chen`.
- Use scale 0.7-0.9. Lower scale gives more prompt freedom. Higher scale gives stricter matching.

### Outfit sheet
| Outfit | Items |
|---|---|
| Casual | Bomber jacket, t-shirt, jeans |
| Work | Blazer, button-down, slacks |
| Athletic | Sports bra, leggings, running shoes |
| Formal | Evening dress, heels |

### Color palette example (Maya Chen)
| Part | Hex |
|---|---|
| Skin | `#F5D0A9` warm beige |
| Hair | `#C0392B` auburn red |
| Eyes | `#27AE60` emerald green |
| Jacket | `#2C3E50` navy blue |
| T-shirt | `#ECF0F1` off-white |
| Jeans | `#34495E` dark slate |
| Shoes | `#E74C3C` bright red |

### Proportions
| Style | Head-to-body | Use for |
|---|---|---|
| Realistic | 7.5 : 1 | Film, photorealistic |
| Heroic | 8 : 1 | Superheroes, action |
| Anime/Manga | 5-6 : 1 | Japanese animation |
| Stylized | 4-5 : 1 | Western animation |
| Chibi/Super-deformed | 2-3 : 1 | Cute, comedic, mascots |

Put the style in the prompt: "realistic proportions", "anime style proportions" or "chibi proportions".

### Character bible sections
1. Visual Description: the full anchor, used in all prompts.
2. Color Palette: skin, hair, eyes, primary outfit, accent (hex).
3. Personality Notes: for expression and pose choices (for example default expression, gestures).
4. Style Keywords: for example "concept art, clean lines, sharp details".
5. LoRA (if trained): path (for example `./loras/maya-chen-v2.safetensors`), trigger, recommended scale (0.8).

## Errors

| Symptom | Cause | Action |
|---|---|---|
| Hair color drifts | "red hair" is read differently each time | Name the shade: "auburn red #C0392B" |
| Eye color changes | Low priority in generation | Put eye color early in the prompt |
| Outfit changes | App invents details | Describe every clothing item |
| Age shifts | Vague age | Use "mid-twenties" |
| Face structure changes | Each generation makes a new face | Use LoRA or the same seed |
| Proportions shift | Style is read differently | Specify "7.5 head proportions" |
| Character cannot be used in new scenes | Only one view exists | Make the full turnaround |

## Related skills

```bash
npx skills add spirit-sh/superpowers@ai-image-generation
npx skills add spirit-sh/superpowers@flux-image
npx skills add spirit-sh/superpowers@prompt-engineering
```

List all apps: `belt app list`
