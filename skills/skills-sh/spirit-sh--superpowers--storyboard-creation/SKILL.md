---
name: storyboard-creation
description: "Plan film and video storyboards with shot vocabulary, continuity rules and panel layout. Covers shot types, camera angles, movement, the 180-degree rule, annotation format. Use for: video planning, film pre-production, ad storyboards, music video planning, animation. Triggers: storyboard, storyboarding, shot list, film planning, video planning, pre production, shot composition, camera angles, scene planning, visual script, animatic, storyboard panels, video storyboard"
allowed-tools: Bash(belt *)
---

> Install the belt CLI skill: `npx skills add belt-sh/cli`

# Storyboard Creation

Write a shot list, generate storyboard panels with image apps on [inference.sh](https://inference.sh), and assemble them into a board.

## Requirements

- belt CLI. Install: https://raw.githubusercontent.com/spirit-sh/superpowers/refs/heads/main/cli-install.md
- Logged in: `belt login`.

## Rules

1. 180-degree rule: keep the camera on one side of the axis between two characters. Cross only on purpose, with a neutral shot between or a visible camera move.
2. Match on action: when you cut between two angles of one action, continue the action from the same point.
3. Eyeline match: after a character looks at something, show that thing from about their point of view.
4. Screen direction: keep the direction of movement between shots. A reversed direction means the character turned.
5. Start each scene with a WS or EWS.
6. Vary shot types (CU, MS, WS). Use 5-8 shots per scene.
7. Use the same style suffix (lens, color grade, lighting) and the same aspect ratio for all panels.
8. For the same characters across panels, use FLUX LoRA.
9. Annotate every panel with shot type, movement and action.
10. Generate more panels than needed. Keep the best. If a panel does not match the style, change the prompt and regenerate.

## Procedure

1. Log in: `belt login`
2. Write the shot list:
   ```
   SCENE 1 - OFFICE, DAY

   1.1  WS  - Establishing shot of office building exterior, morning
   1.2  MS  - Sarah walks through office, carrying coffee
   1.3  CU  - Sarah's face, notices something on her desk
   1.4  ECU - An envelope on the desk, unfamiliar handwriting
   1.5  MS  - Sarah picks up envelope, opens it
   1.6  CU  - Sarah's eyes widen as she reads
   1.7  ECU - Key phrase on the letter (insert text)
   ```
3. Generate the panels with one style suffix:
   ```bash
   STYLE="cinematic film still, slightly desaturated, warm color grade, 35mm lens, shallow depth of field"

   belt app run falai/flux-dev-lora --input "{\"prompt\": \"wide shot of a glass office building exterior, golden morning light, people entering, $STYLE\", \"width\": 1248, \"height\": 832}" --no-wait
   belt app run falai/flux-dev-lora --input "{\"prompt\": \"medium shot of a woman walking through an open office with a coffee cup, morning window light, $STYLE\", \"width\": 1248, \"height\": 832}" --no-wait
   belt app run falai/flux-dev-lora --input "{\"prompt\": \"close-up of a woman looking down at her desk, curious, soft office light, $STYLE\", \"width\": 1248, \"height\": 832}" --no-wait
   ```
4. Stitch panels into rows. Each call takes 2 images. Chain calls for more:
   ```bash
   belt app run infsh/stitch-images --input '{"image1": "panel_1_1.png", "image2": "panel_1_2.png", "orientation": "horizontal"}'
   belt app run infsh/stitch-images --input '{"image1": "panel_1_1-2.png", "image2": "panel_1_3.png", "orientation": "horizontal"}'
   ```
5. Stitch rows vertically into a page:
   ```bash
   belt app run infsh/stitch-images --input '{"image1": "row1.png", "image2": "row2.png", "orientation": "vertical"}'
   ```
6. Annotate each panel (format below). Draw arrows on panels to show camera movement.

### Shot prompt examples

All use `belt app run falai/flux-dev-lora` with `"width": 1248, "height": 832`.

| Shot | Prompt |
|---|---|
| Establishing | storyboard panel, wide establishing shot of a city skyline at sunset, cinematic composition, slightly desaturated, film still style, 16:9 aspect ratio |
| CU, emotion | close-up of a worried woman, soft dramatic light from the left, shallow depth of field, cinematic film still, slightly desaturated |
| MS, dialogue | medium shot of two people talking at a cafe table, warm afternoon window light, cinematic film still, 35mm lens look |
| WS, establishing | wide shot of a futuristic lab, dramatic overhead light, long glass corridor, sci-fi atmosphere, anamorphic lens style |

## Reference

### Shot types

| Code | Name | Framing | Use for |
|---|---|---|---|
| ECU | Extreme Close-Up | Eyes only, a detail | Intense emotion, reveal a detail |
| CU | Close-Up | Face fills frame | Emotion, reaction, dialogue |
| MCU | Medium Close-Up | Head and shoulders | Interviews, conversations |
| MS | Medium Shot | Waist up | General dialogue, action |
| MLS | Medium Long Shot | Knees up | Walking, casual interaction |
| LS | Long Shot | Full body | Character in environment |
| WS | Wide Shot | Environment dominant | Establish location, scale |
| EWS | Extreme Wide Shot | Vast landscape | Epic scope, isolation, transitions |

### Camera angles

| Angle | Effect | Use for |
|---|---|---|
| Eye level | Neutral | Default |
| High angle | Subject looks small, vulnerable | Weakness, overview |
| Low angle | Subject looks powerful | Authority, heroism, threat |
| Bird's eye | Overview from above | Maps, geography |
| Worm's eye | Extreme power, awe | Architecture, towering figures |
| Dutch angle | Unease | Tension, madness, action |
| Over-the-shoulder (OTS) | Viewer stands with the character | Conversations, POV |

### Camera movement

| Movement | Action | Emotion |
|---|---|---|
| Pan | Rotates horizontally on a tripod | Scan, follow, reveal |
| Tilt | Rotates vertically on a tripod | Height, power |
| Dolly | Moves toward or away from subject | Intimacy (in), distance (out) |
| Truck | Moves sideways | Follow alongside, reveal |
| Crane/Jib | Moves up or down | Large reveals, transitions |
| Zoom | Focal length changes, camera stays | Focus shift, emphasis |
| Steadicam/Gimbal | Smooth handheld tracking | Immersion, follow action |
| Handheld | Intentional shake | Urgency, documentary, chaos |
| Static | No movement | Stability, observation, tension |

### Continuity examples

```
Match on action:
Panel A: Hand reaches for door handle (medium shot)
Panel B: Hand grabs door handle (close-up)

Eyeline match:
Panel A: Character looks up and to the right
Panel B: The object they see, framed from slightly below-left
```

### Panel layouts

| Layout | Panels per page | Use for |
|---|---|---|
| 2x3 | 6 | Detailed scenes, dialogue |
| 3x3 | 9 | Action sequences, montages |
| 2x2 | 4 | Key moments, presentations |
| Single | 1 | Hero shots, critical moments |

### Panel annotation

```
SCENE 3 - SHOT 2
[generated image]
Shot: MS, eye level
Movement: Slow dolly in
Duration: 4 sec
Action: Sarah opens the letter
Dialogue: "This changes everything"
SFX: Paper rustling, clock ticking
Music: Tension builds
```

## Errors

| Symptom | Cause | Action |
|---|---|---|
| Viewer loses spatial sense | 180-degree line crossed | Stay on one side or add a neutral shot |
| Board looks flat, no rhythm | One shot type | Vary CU, MS, WS |
| Viewer does not know the location | No establishing shot | Start with WS or EWS |
| Pacing drags | Too many shots | 5-8 shots per scene |
| Panels look like different projects | Style differs | Same style suffix |
| Panels are ambiguous | No annotations | Note shot type, movement, action |

## Related skills

```bash
npx skills add spirit-sh/superpowers@ai-image-generation
npx skills add spirit-sh/superpowers@ai-video-generation
npx skills add spirit-sh/superpowers@video-prompting-guide
npx skills add spirit-sh/superpowers@prompt-engineering
```

List all apps: `belt app list`
