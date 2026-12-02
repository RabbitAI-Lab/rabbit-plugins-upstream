# HeyGen access policy

An access policy limits which endpoints HeyGen connections may call through Maton. Change it only when the user asks; see the Connections section of SKILL.md. Also at https://docs.maton.ai/heygen#permissions.

## Read-only access policy

The rules the Maton console saves when the user picks **Read** for HeyGen: its 98 read-only endpoints. Endpoints Maton has found to return credentials, start jobs, or spend credits are left out; a few reads that can change state or return a secret depending on their parameters stay in, and their descriptions say how. Save them as `policy.json` and pass `--access-policy-file policy.json` to `maton connection create` or `maton connection update`; trim or extend them when the user wants narrower or wider access.

```bash
maton connection create heygen --access-policy-file policy.json
maton connection update {connection_id} --access-policy-file policy.json
```

```json
{
  "allow": [
    {"method": "GET", "path": "v3/api_keys/self"},
    {"method": "GET", "path": "v3/requests"},
    {"method": "GET", "path": "v3/usage"},
    {"method": "GET", "path": "v3/usage/errors"},
    {"method": "GET", "path": "v3/usage/jobs"},
    {"method": "GET", "path": "v3/users/me"},
    {"method": "GET", "path": "v3/assets"},
    {"method": "GET", "path": "v3/assets/search"},
    {"method": "GET", "path": "v3/assets/{id}"},
    {"method": "GET", "path": "v3/assets/{id}/parts"},
    {"method": "GET", "path": "v3/folders/{id}"},
    {"method": "GET", "path": "v3/audio/music/{id}"},
    {"method": "GET", "path": "v3/audio/sounds"},
    {"method": "GET", "path": "v3/audio/stems/{id}"},
    {"method": "GET", "path": "v3/audio/transcriptions/{id}"},
    {"method": "GET", "path": "v3/audit-logs"},
    {"method": "GET", "path": "v3/avatars"},
    {"method": "GET", "path": "v3/avatars/look-templates"},
    {"method": "GET", "path": "v3/avatars/looks"},
    {"method": "GET", "path": "v3/avatars/looks/{id}"},
    {"method": "GET", "path": "v3/avatars/{id}"},
    {"method": "GET", "path": "v3/assets/batches/{id}"},
    {"method": "GET", "path": "v3/assets/statuses"},
    {"method": "GET", "path": "v3/lipsyncs/batches/{id}"},
    {"method": "GET", "path": "v3/lipsyncs/statuses"},
    {"method": "GET", "path": "v3/video-translations/batches/{id}"},
    {"method": "GET", "path": "v3/video-translations/statuses"},
    {"method": "GET", "path": "v3/videos/batches/{id}"},
    {"method": "GET", "path": "v3/videos/statuses"},
    {"method": "GET", "path": "v3/brand-glossaries"},
    {"method": "GET", "path": "v3/brand-glossaries/{id}"},
    {"method": "GET", "path": "v3/brand-kits"},
    {"method": "GET", "path": "v3/brand-kits/{id}"},
    {"method": "GET", "path": "v3/custom-agents"},
    {"method": "GET", "path": "v3/custom-agents/videos/{id}"},
    {"method": "GET", "path": "v3/custom-agents/{id}"},
    {"method": "GET", "path": "v3/hyperframes/renders"},
    {"method": "GET", "path": "v3/hyperframes/renders/{id}"},
    {"method": "GET", "path": "v3/hyperframes/results/speech/{id}/file"},
    {"method": "GET", "path": "v3/images/{id}"},
    {"method": "GET", "path": "v3/models/images/{id}"},
    {"method": "GET", "path": "v3/image-upscales/{id}"},
    {"method": "GET", "path": "v3/podcasts"},
    {"method": "GET", "path": "v3/podcasts/{id}"},
    {"method": "GET", "path": "v3/templates"},
    {"method": "GET", "path": "v3/templates/{id}"},
    {"method": "GET", "path": "v1/user/me"},
    {"method": "GET", "path": "v3/models/videos/{id}"},
    {"method": "GET", "path": "v3/videos"},
    {"method": "GET", "path": "v3/videos/voice-capabilities"},
    {"method": "GET", "path": "v3/videos/{id}"},
    {"method": "GET", "path": "v3/videos/{id}/scenes"},
    {"method": "GET", "path": "v3/video-agents"},
    {"method": "GET", "path": "v3/video-agents/styles"},
    {"method": "GET", "path": "v3/video-agents/{id}"},
    {"method": "GET", "path": "v3/video-agents/{id}/resources/{id}"},
    {"method": "GET", "path": "v3/video-agents/{id}/videos"},
    {"method": "GET", "path": "v3/ai-clipping"},
    {"method": "GET", "path": "v3/ai-clipping/{id}"},
    {"method": "GET", "path": "v3/background-removals"},
    {"method": "GET", "path": "v3/background-removals/{id}"},
    {"method": "GET", "path": "v3/filler-word-removals/{id}"},
    {"method": "GET", "path": "v3/lipsyncs"},
    {"method": "GET", "path": "v3/lipsyncs/{id}"},
    {"method": "GET", "path": "v3/video-analyses/{id}"},
    {"method": "GET", "path": "v3/video-translations"},
    {"method": "GET", "path": "v3/video-translations/languages"},
    {"method": "GET", "path": "v3/video-translations/proofreads"},
    {"method": "GET", "path": "v3/video-translations/proofreads/{id}"},
    {"method": "GET", "path": "v3/video-translations/proofreads/{id}/srt"},
    {"method": "GET", "path": "v3/video-translations/{id}"},
    {"method": "GET", "path": "v3/video-generations/{id}"},
    {"method": "GET", "path": "v3/video-quality/comparisons/batches/{id}"},
    {"method": "GET", "path": "v3/video-quality/comparisons/{id}"},
    {"method": "GET", "path": "v2/video_translate/caption"},
    {"method": "GET", "path": "v2/video_translate/target_languages"},
    {"method": "GET", "path": "v3/video-upscales/{id}"},
    {"method": "GET", "path": "v2/videos"},
    {"method": "GET", "path": "v2/videos/{id}"},
    {"method": "GET", "path": "v3/models/audio/voices"},
    {"method": "GET", "path": "v3/models/audio/voices/languages"},
    {"method": "GET", "path": "v3/models/audio/voices/{id}"},
    {"method": "GET", "path": "v1/audio/voices"},
    {"method": "GET", "path": "v3/voices"},
    {"method": "GET", "path": "v3/voices/{id}"},
    {"method": "GET", "path": "v3/webhooks/deliveries"},
    {"method": "GET", "path": "v3/webhooks/event-types"},
    {"method": "GET", "path": "v3/webhooks/events"},
    {"method": "GET", "path": "v1/workflows"},
    {"method": "GET", "path": "v1/workflows/executions/{id}"},
    {"method": "GET", "path": "v3/workflow-runs"},
    {"method": "GET", "path": "v3/workflow-runs/{id}"},
    {"method": "GET", "path": "v3/workflow-runs/{id}/nodes"},
    {"method": "GET", "path": "v3/workflows"},
    {"method": "GET", "path": "v3/workflows/node-types"},
    {"method": "GET", "path": "v3/workflows/{id}"},
    {"method": "GET", "path": "v3/workflows/{id}/versions"},
    {"method": "GET", "path": "v3/workflows/{id}/versions/{id}"}
  ],
  "deny": []
}
```

## Endpoints

The read endpoints in this policy are listed with descriptions at https://docs.maton.ai/heygen#permissions. To narrow or widen access, change the rules above; a path is relative to the app, and `{id}` matches one path segment.
