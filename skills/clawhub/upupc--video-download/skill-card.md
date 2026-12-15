## Description:

Download videos from 1800+ websites and generate subtitles using Faster Whisper AI.

This skill is ready for commercial/non-commercial use.

## Publisher:

[upupc](https://clawhub.ai/user/upupc)

### License/Terms of Use:


## Use Case:

External users and developers use this skill to download videos from supported sites, extract audio, and create subtitles or transcripts with Faster Whisper.

### Deployment Geography for Use:

Global

## Known Risks and Mitigations:

Risk: Authenticated downloads can use raw Cookie headers, browser cookies, or cookie files with unrestricted URLs.

Mitigation: Use an isolated environment, prefer narrowly scoped cookie files, avoid raw Cookie headers when possible, and only use authentication data with trusted URLs.

Risk: Subtitle-only mode may fall back to full video download and transcription when subtitles are unavailable.

Mitigation: Confirm expected behavior before processing sensitive or large videos, and review output folders after each run.

## Reference(s):

- [ClawHub skill page](https://clawhub.ai/upupc/skills/video-download)
- [Project homepage](https://github.com/upupc/video-download)
- [yt-dlp supported extractors](https://github.com/yt-dlp/yt-dlp/blob/master/supportedsites.md)
- [Supported sites](references/supportedsites.md)

## Skill Output:

**Output Type(s):** [Files, Text, JSON, Shell commands]

**Output Format:** [Downloaded media files, WAV audio, subtitle or transcript files, and JSON-style status output]

**Output Parameters:** [1D]

**Other Properties Related to Output:** [Creates per-video folders; subtitle output may be txt, srt, vtt, or json.]

## Skill Version(s):

0.1.6 (source: server release metadata)

## Ethical Considerations:

Users should evaluate whether this skill is appropriate for their environment, review any generated or modified files before relying on them, and apply their organization's safety, security, and compliance requirements before deployment.
