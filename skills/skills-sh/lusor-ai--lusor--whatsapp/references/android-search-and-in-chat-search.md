# WhatsApp on Android: channel search, chat search, in-chat search, Starred and Privacy values

Tested on a real phone: RMX5032, Android 16, WhatsApp 2.26.49.97, phone-cli 0.7.10.

## Before every tap
- Take a fresh snapshot. Check the first line says `app=com.whatsapp`. If it says `com.android.systemui`, the notification shade is open: press back, do not read or tap its contents.
- `phone tap` can return ok and do nothing (seen on More options). Snapshot after every tap to confirm the screen changed; if not, wait a few seconds and tap again.
- Only press back when you can see a screen to go back from. Back on the Chats tab leaves WhatsApp.
- A heads up notification can cover the top bar and take the tap.
- Bottom tabs match by text (Chats, Updates). Top bar icons match by content description (`tap` with the desc selector).

## Updates channel search
1. Tap the Updates tab, then the Search button (it sits low in the tree). Check the field is focused.
2. Type the channel name. Results reload as they arrive, so a ref can go stale: snapshot again before tapping.
3. Lookalike channels share the name "WhatsApp": they show a Follow button and a small follower count. The official one has hundreds of millions of followers. A channel you already follow is listed first with no count and no Follow button: open it and confirm the count under the title.
4. The channel opens at the first unread update. Tap "Go to most recent message" to reach the newest one.
5. The newest update is the last one. Its date is the last date pill above it and may be relative, such as Today or Thursday.

Stop before Follow and Unmute notifications.

## Chat search
1. On Chats, tap the search bar (content description "Ask Meta AI or Search").
2. Type the chat name and tap the matching result row. Your own chat is named with "(You)".
3. Do not press enter here: the field has an Ask button for Meta AI.
4. A chat opened from search may not be at the bottom: tap "Go to most recent message" (content description).
5. In the chat, the message box is already focused. Never call `type` until a search field is shown and focused.
6. Read the last three messages from the bottom. A date pill can be listed after the message it sits above, so confirm dates on a screenshot.

Opening a chat sends read receipts. Ask which chat to open if the task does not name one.

## In-chat search
1. Tap More options (content description), then Search (text).
2. Type the word, then `press enter`. Nothing is searched while you only type. Check the focused field is the search field first.
3. The first result is the newest match. Tap "Earlier" (content description) once for the second; "Later" goes back.
4. No match counter shows. The current match has a highlighted row, visible on a screenshot. Do not invent a counter.
5. If Earlier and Later are disabled, there are no matches. Report that.
6. Press back twice to close search.

## Starred
1. On Chats, tap More options (content description), then Starred.
2. No total is shown. Each starred message has a header reading "Message from (sender) to (recipient)" with a date. Use `read` and count distinct headers, using `swipe up` until no new header appears.
3. Report only the count or the empty state unless the task asks for contents. Starred messages can hold private details: do not copy them.

Do not tap Forward, Play, or the More options menu inside Starred.

## Privacy values
1. On Chats, tap More options, then Settings (content description), then the row that starts with "Privacy".
2. The "Last seen and online" row carries its value in its label, after the comma.
3. The "Read receipts" switch showed no checked state in the snapshot or JSON. Take a screenshot and read the switch: grey with the knob on the left is off.

Read only. Do not tap any row, switch or Start checkup.
