# Security

Data flow, stated exactly:

- The local CLI (`edu_spark.py`, `lesson_dsl.py`), the generated micro-lesson
  pages, and the flagship demo `index.html` are pure front-end / local code.
  They make no network requests, collect no data, and need no credentials.
- `lab.html` works offline for typed questions. Its optional photo button
  compresses the photo in the browser and removes EXIF locally. The photo is
  uploaded only when the page was opened with `?api=<Worker URL>` pointing at
  a recognition Worker that the site owner deployed. Without `?api=`, the
  photo never leaves the device.
- The optional Worker (`worker/`) forwards that compressed photo to Google's
  Gemini API for recognition, using a server-side key. The Worker keeps the
  photo in memory only and does not store it (deleted after recognition).
  It needs no login and collects no personal information. Photos should not
  show a child's name or school.

Generated pages escape all user-supplied text. Report issues via GitHub Issues.
