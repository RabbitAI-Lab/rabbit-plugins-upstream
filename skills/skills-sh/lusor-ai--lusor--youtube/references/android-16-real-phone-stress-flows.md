# YouTube Android 16 real phone stress flows: collapsed toolbar, feed labels, player pause and channel scroll

Tested on a real Infinix NOTE 50S 5G (Infinix X6870), Android 16, YouTube 21.51.370, phone-cli 0.7.10, USB adb, with the globally installed `phone` binary and the warm local daemon. Each CLI call took about 2.2 to 3.3 seconds on this Windows host, even with the daemon.

## Home feed and the collapsed Search button
- The Search button on Home is an image whose description is exactly `Search`, so tapping by description `Search` works while the top toolbar is visible.
- Scrolling the Home feed down collapses the top toolbar and the category chip bar. After two scroll down calls with amount 0.6, `Search` disappeared from both the interactive and the full snapshot, and tapping by description `Search` failed with `not_found`.
- Recovery: run a scroll up with amount 0.8 (or 0.9), take a fresh `phone snapshot -i`, confirm `image "Search"` is back, then tap it. Do not retry the same selector without scrolling up.
- Home feed cards can be missing from the accessibility tree. On the Home and Music feeds at the top, the `results` container held only unlabeled child views. On the baseline run, Mix titles appeared in the full snapshot after scrolling the Music feed, but on the later run the same Music feed stayed unlabeled after scrolling. The Live chip feed was unlabeled in the full snapshot even though a screenshot showed the live cards. Treat a missing label as an accessibility gap, not as an empty feed: confirm with `phone screenshot` before deciding the feed did not load.
- `phone snapshot -i` lists fewer feed nodes than the full `phone snapshot`. Use the full snapshot when checking feed contents.
- The Live chip can be selected (`button "Live" selected`) while its cards stay unlabeled in the tree.

## Search filters
- On search results, the filter entry is the `More options` image at the top right of the results toolbar. It opens a small menu with `Search filters` and `Help & feedback`.
- The Search filters dialog shows Type (`spinner_0`), Duration (`spinner_1`), Upload date (`spinner_2`, default `Anytime`) and Prioritize (`spinner_3`), plus `Cancel` and `Apply`.
- Tapping the resource id `com.google.android.youtube:id/spinner_2` opened the Upload date list (`Anytime`, `Today`, `This week`, `This month`, `This year`). After choosing `This year`, the dialog showed `This year` beside Upload date. Tap `Apply` and confirm the result list changed.
- Typing the query into the search box by its description `Search YouTube`, with clear and submit worked on the focused search box labeled `Search YouTube`.

## Player controls, stale refs and pause
- While a video plays, the snapshot sequence number keeps advancing even when nothing was tapped. A ref tap that passed an older sequence number failed with `stale_ref` (`e12` from seq 26 was rejected because the current seq was 27). On the watch page, prefer stable selectors such as a tap on the description `Video player` over refs with a saved sequence number.
- The player node reads `Double tap to show controls`, but one tap on the description `Video player` revealed the controls (`Pause video`, `More options`, `Captions`, `Enter fullscreen`).
- The revealed controls hid again before the next CLI call finished. A follow up tap on the description `Pause video` right after revealing the controls failed with `not_found`, and the slider kept advancing.
- `phone press media_pause` paused playback on this phone. The slider stayed at the same position across two later snapshots, the player node changed to `Double tap to hide controls`, and the center button read `Play video`. Verify pause by comparing the slider position in two snapshots a few seconds apart, not by the command exit status.
- While paused, the player controls stayed visible, which makes later player reads stable.

## Description sheet
- On the watch page, the title and the `more` label were visible on screen but missing from the accessibility tree. Tapping by text `more` failed with `not_found`.
- The title block is an unlabeled view directly above the channel row (the row whose description ends in `subscribers`). In the JSON snapshot, it was the unlabeled node spanning the full width just above that row. Tapping that unlabeled ref opened the description sheet.
- The sheet exposed `Close`, the like count, the view count, the upload date, `Chapters` and `Summarize the video`. Tapping the description `Close` closed it and returned to the watch page.

## Channel page and Videos tab
- Tapping the channel row by its description (the channel name followed by the subscriber count) opened the channel page.
- Tapping the text `Videos` selected the Videos tab, which showed `Latest`, `Popular` and `Oldest` chips.
- Scroll check on the channel Videos tab, with the minimized player open: in the baseline run, one scroll down with amount 0.6 reported `ok: scrolled down` but the visible video titles did not change, and a swipe up then moved the list. A later controlled recheck on the same channel and tab did not reproduce this: three consecutive scroll down calls with amount 0.6 each advanced the visible titles, and a swipe up right after also advanced them. So scroll down moved the list in 3 of 3 recheck attempts. Treat a scroll that reports success without changing the list as intermittent, and confirm with a fresh snapshot before switching to a swipe.
- On this build the minimized player sits at the top of the channel page, above the channel header, and lower rows can be marked `occluded` by it. Check occlusion markers before tapping a row near the minimized player.

## Permission gates
- Ask the user before liking, disliking, subscribing, joining a channel, turning on notifications, commenting, sharing, saving, or changing playback or account settings.
- Do not tap `Subscribe`, `Join`, like, `Share`, `Save` or the autoplay switch during read-only checks.
