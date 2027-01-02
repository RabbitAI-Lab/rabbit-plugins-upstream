---
name: prompt-engineering
description: "Write prompts for LLMs, image apps and video apps, and run them with the belt CLI. Techniques: chain-of-thought, few-shot, system prompts, negative prompts. Apps: Claude, GPT, Gemini, FLUX, Qwen-Image, Veo. Use for: better AI outputs, consistent results, complex tasks, optimization. Triggers: prompt engineering, how to prompt, better prompts, prompt tips, prompting guide, llm prompting, image prompt, ai prompting, prompt optimization, prompt template, prompt structure, effective prompts, prompt techniques"
allowed-tools: Bash(belt *)
---

> Install the belt CLI skill: `npx skills add belt-sh/cli`

# Prompt Engineering

Structure prompts for LLM, image and video apps on inference.sh.

## Requirements

- belt CLI. Install: https://raw.githubusercontent.com/spirit-sh/superpowers/refs/heads/main/cli-install.md
- Logged in: `belt login`.

## Rules

| Mistake | Result | Fix |
|---|---|---|
| Vague prompt | Unpredictable output | Add specifics |
| Too long | App loses focus | Keep the key information |
| Contradictions | App is confused | Remove them |
| No output format | Inconsistent output | State the format |
| No examples | Unclear expectations | Add few-shot examples |

## Procedure

### LLM prompts
1. Build the prompt: `[Role/Context] + [Task] + [Constraints] + [Output Format]`.
2. Run it. LLM apps take `text` and optional `system_prompt`:
   ```bash
   belt app run anthropic/claude-sonnet-5-5 --input '{
     "system_prompt": "You are a careful coding assistant. Comment all code. If unsure, say so instead of guessing.",
     "text": "Write a Python function that validates email addresses with a regex."
   }'
   ```
3. Apply the techniques that fit the task:
   | Technique | How | Example text |
   |---|---|---|
   | Role | Name the expert and experience | "You are a data scientist with 15 years of ML experience. Explain gradient descent to a beginner with simple analogies." |
   | Task clarity | State expected vs actual behavior, give the code, ask for the fix | "Debug this function. It should return the sum of even numbers but returns 0 for all inputs: [code]. Identify the bug and give corrected code." |
   | Chain-of-thought | Ask for steps before the answer | "Apples cost $2, oranges $3. Someone buys 5 fruits for $12. How many of each? Think step by step before the final answer." |
   | Few-shot | Give input/output pairs, then the new input | "Input: gonna send u the report tmrw / Output: I will send you the report tomorrow. ... Now convert: Input: hey can we push the deadline back a bit?" |
   | Output format | Name fields, types and ranges; forbid extra text | "Return a JSON array of objects with \"text\", \"sentiment\" (positive/negative/neutral), \"confidence\" (0-1). Return only valid JSON." |
   | Constraints | Exact counts and limits | "Summarize in exactly 3 bullet points, each under 20 words. Only actionable insights, no background." |
   | Structured extraction | Give the schema | "Extract to JSON with schema {person, title, company, event, amount, investor}: [text]" |
4. For multi-step reasoning, split into runs and feed each output into the next: analyze (list causes of a 70% cart abandonment rate), then prioritize ("rank [previous output] by impact and ease of fixing, as a priority matrix"), then plan ("A/B tests for the top 3 causes").

### Image prompts
1. Build the prompt: `[Subject] + [Style] + [Composition] + [Lighting] + [Technical]`.
2. Describe the subject in detail. Not "a cat", but:
   ```bash
   belt app run pruna/flux-dev --input '{"prompt": "A fluffy orange tabby cat with green eyes, sitting on a vintage leather armchair"}'
   ```
3. Add style ("shot on Kodak Portra 400 film, soft natural lighting, shallow depth of field, analog photography aesthetic") and composition ("wide establishing shot, rule of thirds, neon signs in foreground, skyscrapers in background").
4. Quality keywords: photorealistic, 8K, ultra detailed, sharp focus, professional, masterpiece, high quality, best quality, intricate details.
5. FLUX has no negative prompt input. Describe what you want. For negative prompts, use Qwen-Image:
   ```bash
   belt app run alibaba/qwen-image-2 --input '{
     "prompt": "Professional headshot portrait, clean background",
     "negative_prompt": "blurry, distorted, extra limbs, watermark, text, low quality, cartoon, anime"
   }'
   ```
6. Iterate. Add one layer per run: subject ("A castle on a hill"), specifics ("A medieval stone castle on a grassy hill"), style ("dramatic sunset sky, fantasy art style, epic composition"), technical ("8K, highly detailed").

### Video prompts
1. Build the prompt: `[Shot Type] + [Subject] + [Action] + [Setting] + [Style]`.
2. Include camera movement and a clear action:
   ```bash
   belt app run google/veo-3-1-fast --input '{"prompt": "Slow tracking shot following a woman walking through a sunlit forest, golden hour lighting, shallow depth of field, cinematic, 4K"}'
   ```
3. Temporal keywords: slow motion, timelapse, real-time, smooth motion, continuous shot, quick cuts, frozen moment.

## Reference

### App notes

| App | Notes |
|---|---|
| Claude | Follows nuanced instructions and complex constraints. Responds to role prompts. Prefers explicit output formats. |
| GPT | Strong at code. Works well with examples and structured output. Responds to "let's think step by step". |
| FLUX | Needs detailed subjects. Style references and lighting keywords matter. No negative prompt input. |
| Veo | Needs camera movement keywords, cinematic language, action descriptions and temporal context. |

### Templates

Code review:
```
Review this [language] code for:
1. Bugs and logic errors
2. Security vulnerabilities
3. Performance issues
4. Code style/best practices

Code:
[code]

For each issue found, provide:
- Line number
- Issue description
- Severity (high/medium/low)
- Suggested fix
```

Content writing:
```
Write a [content type] about [topic].
Audience: [target audience]
Tone: [formal/casual/professional]
Length: [word count]
Key points to cover: [point 1], [point 2], [point 3]
Include: [specific elements]
Avoid: [things to exclude]
```

Image:
```
[Subject with details], [setting/background], [lighting type],
[art style or photography style], [composition], [quality keywords]
```

List all apps: `belt app list`.

## Related skills

```bash
npx skills add spirit-sh/superpowers@video-prompt-guide
npx skills add spirit-sh/superpowers@llm-model-guide
npx skills add spirit-sh/superpowers@ai-image-generator
npx skills add spirit-sh/superpowers@inference-cli
```
