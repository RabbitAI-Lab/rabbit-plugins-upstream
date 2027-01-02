# Hands-On Test (`hands_on`)

Quotes stay word for word. Write finding statements and sub-item answers in English by default, the `steps` of an observation in the report's language, and follow the shared recording rules in [worker-brief.md](worker-brief.md).

This unit covers two `@deep`-only browser tests: `hands_on.core_flow` and `hands_on.barriers`. Plans (`full`, `how-long-to-build`, `how-it-converts`) schedule both at `@deep` when your environment has a browser (`host_capabilities.browser: true`). **Without one, `plan_teardown` drops both automatically and marks them not tested; skip this file.** Read prerequisites (`audience.job`, `product.core`) via `get_site_research` (`detail: "findings"`, filtered by `units`) first. Walk through one core task in your browser as a primary user to reach a first usable output. Record the walkthrough as structured text using `evidence[].kind: "observation"` (with `url` and `steps` describing actions, pages visited, and what appeared on screen). For public pages worth showing in the report, submit the URL with `screenshot: true` so the server captures it; for screens only your browser can reach, see step 7 of `hands_on.core_flow`. Observations are saved without server re-verification. Give each one `logged_in`: `true` when any of its steps only shows after signing in, else `false`; the report labels it accordingly. **Account and login-wall rules**: never use another person's account, avoid burner emails, and never ask the user for passwords or credentials in chat. Signing up normally with the user's own account is **not** a barrier. Finish everything observable while logged out first (homepage, public previews, pricing page); if a normal email or OAuth login wall still blocks reaching a first usable output, pause and ask the user whether they want to sign in themselves in the browser to continue or record the logged-out experience only (do not silently skip login and close the test).

## hands_on.core_flow

- **What to answer**: Pick one main target user role and typical task, run that core flow in a browser, log the exact steps, URLs, and screen output, and say whether a first usable output was reached (`@deep` only). `value` is `text`. Deep `sub_items`:
  - `role_task`: the user role and task chosen, and why.
  - `steps`: steps taken, URLs visited, and what appeared on screen (including onboarding, free quotas, and paywall moments).
  - `first_result`: whether a first usable output was reached (what it looked like, or exactly where it stopped).
- **How to research**:
  1. Read `audience.job` and `product.core` (required prerequisites) via `get_site_research` (`detail: "findings"`) first.
  2. Pick **one** primary user role and its most common core task. Treat that role explicitly as a test hypothesis, never as real customer feedback.
  3. Prepare realistic synthetic test input (never private user data, and nothing that asks for sexual content) and decide upfront what counts as a first usable result (for instance, downloading a formatted PDF label, generating a clean export, or publishing a working preview).
  4. Run **one** core flow by default. Finish every observable logged-out check first (landing page, public previews, pricing page). If the first try fails from a fixable input mistake on your side, fix the input and try once more. Stop once going on would show nothing new.
     - **When every round has a result of its own** (levels, matches, generated images), one round is a first usable output already. Go on only for a screen that comes at the very end, such as a final score or an offer, and only while that end is within reach. Without a browser subagent, stop after a round or two and say in `first_result` what you did not reach.
     - **When the result comes only after the last step** (a quiz, a setup questionnaire), the whole run is the core flow. Finish it while the end is within reach.
     - **Give a long run to a browser subagent**: tell it which screens to save, when to stop, and to give up if the end stays far off. It returns the steps and the image paths, and the pages it opens stay out of your context.
     - Good: a daily game of six rounds ends in a score page and an offer. A browser subagent plays it while you compare cards, and returns ten steps and three images.
     - Bad: you play all six rounds yourself, and every turn carries everything the teardown has gathered so far.
     - Bad: a game of a hundred levels, played by the subagent until it times out, because nobody told it that one cleared level is enough.
  5. **Normal login/signup wall**: if reaching a first usable output requires normal account sign-in or signup (email or standard OAuth — not a hard barrier like upfront payment, phone check, or invite wall), do **not** silently stop and close the test. Pause on the sign-in screen and ask the user (using an interactive single-select choice prompt when your client provides one, otherwise a crisp two-option plain-text question):
     - Sign in yourself in the browser tab and let me know when ready so I can continue testing the logged-in core flow (never ask for credentials in chat; resume in the same browser session once signed in).
     - Skip signing in and record only what is visible while logged out.
  6. Note exact signup friction, free limits, and the exact click where a paywall or upgrade modal shows up; these notes also support `pricing.free_boundary`, `product.core`, and `conversion.path`.
  7. **Save the screens that show how it works**: the server cannot reach them, and most are gone once you move on. Save each of these when it comes up:
     - the first screen of the core action, ready for input;
     - the screen with the result;
     - a paywall, upgrade box or sign-in wall that interrupts the flow.

     Good: a label maker's empty recipe form, the finished label, and the upgrade box behind "Download print PDF". Bad: only its template gallery, because that was open when the test ended.
     - **Look at each image while its page is still open.** If a black or empty box, an ad or a cookie bar covers what the image is for, close it, scroll or wait, and take it again. If it stays covered, leave the image out.
       - Good: the sale box scrolled clear of the blank ad slot, then saved whole.
       - Bad: the sale box sent with its top half under a black block, and a note to the writer not to mention the block.
     - **No nudity or sexual content**, signed in or not, whether it is real, drawn, generated or blurred: do not save such a screen or send it. Say in neutral words what the product did instead.
       - Good, as a step: `It sent back a picture, blurred until you pick a paid plan.`
       - Bad: the blurred picture itself, sent as the paywall screen.
     - **Nothing to save** when the plan has no `mode`, when your client cannot save images or run commands, or when the core action is out of reach: it takes payment, an account the user chose not to use, or a device or data you do not have. The written steps are enough then. Look for no substitute screen, and do not bring up missing images, not even to explain them.
     - **Send them** with `prepare_evidence_upload`: it costs no credits, and the images appear only in the user's own private report. Its description has the one `curl` command this takes: use it on the screens you saved here and on no other file. Put the returned `evidence_id` values in the finding's `evidence`, next to the written steps, so that each image stays tied to its moment.
     - **Tell a browser subagent beforehand** which screens to save, to check each one as above, and to give you the file paths: by the time it reports, the pages are gone. Sending them is yours.
     - After sign-in, capture only the core feature area: no email addresses, billing details, card numbers, API keys, personal settings, or other people's data. Tell the user which signed-in screens you are sending before you send them.
     - If saving or sending is blocked or declined, go on with the written steps; never hold up the teardown for an image.
     - A self-hosted server captures nothing by itself, so send the homepage and pricing page there too.
  8. Submit the walkthrough via `record_findings` with `kind: "observation"`, `url` (`http://` or `https://`, entry or final public URL), `steps` (up to 12 concise steps, max 300 chars each), and `logged_in`. Readers see the steps in the report's list of sources: write them in the report's language, as what you did and what the screen showed, without window sizes, file names, evidence ids or notes to other agents. The cloud version captures the home and pricing pages itself for a `full` teardown; when the key result or the paywall is on another public page and you sent no image of it, set `screenshot: true` on one or two such pages (each new capture costs credits).
- **Required sources**: `browser_test`.
- **Status**:
  - `supported` (`claim_type: "verified"`): the core flow ran to completion and produced (or clearly failed to produce due to product behavior) a first usable result.
  - `not_found` (`search_scope: { "source_types": ["browser_test"] }`): blocked before reaching a result by an external access barrier (phone check, upfront payment, invite wall, etc.); state the exact stop point in `statement` and record the barrier in `hands_on.barriers`; this counts as a complete answer.
  - `uncertain` (`derivation`): partial result reached (or user chose to skip a normal login wall), so full logged-in output quality or completeness could not be checked; state the exact stop point in `statement` and `derivation`.
- **Pitfalls**:
  - **One run is not retention or reliability proof**: a single synthetic test checks usability once, not long-term retention or broad reliability.
  - **Access barriers are not bugs**: hitting upfront payment or phone verification documents a signup requirement, not a broken site.
  - **Log paywall details clearly**: exact free caps and upgrade triggers save repeat work across `pricing` and `conversion`.
  - **Account and login-wall rules**: normal signup with the user's own account is not a barrier (save what comes after it with `logged_in` `true`). Never use someone else's account, avoid burner emails, and never ask for passwords in chat. When a normal login wall blocks the core output, pause and ask the user whether to sign in themselves in the browser or skip login — never silently declare hands-on testing finished without asking. Stop immediately without asking the user to pay or bypass only when a hard barrier (`forced_payment`, `phone_verification`, `invite_only`, etc.) blocks progress, and log it in `hands_on.barriers`.
- **Example (illustrative; `obs_flow_1` is a temporary `ref` in the same `record_findings` call; later calls cite the server-assigned `e<N>` ID)**: `level: "deep"`, `status: "supported"`, `claim_type: "verified"`, `evidence: ["obs_flow_1"]`, `value: "As a home baker pasting a 6-ingredient cookie recipe, reached a clean live label preview in 75 seconds with no signup; watermarked PNG downloaded free while clicking 'Download print PDF' opened the $19/mo Pro modal."`, `sub_items: [{ "id": "role_task", "answer": "Home baker formatting a cookie box label (from audience.job); usable result = downloadable nutrition label.", "evidence": ["obs_flow_1"] }, { "id": "steps", "answer": "Opened example.com/labels/bakery -> pasted 6 ingredients (no signup) -> downloaded watermarked PNG -> clicked print PDF -> saw $19/mo Pro modal.", "evidence": ["obs_flow_1"] }, { "id": "first_result", "answer": "Reached downloadable watermarked PNG free in ~75s; print-ready PDF needs $19/mo Pro.", "evidence": ["obs_flow_1"] }]`, `statement: "Hands-on run as a home baker produced a free watermarked PNG in 75s and hit the $19/mo paywall on print PDF export."`
- **Acceptance**: `@deep` only; `evidence` must use `kind: "observation"` with `steps`; requires `role_task`, `steps`, and `first_result`.

## hands_on.barriers

- **What to answer**: Real access barriers hit during `hands_on.core_flow`, with the barrier type and where each appeared (`@deep` only). `value` is a `list` of `{ barrier, where }`, where `barrier` is one of:
  - `phone_verification`: SMS or phone verification required;
  - `third_party_sign_in_only`: only third-party SSO/OAuth sign-in allowed with no email path;
  - `invite_only`: waitlist or invite code required;
  - `forced_payment`: credit card or payment required upfront before trying the core flow;
  - `real_material_needed`: needs real private assets, credentials, hardware, or live bank/ad accounts that synthetic input cannot satisfy;
  - `other`: any other concrete access barrier (explain specifically in `where` and `statement`).
  - Deep `sub_items`: `barriers` (each real barrier hit and the exact URL or step where it blocked progress, or confirmation that none occurred).
- **How to research**: Pull directly from `hands_on.core_flow` (required prerequisite, read via `get_site_research` with `detail: "findings"` if recorded earlier, or submitted alongside `hands_on.core_flow` in the same call). Log every barrier that stopped trying or finishing the core flow, naming the exact URL or UI step in `where`.
- **Required sources**: `browser_test`.
- **Status**:
  - `supported` (`claim_type: "verified"`), **barriers hit**: one or more real barriers blocked part or all of the core flow; list each in `value` with its exact enum and `where`, citing the observation evidence.
  - `supported` (`claim_type: "verified"`), **no barriers hit**: the core flow reached a first usable result with zero access barriers; record `value: []` (empty list, never a placeholder `{ barrier: "other" }` item), cite the observation evidence from `hands_on.core_flow`, and state in `sub_items` (`barriers`) and `statement` that no access barrier blocked the first usable result.
  - (When `host_capabilities.browser: false`, `plan_teardown` excludes `hands_on` automatically and marks it not tested, so never submit `not_applicable` for a normal barrier-free run.)
- **Pitfalls**:
  - **Be concrete**: pick the exact barrier type (`forced_payment`, `phone_verification`, etc.) and exact step (`where`); skip vague lines like "could not open".
  - **Normal login and optional Pro upgrades are not barriers**: signing up normally with your own account is not a barrier, and an upgrade modal on an optional Pro export is not `forced_payment` when the free flow already delivered a first usable result; use `forced_payment` only when payment or card entry is required before trying the core flow or getting any usable output.
- **Example A (illustrative, real barrier on a separate site; cites permanent `e34` from a follow-up call)**: `level: "deep"`, `status: "supported"`, `claim_type: "verified"`, `evidence: ["e34"]`, `value: [{ "barrier": "forced_payment", "where": "https://cardwall.example/app/new (opening the editor requires adding a card for a $19/month plan before creating or previewing any output)" }]`, `sub_items: [{ "id": "barriers", "answer": "Opening the editor on cardwall.example requires upfront card entry (forced_payment) before any core-flow preview.", "evidence": ["e34"] }]`, `statement: "cardwall.example hits a forced_payment barrier before the editor opens, requiring a credit card upfront."`
- **Example B (illustrative, zero barriers on `example.com` matching `hands_on.core_flow`; `obs_flow_1` is a temporary `ref` in the same call)**: `level: "deep"`, `status: "supported"`, `claim_type: "verified"`, `evidence: ["obs_flow_1"]`, `value: []`, `sub_items: [{ "id": "barriers", "answer": "No access barriers stopped reaching a free watermarked PNG; the $19/mo PDF modal is an optional upgrade, not a core-flow blocker.", "evidence": ["obs_flow_1"] }]`, `statement: "No access barriers blocked the core hands-on flow on example.com."`
- **Acceptance**: `@deep` only; `barrier` must match one of the 6 enum values (or `value: []` with `status: "supported"` when no barriers occurred); requires `barriers` in `sub_items`.
