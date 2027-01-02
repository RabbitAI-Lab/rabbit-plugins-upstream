# Google Maps Android 16 real phone place and directions: restored screens, place sheet without tabs and ambiguous Directions

Tested on a real Infinix NOTE 50S 5G (Infinix X6870), Android 16, Google Maps 26.50.01.1037654286, phone-cli 0.7.10, USB adb, with the globally installed `phone` binary and the warm local daemon. Each CLI call took about 2.4 to 4.6 seconds on this Windows host, even with the daemon.

## Launch can restore an earlier screen
- `phone open com.google.android.apps.maps` does not always land on Explore. When Maps was left on a directions preview or a place card earlier, opening it again restored that screen. The restored directions preview showed the route fields, travel mode tabs, route cards and `Start`, `Ask Maps`, `Add stops`, `Share` and `Close`.
- Take a `phone snapshot -i` right after opening and check which screen is showing before you tap `Search here`.
- To get back to Explore, tap the description `Close` with `--index 0`. From a restored directions preview this returned to the place sheet, and a second tap on `Close` with `--index 0` returned to Explore with the empty `Search here` input. Do not tap `Start` to leave the preview.

## Search
- On Explore, tap the text `Search here`, then type the place name with `--submit`. A landmark name with one clear match opened its place card directly, with no results list.
- The place card shows the name, the local language name, the address, and the buttons `Directions to <place>`, `Start`, `Ask`, `Share <place>` and `Save <place> to lists`, plus `Save`, `Share` and `Close` at the top.
- Confirm the place with the title. In the interactive snapshot the title can be missing from the place card, while the full `phone snapshot` lists it as a text node.

## Place sheet without Overview, Reviews or Photos tabs
- One `phone swipe up` expanded the place sheet, and a second `phone swipe up` scrolled the details to the description, nearby sections and the About section with `Address: <address>`.
- On this Maps version, no Overview, Reviews or Photos tabs appeared in the accessibility tree or on screen. The details are one scrolling page of sections, and photos appear as nodes labeled `Photo`. If the tabs are missing, read the sections by scrolling instead of looking for a tab.
- The expanded sheet keeps the action row `Directions to <place>`, `Start`, `Ask`, `Share <place>` and `Save <place> to lists` at the bottom.

## Occluded background nodes and duplicate controls
- With the place sheet expanded, the search box, the `Clear` button, category chips and `Photo` nodes from behind the sheet stayed in the tree marked `[occluded by eNNN]`. Do not tap a node marked occluded, even when its label matches what you want.
- `Save` and `Share` each appear twice in the tree: once in the top header of the sheet and once in the bottom action row, where the bottom ones carry the longer descriptions `Save <place> to lists` and `Share <place>`. A tap by the text `Save` or `Share` can therefore match more than one node.
- Some buttons in the tree have no label.

## Ambiguous Directions tap
- The Directions control is a button whose description is `Directions to <place>`, and it contains a child view with the visible text `Directions` and the same description. A tap by that description can match both nodes.
- In the baseline run, `phone tap --desc "Directions to <place>"` failed with `ambiguous_match` (matched 2 elements). Adding `--index 0` opened the directions preview.
- With the sheet expanded, prefer `phone tap --desc "Directions to <place>" --index 0` from the start, then take a fresh `phone snapshot -i` and confirm the directions preview shows the route fields, travel mode tabs and route cards.
- The directions preview shows `Start`, `Ask Maps`, `Add stops` and `Share`. Stop there for a read-only directions check.

## Permission gates
- Never tap `Start` on the place card or on the directions preview unless the task asks for turn by turn navigation.
- Do not tap `Save`, `Share`, `Edit`, `Add a missing place` or `Add your business to Maps for free` during read-only checks.
