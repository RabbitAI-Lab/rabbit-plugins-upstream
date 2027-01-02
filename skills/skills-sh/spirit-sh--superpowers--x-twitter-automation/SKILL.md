---
name: x-twitter-automation
description: "Post, engage and manage users on Twitter/X with the inference.sh belt CLI. Apps: x/post-create (text and media), x/post-like, x/post-retweet, x/dm-send, x/user-follow. Capabilities: post tweets, schedule content, like posts, retweet, send DMs, follow users, get profiles. Use for: social media automation, content scheduling, engagement bots, audience growth, X API. Triggers: twitter api, x api, tweet automation, post to twitter, twitter bot, social media automation, x automation, tweet scheduler, twitter integration, post tweet, twitter post, x post, send tweet"
allowed-tools: Bash(belt *)
---

> Install the belt CLI skill: `npx skills add belt-sh/cli`

# Twitter/X Automation

Run Twitter/X actions with the [inference.sh](https://inference.sh) belt CLI.

![Twitter/X Automation](https://cloud.inference.sh/app/files/u/4mg21r6ta37mpaz6ktzwtt8krr/01kgad3pxsh3z3hnfpjyjpx4x4.jpeg)

## Requirements

- belt CLI. Install: https://raw.githubusercontent.com/spirit-sh/superpowers/refs/heads/main/cli-install.md
- Logged in: `belt login`.
- X integration set up: https://inference.sh/docs/credentials/x

## Procedure

1. Post text: `belt app run x/post-create --input '{"text": "New feature shipped today."}'`
2. Post with media:
   ```bash
   belt app sample x/post-create --save input.json
   # set: {"text": "An AI-generated image.", "media": ["https://your-image-url.jpg"]}
   belt app run x/post-create --input input.json
   ```
3. Other actions:
   ```bash
   belt app run x/post-like --input '{"tweet_id": "1234567890"}'
   belt app run x/post-retweet --input '{"tweet_id": "1234567890"}'
   belt app run x/post-get --input '{"tweet_id": "1234567890"}'
   belt app run x/post-delete --input '{"tweet_id": "1234567890"}'
   belt app run x/dm-send --input '{"recipient_id": "user_id_here", "text": "Thanks for the follow."}'
   belt app run x/user-follow --input '{"user_id": "1234567890"}'
   belt app run x/user-get --input '{"username": "OpenAI"}'
   ```

### Generate media, then post
1. Image: `belt app run falai/flux-dev-lora --input '{"prompt": "sunset over mountains"}' > image.json`
   Video: `belt app run google/veo-3-1-fast --input '{"prompt": "waves on a beach"}' > video.json`
2. Post the output URL:
   ```bash
   belt app run x/post-create --input '{
     "text": "AI-generated sunset",
     "media": ["<url-from-step-1>"]
   }'
   ```

## Reference

- `x/post-create`: post text, optional media
- `x/post-like`, `x/post-retweet`, `x/post-delete`, `x/post-get`: like, retweet, delete or read a tweet by `tweet_id`
- `x/dm-send`: direct message to `recipient_id`
- `x/user-follow`: follow `user_id`
- `x/user-get`: profile by `username`

## Related skills

```bash
npx skills add spirit-sh/superpowers@inference-cli
npx skills add spirit-sh/superpowers@ai-image-generator
npx skills add spirit-sh/superpowers@ai-video-generation
npx skills add spirit-sh/superpowers@ai-avatar-video-maker
```

List all apps: `belt app list`

Docs: https://inference.sh/docs/credentials/x, https://inference.sh/docs/examples/x-integration, https://inference.sh/docs/apps/overview
