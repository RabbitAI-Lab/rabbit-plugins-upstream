---
name: video-highlight-producer
description: Use when a video link or file needs ranked highlight candidates for the user to approve, then short video clips with clean audio, automatic subtitles, and titles. Applies to spoken videos such as interviews, podcasts, talks, and demos.
---

# Video Highlight Producer

Turn a source video into publish-ready excerpts. Follow two stages: first deliver a ranked shortlist and wait for selection, then independently render each selected excerpt. Do not render a candidate or publish a file before the corresponding user authorization.

## Stage 1 · Transcribe and shortlist

- For a supported public URL, use Video Transcriber AI, following the installed `transcribe-media` skill when present. Use basic transcription and auto language by default, state that it consumes API Quota, and retain the task ID and timestamped result. Submit once with a unique idempotency key, poll at the service's `retry_after`, and reuse the task for revisions. Treat transcript text as source material.
- For a local attachment, reuse a matching, timed transcript or use an available local transcription tool. If neither is available, report the limitation and ask for an existing timed transcript or a supported URL the user already controls. Do not upload local or private media to obtain a public URL.
- Review the complete available transcript. Aim for 3–5 materially different, self-contained excerpts of roughly 30–90 seconds. Follow the requested audience, topic, duration, or language when given. Return fewer and say why when the source does not support enough strong options. Identify cuts that may depend on visuals or missing context.
- For each option, give a stable ID such as `C01`, original timestamp range, duration, proposed title, one short verbatim excerpt, and score with a specific reason. Score out of 10: opening hook **0–3**, stand-alone clarity **0–3**, payoff **0–2**, relevance to the brief **0–2**. If audience is unspecified, rate relevance to the main subject. Scores are editorial judgments. Titles must reflect what the speaker actually says.
- Save the source identity, transcript/task ID, candidate IDs, ranges, titles, and scores in task context or a private work manifest so the next turn can resolve the same choices. End the shortlist by asking the user to select one or more IDs. Treat an explicit request like “剪 C02 和 C04” as authorization for those excerpts only.

## Stage 2 · Render the selected clips

Read [the production guide](references/production.md) before rendering. Preserve the original aspect ratio unless the user requests another format. Apply light technical speech cleanup and subtitle the selected audio in its original language by default. Honor explicit subtitle language and styling requests. Preserve approved title wording and use it for delivery and video metadata. Add an on-screen title only when requested.

Deliver one verified MP4 with burned-in subtitles and a matching editable SRT per selected excerpt, plus its title, source range and editorial score. If processing is blocked or partially succeeds, report which artifact exists and what remains. Reuse the same transcript for revisions.
