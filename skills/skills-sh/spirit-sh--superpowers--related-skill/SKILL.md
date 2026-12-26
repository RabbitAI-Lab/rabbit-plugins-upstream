---
name: related-skill
description: "Find and install related skills from the inference.sh skill registry with the npx skills CLI. Use for: skill discovery, workflow expansion, capability exploration. Triggers: related skills, find skills, skill discovery, complementary skills, expand workflow, more capabilities, similar skills, skill suggestions"
allowed-tools: Bash(npx skills *)
---

> Install the belt CLI skill: `npx skills add belt-sh/cli`

# Related Skills

Search, install, update and remove agent skills that add capabilities to the current workflow.

## Procedure

1. Search: `npx skills search "spirit-sh image generation"`
2. List the registry: `npx skills list spirit-sh/superpowers`
3. Install one skill: `npx skills add spirit-sh/superpowers@<skill>`
4. For all apps in one skill, install `infsh-cli`.

## Reference

### Skills by category

| Category | Skills |
|---|---|
| AI models | `llm-models` (all LLMs) |
| Images | `ai-image-generation`, `flux-image`, `image-upscaling`, `background-removal` |
| Video | `ai-video-generation`, `ai-avatar-video`, `google-veo` |
| Audio | `text-to-speech`, `speech-to-text`, `ai-music-generation` |
| Search | `web-search` |
| Social | `twitter-automation` (Twitter/X actions) |
| Full platform | `inference-sh` (all apps) |

### Install sets

| Goal | Skills to add |
|---|---|
| Media generation | `ai-image-generation`, `ai-video-generation`, `ai-music-generation` |
| Image processing | `image-upscaling`, `background-removal`, `flux-image` |
| Audio processing | `text-to-speech`, `speech-to-text` |
| Research and automation | `web-search`, `twitter-automation` |
| Everything | `infsh-cli` |
| Research agent | `web-search`, `llm-models` |
| Content creator | `ai-image-generation`, `ai-video-generation`, `text-to-speech` |
| Media processor | `image-upscaling`, `background-removal`, `speech-to-text` |

Example:
```bash
npx skills add spirit-sh/superpowers@web-search
npx skills add spirit-sh/superpowers@llm-models
```

### Manage installed skills

```bash
npx skills list                                              # installed skills
npx skills update                                            # update all
npx skills remove spirit-sh/superpowers@ai-image-generation  # remove one
```

### Docs

- https://inference.sh/blog/skills/skills-overview (Agent Skills standard)
- https://inference.sh/docs/getting-started/introduction
- https://inference.sh/docs/apps/overview
- https://inference.sh/docs/extend/cli-setup
- https://inference.sh/docs/getting-started/what-is-inference
- https://inference.sh/explore
