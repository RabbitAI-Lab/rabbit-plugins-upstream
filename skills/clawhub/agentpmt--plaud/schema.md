# Plaud Schema

This generated reference belongs to the adjacent `SKILL.md`. Use it for exact action names, action slugs, parameter summaries, sample parameters, and generated JSON parameter schemas.

Product slug: `plaud`

x402 availability: not enabled for this product.

## `get_current_user`

Action slug: `get-current-user`

Price: `5` credits

Get current authenticated user info

Parameters:

This action does not require parameters.

Sample parameters:

```json
{}
```

Generated JSON parameter schema:

```json
{}
```

## `get_file`

Action slug: `get-file`

Price: `5` credits

Get the full record for a Plaud recording: metadata, the audio download URL, and an inventory of its transcript blocks and notes. This is the tool that returns audio — `presigned_url` is a signed link to the recording's audio file, valid 24h, and is how you download it or hand the user a download link. Call this whenever the user asks for the audio, the download link, or the recording file itself; use get_transcript or get_note to read transcript or note bodies instead. Audio downloads are disabled for private share links. Legacy reads work on Portal; identity serves them through V2 in shim mode or refuses them with replacement-tool guidance in reject mode.

Parameters:

| Parameter | Type | Required | Description |
|---|---|---|---|
| `file_id` | `string` | yes | The file ID to retrieve |

Sample parameters:

```json
{
  "file_id": "example file id"
}
```

Generated JSON parameter schema:

```json
{
  "file_id": {
    "description": "The file ID to retrieve",
    "minLength": 1,
    "type": "string"
  }
}
```

## `get_instructions`

Action slug: `get-instructions`

Price: `5` credits

Get tool instructions and available actions.

Parameters:

This action does not require parameters.

Sample parameters:

```json
{}
```

Generated JSON parameter schema:

```json
{}
```

## `get_note`

Action slug: `get-note`

Price: `5` credits

Fetch the notes currently exposed for a Plaud recording, resolving link-backed bodies. Preserves all returned notes (summary, template, saved answers or highlights when exposed). This is not a complete inventory of App tabs or versions. Empty content does not establish processing failure or that no note was generated; per-note read errors preserve other notes. Legacy reads work on Portal; identity serves them through V2 in shim mode or refuses them with replacement-tool guidance in reject mode.

Parameters:

| Parameter | Type | Required | Description |
|---|---|---|---|
| `cursor` | `value` | no | Continuation from the same selected note; a source update requires restarting. |
| `file_id` | `string` | yes | The file ID to retrieve notes for |
| `limit` | `value` | no | Text characters per page (default 4000), or array items (default 50, maximum 500). Requires note_index. |
| `note_index` | `value` | no | Zero-based index in the returned note_list; selects one note for bounded reading. |

Sample parameters:

```json
{
  "cursor": "example cursor",
  "file_id": "example file id",
  "limit": "example limit",
  "note_index": "example note index"
}
```

Generated JSON parameter schema:

```json
{
  "cursor": {
    "anyOf": [
      {
        "type": "string"
      },
      {
        "type": "null"
      }
    ],
    "description": "Continuation from the same selected note; a source update requires restarting."
  },
  "file_id": {
    "description": "The file ID to retrieve notes for",
    "minLength": 1,
    "type": "string"
  },
  "limit": {
    "anyOf": [
      {
        "maximum": 16000,
        "minimum": 1,
        "type": "integer"
      },
      {
        "type": "null"
      }
    ],
    "description": "Text characters per page (default 4000), or array items (default 50, maximum 500). Requires note_index."
  },
  "note_index": {
    "anyOf": [
      {
        "maximum": 9007199254740991,
        "minimum": 0,
        "type": "integer"
      },
      {
        "type": "null"
      }
    ],
    "description": "Zero-based index in the returned note_list; selects one note for bounded reading."
  }
}
```

## `get_transcript`

Action slug: `get-transcript`

Price: `5` credits

Fetch the timestamped transcript with speaker attribution for a Plaud recording. Defaults to the `transaction` block (real speaker names + timestamps), returned one page of utterances at a time to stay within client size limits — call again with the returned `next_cursor` to fetch the next page. Set `block` to `outline`, `transaction_polish`, or `mark_memo` (the moments the user flagged with the device's highlight button) to fetch those blocks instead. Legacy reads work on Portal; identity serves them through V2 in shim mode or refuses them with replacement-tool guidance in reject mode.

Parameters:

| Parameter | Type | Required | Description |
|---|---|---|---|
| `block` | `value` | no | Which source block to fetch: `transaction` (default; raw transcript, speaker + timestamps), `transaction_polish` (AI-cleaned transcript; same per-utterance shape, keeps speaker + timestamps), `outline`, or `mark_memo` (highlights: the moments flagged by pressing the button on the device during recording; present only when the button was pressed, and returned under `marks`). Accepted aliases: transcript/transcription for transaction, polished for transaction_polish, highlights for mark_memo. Pair `mark_memo` with a `transaction` call to map each flagged moment onto what was said there. |
| `cursor` | `value` | no | Opaque pagination cursor from a previous call's `next_cursor`. Omit to start from the first utterance. |
| `file_id` | `string` | yes | The file ID to retrieve transcript for |
| `limit` | `value` | no | Max items to return in this page (default 50). Only applies to list-shaped blocks. |

Sample parameters:

```json
{
  "block": "example block",
  "cursor": "example cursor",
  "file_id": "example file id",
  "limit": "example limit"
}
```

Generated JSON parameter schema:

```json
{
  "block": {
    "anyOf": [
      {
        "enum": [
          "transaction",
          "outline",
          "transaction_polish",
          "mark_memo",
          "transcript",
          "transcription",
          "polished",
          "highlights"
        ],
        "type": "string"
      },
      {
        "type": "null"
      }
    ],
    "description": "Which source block to fetch: `transaction` (default; raw transcript, speaker + timestamps), `transaction_polish` (AI-cleaned transcript; same per-utterance shape, keeps speaker + timestamps), `outline`, or `mark_memo` (highlights: the moments flagged by pressing the button on the device during recording; present only when the button was pressed, and returned under `marks`). Accepted aliases: transcript/transcription for transaction, polished for transaction_polish, highlights for mark_memo. Pair `mark_memo` with a `transaction` call to map each flagged moment onto what was said there."
  },
  "cursor": {
    "anyOf": [
      {
        "type": "string"
      },
      {
        "type": "null"
      }
    ],
    "description": "Opaque pagination cursor from a previous call's `next_cursor`. Omit to start from the first utterance."
  },
  "file_id": {
    "description": "The file ID to retrieve transcript for",
    "minLength": 1,
    "type": "string"
  },
  "limit": {
    "anyOf": [
      {
        "maximum": 500,
        "minimum": 1,
        "type": "integer"
      },
      {
        "type": "null"
      }
    ],
    "description": "Max items to return in this page (default 50). Only applies to list-shaped blocks."
  }
}
```

## `list_files`

Action slug: `list-files`

Price: `5` credits

List the user's recordings. Legacy reads work on Portal; identity serves them through V2 in shim mode or refuses them with replacement-tool guidance in reject mode. Dates (YYYY-MM-DD, inclusive, server timezone) filter on recording time; regional support varies, so check returned dates. Without query, use page/page_size to continue sequentially. query only matches recording names, never body content, and scans at most 500 recordings. Check complete and note; an empty or incomplete scan does not prove no related meetings exist. Pages are not a stable snapshot or a reliable change feed.

Parameters:

| Parameter | Type | Required | Description |
|---|---|---|---|
| `date_from` | `value` | no | Start date inclusive, YYYY-MM-DD, interpreted in the server's timezone. Sent to Portal; regional support varies. |
| `date_to` | `value` | no | End date inclusive, YYYY-MM-DD, interpreted in the server's timezone. Sent to Portal; regional support varies. |
| `page` | `value` | no | Page number, 1-based (default 1; ignored when `query` is set) |
| `page_size` | `value` | no | Items per page, 10–100 (values below 10 are raised to 10; default 20; ignored when `query` is set) |
| `query` | `value` | no | Case-insensitive substring match on recording name. No backend support — scans the newest 500 recordings, narrowed to date_from/date_to first when given. |
| `scan_page` | `value` | no | Continue a name scan using next_scan_page; each call still scans at most 500 records. |

Sample parameters:

```json
{
  "date_from": "example date from",
  "date_to": "example date to",
  "page": "example page",
  "page_size": "example page size",
  "query": "example query",
  "scan_page": "example scan page"
}
```

Generated JSON parameter schema:

```json
{
  "date_from": {
    "anyOf": [
      {
        "type": "string"
      },
      {
        "type": "null"
      }
    ],
    "description": "Start date inclusive, YYYY-MM-DD, interpreted in the server's timezone. Sent to Portal; regional support varies."
  },
  "date_to": {
    "anyOf": [
      {
        "type": "string"
      },
      {
        "type": "null"
      }
    ],
    "description": "End date inclusive, YYYY-MM-DD, interpreted in the server's timezone. Sent to Portal; regional support varies."
  },
  "page": {
    "anyOf": [
      {
        "maximum": 9007199254740991,
        "minimum": 1,
        "type": "integer"
      },
      {
        "type": "null"
      }
    ],
    "description": "Page number, 1-based (default 1; ignored when `query` is set)"
  },
  "page_size": {
    "anyOf": [
      {
        "maximum": 100,
        "minimum": 1,
        "type": "integer"
      },
      {
        "type": "null"
      }
    ],
    "description": "Items per page, 10–100 (values below 10 are raised to 10; default 20; ignored when `query` is set)"
  },
  "query": {
    "anyOf": [
      {
        "type": "string"
      },
      {
        "type": "null"
      }
    ],
    "description": "Case-insensitive substring match on recording name. No backend support — scans the newest 500 recordings, narrowed to date_from/date_to first when given."
  },
  "scan_page": {
    "anyOf": [
      {
        "maximum": 1000,
        "minimum": 1,
        "type": "integer"
      },
      {
        "type": "null"
      }
    ],
    "description": "Continue a name scan using next_scan_page; each call still scans at most 500 records."
  }
}
```
