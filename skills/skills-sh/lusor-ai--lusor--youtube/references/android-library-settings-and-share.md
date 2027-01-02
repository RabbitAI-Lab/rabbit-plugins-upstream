# Android library, Settings, notifications and Share

Observed on a MuMu Player 12 Android 15 emulator at 1280 x 600 landscape with YouTube 21.51.370 and phone-cli 0.7.10, signed in, over `adb connect 127.0.0.1:16384`. The same tabs and sheets exist in portrait; positions and visible rows differ. Re-check labels on other builds.

## The You tab on a wide landscape screen
The You tab opens on History, not on a compact icon grid:
- top left the Accounts chip, then the channel avatar, name and handle, View channel, Get Premium, and an Accounts button;
- top right the Notifications bell, Search, Settings and More options;
- an optional promo card ("Your 2026 Recap is here!", with its own Close button) when it has not been dismissed;
- the History heading, a Shorts row ("Shorts, 14 watched, play all Shorts"), then video rows in the regular combined description shape.

The Library shelf sits below the fold. One swipe up the list brings in a Library heading, a chip row (Courses, Music, Playlists, Downloaded, Recent) and playlist cards such as "Playlist - Liked videos - Private - 1,369 videos - Updated 2 days ago". After force stopping the app the tab again opened on History, so never assume the Library chips are on screen at first paint.

Chips are view nodes whose label is the description and which have no child text node. A text selector for "Recent" or "Playlists" fails with not_found (the hint points at the description), so select chips by description or by the current ref from a fresh snapshot.

"Recent" is a sort control, not a destination. Tapping it opens a bottom sheet with the sort rows "Recent, Selected", "A-Z, Not selected" and the reverse-alphabetical row ("Z" then "A" separated by an en dash, Not selected). Back closes the sheet and keeps the current choice. Do not report the sheet as watch history.

Playlist cards expose one combined description and no child title text, so a tap by the bare title fails. Tap the card by its full description in the call right after the snapshot that showed it, or by ref. A ref taken from a snapshot two or more calls old fails with stale_ref once the screen advances, so re-snapshot before tapping after any scroll.

## Reading a playlist opened from the You tab
- The header runs Play all, the playlist title, "by" and the owner channel, then "Playlist", the privacy label ("Private"), the item count ("1,369 videos") and "No views" separated by bullet dots. Below it sit Download, a Search button, More options and Navigate up.
- Content filter chips sit under the header. The observed set was Shorts, Videos and a selected "All" chip; labels follow the content types present.
- Rows use the same combined description shape as Home cards (title, duration, channel, views, upload age, play video) and end with an "Action menu for" image.
- On the first screen after opening, the header can be the only content (zero rows in the tree). Each swipe up the list revealed three then four rows. Read titles from the row description, never from the thumbnail.

## Settings (the gear on the You tab)
- The gear at the top right of the You tab is an image whose label is "Settings"; it has no visible text label. On the Settings screen the back control is a button labelled "Navigate up", and system back also returns to the You tab.
- Settings opens as two panes. The left pane is an Account column: General, Switch or manage account, Child and teenager accounts, Languages, Time management, Notifications, Try YouTube Premium, Purchases and memberships, Billing and payments, Manage all history. The list varied between visits (Languages and the Premium row appeared on a later run).
- The right pane is the selected settings page. Observed rows across visits: Appearance, Location, Restricted Mode, Enable stats for nerds, Earn badges, and on another visit Double-tap to seek (its value sits above the fold, for example "10 seconds"), Zoom to fill screen, Picture-in-picture, Uploads. Do not assume a fixed list; read the snapshot.
- Switch rows expose an unlabeled switch node (description `android:id/switch_widget`). The row label and the checked state live on different nodes, so in a snapshot pair each switch with the text line directly above it and read `checked` only from the switch node. Tapping the row label opens a page; tapping the switch toggles.
- Turning Restricted Mode on flipped the switch to `checked` immediately. On the first enable YouTube then showed a sheet titled "Restricted mode is on" with the line "For an even safer YouTube experience, create a child account, managed by you." and two buttons, "Add a child account" and "Not now". Tap "Not now"; never tap "Add a child account" unless the user asked for it. A later enable showed no sheet, so treat the sheet as possible, not guaranteed.
- Turning Restricted Mode back off raised no sheet and the switch read unchecked afterwards.
- Toggling a setting is an action: ask the user first and restore the original state when the task only asked for a reading.
- Autoplay and Captions are not on this pane. Report that they were not on screen instead of quoting remembered values.

## Notifications (the bell)
- The bell at the top right of the You tab is an image whose label is "Notifications" and carries the unseen count while one exists, for example "Notifications, 5". After the list was read the label was bare "Notifications", so match the prefix, not a fixed string.
- Entries are grouped under Important, Today and This week. Each row is a view whose description starts with "New notification" and joins the channel, the action and the relative time: "New notification <Channel> Uploaded: <title> 1 day ago", "New notification <Channel> Uploaded 4 videos 1 day ago". Every row has an Action menu image.
- After one swipe up the Important heading left the tree and later rows appeared (5 rows became 6); re-snapshot after scrolling.
- Rows can include personal activity (a like on your own video, for example). Skip rows that are not needed for the task and never copy account metadata into a report.
- Do not open a notification row unless the task asks. Back returns to the You tab.

## Watch page on a landscape screen
- The player fills the left part of the screen and a companion column fills the right: a Sponsored card with its own Start now button sits above recommended videos. While an ad plays, the player has its own Skip at the lower right.
- Under the player sit the title, the views line with a "more" button, and the channel row. The action row (Like with its count, Dislike, Share, Ask, Stop ads, Save to playlist, Report, Thanks) starts below the fold. Swipe up inside the left pane (around x = 400) to reveal it; swiping the right pane scrolls recommendations instead.
- While an ad is playing the slider ticks every second, the snapshot sequence advances and refs go stale between turns. Revealed action buttons can still carry an "[occluded by ...]" flag while being visible and tappable. Tap Share by its description rather than by a ref.
- Share opens a bottom sheet with More, Copy link and Create post. Back closes it without sending anything. Copy link writes the clipboard, so ask the user before tapping it.
- The player is a view described as "Double-tap to show controls" with description "Video player". Tapping it shows or hides the controls, and tapping while the controls are visible toggles play and pause.
- After a back press from a watch page the video sometimes continues in a docked mini player card with "Close minimised player". While that card is present the You tab tree can lack the Library shelf and the History heading; close the mini player before reading library screens.

## Quick pitfalls
- The Android 15 notification permission prompt uses a typographic apostrophe in "DON’T ALLOW". A straight-apostrophe text selector misses it; tap the button by ref or copy the label exactly.
- Opening a playlist card by guesswork ref, or reusing a ref after one intermediate snapshot, is the most common failure on this flow. Always tap by description or re-snapshot first.

## Android 15 portrait phone notes (Samsung SM-S9310, YouTube 21.51.370)
Verified read-only signed out in portrait (1080 x 2340; see `verification.json`):
- The `You` tab top bar exposes the same description-only controls (`Accounts`, `Notifications`, `Search`, `Settings`). When signed out, the tab shows `"Enjoy your favorite videos"` and `"Sign in"` instead of History and the Library shelf.
- `Settings` opens as a single-pane list in portrait rather than two panes (`Account` rows: `General`, `Switch or manage account`, `Languages`, `Time management`, `Notifications`, `History & privacy`, `Try experimental new features`; `Video and audio preferences`: `Video quality preferences`, `Playback`, `Captions`, `Data saving`).
- Inside `Settings > General`, switch rows (`Rotate Shorts`, `Restricted Mode`, `Enable stats for nerds`) match the same structure: an unlabeled `android.widget.Switch` (`android:id/switch_widget`) separate from its `android:id/title` text node, with `"Navigate up"` in the top bar.
- In US English locales, the docked mini player close button is spelled `"Close minimized player"` (with a `z`) rather than `"Close minimised player"`.
