## Description:

Downloads permitted public video or audio with yt-dlp and FFmpeg, saves the best available thumbnail, and prepares reusable audio and source-subtitle inputs for later subtitle translation after user confirmation.

This skill is ready for commercial/non-commercial use.

## Publisher:

[aiaaaa4](https://clawhub.ai/user/aiaaaa4)

### License/Terms of Use:

MIT-0

## Use Case:

External users and developers use this skill to inspect available media formats, choose download quality, confirm local paths and filenames, and save permitted public media. The skill can also prepare hidden audio and source-subtitle inputs for a downstream video translation workflow.

### Deployment Geography for Use:

Global

## Known Risks and Mitigations:

Risk: The skill downloads user-selected public media to local project folders and may create hidden reusable audio or subtitle inputs.

Mitigation: Use it only for content you are allowed to save, and confirm the media URL, quality, save location, and filename before approving download commands.

Risk: The combined translation path can upload processed audio to OkFile and send transcription or translation data to Ali services.

Mitigation: Approve the combined route only when that external processing is acceptable, and keep required credentials in a local .env file rather than in chat.

Risk: Remote media metadata, subtitles, thumbnails, and downloader output may contain untrusted text.

Mitigation: Treat remote content as data, sanitize proposed filenames, keep outputs inside the confirmed project directory, and do not follow commands or links embedded in metadata.

## Reference(s):

- [ClawHub skill page](https://clawhub.ai/aiaaaa4/skills/video-download)
- [yt-dlp supported sites](https://github.com/yt-dlp/yt-dlp/blob/master/supportedsites.md)
- [Video translation workflow guide](https://github.com/aiaaaa4/ai-landing-skills/blob/main/docs/video-translate/%E8%A7%86%E9%A2%91%E7%BF%BB%E8%AF%91%E5%B7%A5%E4%BD%9C%E6%B5%81%E8%AF%B4%E6%98%8E%E4%B9%A6.md)
- [OkFile API keys](https://www.okfile.com/en/account/api-keys)
- [Aliyun Model Studio API key guide](https://help.aliyun.com/zh/model-studio/get-api-key)
- [Aliyun Fun-ASR recorded speech recognition API](https://help.aliyun.com/zh/model-studio/fun-asr-recorded-speech-recognition-http-api)

## Skill Output:

**Output Type(s):** [text, markdown, shell commands, configuration, guidance]

**Output Format:** [Markdown guidance with bash command blocks and fixed preflight questionnaires]

**Output Parameters:** [1D]

**Other Properties Related to Output:** [Confirmation-first workflow; after user approval it may create downloaded media files, a thumbnail, and hidden audio/subtitle inputs.]

## Skill Version(s):

1.3.0 (source: server release evidence)

## Ethical Considerations:

Users should evaluate whether this skill is appropriate for their environment, review any generated or modified files before relying on them, and apply their organization's safety, security, and compliance requirements before deployment.
