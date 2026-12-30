#!/usr/bin/env node
// ait — Automate It CLI for AI agents.
//
// Zero-dependency ESM script (Node 18+ or Bun). Speaks the Model Context
// Protocol (StreamableHTTP, stateless) to Automate It's public MCP server,
// authenticating with an API key (ak_*). Every command goes through MCP, with
// one exception: `ait run` reads the event feed over REST (see readEventFeed).
//
// The command surface is a closed set: every tool the workspace MCP server
// exposes has exactly one named command here, and there is no generic
// passthrough. Adding a tool to the server means adding its command here —
// that's deliberate, so the skill's capabilities can be read off its docs.
// `ait ask` is the one composite command: it uploads files through
// get_upload_url and creates the question task through create_task.
// Scopes and workspace role still bound what runs, enforced server-side, and
// tools that destroy data additionally require an explicit --yes.
//
// Tool output is printed verbatim on stdout; errors go to stderr as
// {"error": "..."} with exit code 1.
//
// `ait run` is the one long-running command: it reads the task event feed and
// starts a command of the user's choice for each event (see runRunner).

import { pathToFileURL } from "node:url";
import { mkdirSync, readFileSync, realpathSync, renameSync, unlinkSync, writeFileSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { spawn } from "node:child_process";
import { homedir } from "node:os";
import { basename, dirname, extname, join } from "node:path";

const DEFAULT_API_URL = "https://api.automate.it.com";
const REQUEST_TIMEOUT_MS = 120_000;
/**
 * The server downloads an imported file for up to 3 minutes, then processes it in the same request.
 * Node's fetch gives up waiting for response headers after 5 minutes whatever the signal says, so
 * that is the longest this can usefully wait.
 */
const IMPORT_TIMEOUT_MS = 5 * 60_000;
const PUBLISH_MODES = ["immediate", "scheduled", "manual"];

export const USAGE = `ait — Automate It CLI for AI agents

Environment:
  AUTOMATE_IT_API_KEY    (required) API key (ak_*), created in Profile → API keys
  AUTOMATE_IT_API_URL    API base URL (default: ${DEFAULT_API_URL}). Must be
                         https:// — plain http:// is only allowed for
                         localhost, 127.0.0.1, or [::1] (local dev).
  AUTOMATE_IT_WORKSPACE  Default workspace id (else pass --workspace, else
                         auto-resolved when the key has exactly one workspace)

Destructive commands (task delete, task delete-content, task clear-content,
automation delete, folders delete, skills delete) permanently remove data and
refuse to run without --yes. Only pass it when the operator asked for that
deletion by name.

Discovery:
  ait workspaces                       List workspaces the key can access,
                                       each with its memory entries, agent
                                       runner (agentRunner) and effort
                                       (agentEffort; null = default)
  ait whoami                           Show the user this key acts as, and
                                       the key (apiKey: id and name)
  ait integrations                     Platforms connected for publishing

Asking a person (one command, returns at once):
  ait ask --title <t> --question <text> --pick <option> --why <text>
      --option <text> [--option <text> ...] [--on-yes <text>]
      [--media <file> ...] [--context '<json object>']
      Creates a review-only task in review holding one card. --title is its
      heading: a few words naming the decision (at most 120 characters).
      The body is the question, the options considered, your pick with its
      reason, and what you will do on a yes, in that order; background goes
      in --question or --why, which take Markdown. Each --media file (at most 10, no two
      with the same filename) is uploaded, attached to that card and
      embedded in its body.
      --context is stored on the task, so you can find your place again
      later with task get. Prints taskId, status and url; it does not
      wait for the answer. The person approves (yes), rejects with a
      comment (no), or just comments. Read it with:
      ait events --wait 25 --mine (task.published = yes, task.rejected =
      no, task.commented = a comment, still in review). Reply on the task
      with ait task comment — the reviewer is notified that you replied.
      Repeat --option for each option (at least two; --pick must be one).

Tasks (the review-gate loop):
  ait task create --title <t>          Create a task
      --platforms x,linkedin,...       Required: at least one destination
                                       (unless --review-only)
      [--instructions <text>]
      [--publish-mode manual|immediate|scheduled] [--publish-at <ISO date>]
      Omitted --publish-mode falls back to the workspace's default publish
      mode; scheduled without --publish-at auto-schedules at approval.
      [--no-review] [--claim] [--skills <names or ids>] [--assign <userId|me>]
      --claim creates the task already claimed (status "working") so the
      built-in worker never picks it up — use it when YOU will generate the
      content, then: task add-content → task complete.
      --skills accepts skill names or ids (see \`ait skills list\`). Omit it
      to attach the workspace's default skills; --skills "" attaches none.
      --assign gives the task to a workspace member; the built-in worker
      skips assigned tasks and the assignee works them.
      [--review-only]                  The task's output is the reviewer's
      decision (approve/reject + comment), not a post: it takes no
      --platforms and publishes to the workspace's decision feed. Make the
      decision one "card" (title + Markdown body) with its images/videos
      attached to it and embedded by filename: ![](frame.png) for an image,
      [label](clip.mp4) for a video. A "media" item (images/videos, each
      with an optional "caption") is for a pure gallery. Omit destinations.
      Approving publishes it within about a minute and it ends at "published";
      rejecting sends it back to "todo", assigned to you. Wait for the
      answer with: ait events --wait 60 --mine (task.published = yes,
      task.rejected = no, task.commented = a comment, still in review).
  ait task submit --title <t> --body <text>
      [--type <contentType>] [--media '<json array>'] [same flags as create]
      [--link-url <url>] [--link-action learn_more|book|order|buy|sign_up]
      [--topic <topic>] [--ai-disclosed] [--destinations x,...]
      One-shot: creates the task WITH finished content — it skips todo/working
      and lands directly in the human review queue. Without --assign it is
      assigned to you and owned by this API key: a rejection comes back to
      this key alone (events --mine, ait run), never to the built-in worker.
      --items '<json array>'           Several items instead of the single-post
                                       flags, each as in task add-content. A
                                       review-only submit is one card that
                                       embeds its media by filename:
                                       --review-only --items '[{"contentType":
                                       "card","title":"Claim","body":"...
                                       ![Frame 1](frame.png)","media":[{"type":
                                       "image","fileId":"<id>"}]}]'
  ait task list [--status <s>] [--mine] [--limit <n>] [--offset <n>]
      [--platform <p>] [--automation <automationId>]
      [--publish-after <ISO date>] [--publish-before <ISO date>]
      One compact row per task (id, title, status, publish timing, platforms,
      automationId, summary, url) — no instructions, content, or logs.
      --mine filters to tasks assigned to you (find your agent's work with
      --mine --status todo). --platform matches an entry of the task's
      platforms (x, linkedin, rss:news). --publish-after/--publish-before
      window on the scheduled publish time.
                                       Statuses: todo working review approved
                                       publishing published publish_failed
                                       deleted failed
  ait task find [same flags as task list]
      The same rows as task list. In a chat client, list_tasks also shows the
      list to the user and find_tasks shows nothing; from this CLI they match.
  ait task get <taskId>                Full task detail, incl. reviewer comments
      [--types x,article]              and the memory entries to apply (no run
      [--body-preview <n>]             logs). --types returns only those content
                                       types' items; --body-preview cuts each
                                       body to its first n characters.
  ait task logs <taskId> [--max-chars <n>]
                                       The end of the task's last agent run
                                       log (default 4000 characters, max 50000)
  ait task update <taskId>             Patch task fields (admin keys)
      [--title <t>] [--instructions <text>] [--platforms x,linkedin,...]
      [--publish-mode manual|immediate|scheduled] [--publish-at <ISO date>]
      [--clear-publish-at] [--review] [--no-review]
      [--skills <names or ids>]
                                       Only provided flags are changed.
                                       --skills replaces the task's own skills;
                                       --skills "" detaches them. A task made by
                                       an automation still gets the
                                       automation's skills.
                                       --review turns the gate back on;
                                       --clear-publish-at drops a scheduled time
                                       (the task does not need to be approved).
  ait task links <taskId>              Published post URLs for a task
  ait task claim-next                  Atomically claim the oldest todo task;
                                       returns it with its memory entries.
                                       Skips tasks another of your API keys
                                       owns (one key is one agent)
  ait task claim <taskId>              Claim a specific todo task (also moves
                                       one another of your keys owns)
  ait task add-content <taskId>        Add generated content to a claimed task
      [--body <text>] [--type <contentType>] [--title <t>]
      [--media '<json array>'] [--sort-order <n>]
      [--destinations rss:news,ghost]  Where this item publishes. Omitted,
                                       it comes from the task's platforms.
      [--link-url <url>] [--link-action learn_more|book|order|buy|sign_up]
      --link-url is where the post sends readers; Google Business Profile
      publishes it as the post's button, which --link-action names (default
      learn_more = "Learn more"). Set it to the page the post is about — the
      blog article it summarizes, a product, booking, or signup page.
      [--topic <topic>]                Threads only: the post's one topic.
                                       Threads has no hashtags — set the
                                       topic here (no #, 1-50 chars, no . or
                                       &), never as a #tag in the body.
                                       First post of a thread only.
      [--ai-disclosed]                 Declare this item's media as
                                       AI-generated even though the workspace
                                       didn't generate it (e.g. an upload from
                                       an outside tool). Media generated in
                                       this workspace is disclosed
                                       automatically — only needed for
                                       outside-generated uploads.
      --media items are [{"type":"image|video|audio|document","fileId":"<id>"}]
      — get a fileId from "ait upload-url"; URLs are not accepted.
      --items '<json array>'           Several posts in ONE call: each entry
                                       has the single-post fields (body, type
                                       as contentType, title, media, sortOrder,
                                       destinations, linkUrl, linkAction,
                                       topicTag, aiDisclosed). A
                                       thread is one call with
                                       sortOrder 0, 1, 2...; all-or-nothing —
                                       a bad item means nothing is added and
                                       the error names it by index. Items that
                                       omit sortOrder are numbered by position
                                       within their contentType. Not combined
                                       with the single-post flags.
      For --type youtube, an image in --media alongside the video becomes the
      video's custom thumbnail (match the video's shape: 16:9, or 9:16 for a
      Short). Any image format works; it is converted if YouTube won't take it.
  ait task update-content <taskId> <contentItemId>
      [--body <text>] [--title <t>] [--media '<json array>']
      [--replace <old text> --with <new text>] [--edits '<json array>']
      [--link-url <url>] [--link-action learn_more|book|order|buy|sign_up]
      [--clear-link] [--topic <topic>] [--clear-topic]
      [--ai-disclosed | --ai-disclosed=false] [--destinations x,...]
                                       Rewrite a content item in place.
                                       --replace/--with changes one passage of
                                       the body without resending the rest;
                                       --edits takes several as
                                       [{"oldText":"...","newText":"..."}],
                                       applied in order. Each old text must
                                       match the body exactly once, or nothing
                                       changes. Not combined with --body.
                                       Omit --media to leave attachments;
                                       --media '[]' clears them. --clear-link
                                       removes the item's link and button;
                                       --clear-topic removes a Threads topic.
                                       --ai-disclosed declares the item's
                                       media as AI-generated even though the
                                       workspace didn't generate it;
                                       --ai-disclosed=false retracts a wrong
                                       declaration (it never suppresses a
                                       disclosure provenance already found).
  ait task delete-content <taskId> <contentItemId> --yes
  ait task clear-content <taskId> --yes
                                       Remove every content item from a task
  ait task complete <taskId>           Finish work (status → review/approved)
  ait task comment <taskId> --comment <text> [--file-ids <csv>]
                                       Leave a note for the human reviewer.
                                       --file-ids attaches workspace files
                                       (ids must belong to this workspace).
  ait task next-review                 Next task waiting for human review
  ait task approve <taskId>            Approve (reviewer/admin keys)
      [--tiktok '<json>']              Required for TikTok tasks: the operator's Post to
                                       TikTok visibility and interaction choices. Ask for
                                       them; never pick a privacy level yourself.
  ait task reject <taskId> [--comment <text>]
  ait task unapprove <taskId> [--comment <text>]
                                       Undo an approval: back to review, work
                                       kept. Use reject to have it redone.
  ait task publish <taskId> [--platforms a,b]
  ait task schedule <taskId> [<taskId> ...] --at <ISO date> | --auto | --clear
                                       Schedule an approved task to publish
                                       later; --auto picks the next open slot
                                       per the workspace's scheduling rules;
                                       --clear returns it to manual. Several
                                       taskIds are scheduled in ONE call, in
                                       order (each --auto takes the next slot).
  ait task schedule --tasks '<json array>'
                                       Several tasks, each with its own time:
                                       [{"taskId":"<id>","publishAt":"<ISO date>"
                                       | "auto" | null}]. One row comes back per
                                       entry; a failed entry carries its error
                                       and never blocks the others.
  ait task delete <taskId> --yes

Calendar:
  ait calendar [--start <ISO date>] [--end <ISO date>]
                                       What is scheduled, going out, or was
                                       published: automation runs, pending,
                                       scheduled and published posts, in time
                                       order. Default range: now to 7 days
                                       out; at most 90 days. Use it for "what
                                       goes out this week"; use task list for
                                       everything else.

Events (what people did to your tasks):
  ait events [--after <cursor>] [--wait <seconds>] [--mine]
                                       Approvals, rejections, comments,
                                       unapprovals and assignments, oldest
                                       first. Pass the cursor from the last
                                       read as --after; with none, the feed
                                       starts from now. --wait holds the call
                                       until an event arrives (25 seconds at
                                       most). --mine keeps only tasks this
                                       API key created or claimed, or that
                                       are assigned to you; task.rejected
                                       only when this key owns the task
                                       (task.agent names the owner).

Runner (start your own agent when a person acts on its tasks):
  ait run [flags] -- <command> [args...]
                                       Long-running. Reads the event feed and
                                       starts <command> once per event: the
                                       event JSON on stdin; AIT_EVENT_TYPE,
                                       AIT_EVENT_ID, AIT_TASK_ID, AIT_TASK_URL,
                                       AIT_WORKSPACE and AIT_TASK_STATE_DIR (a
                                       folder kept per task between events) in
                                       its environment, with the API key passed
                                       through. Events this key caused are
                                       skipped. Events for one task run one at
                                       a time, in order. An event is done when
                                       the command exits 0; a failing command
                                       is tried 3 times, then the runner
                                       comments on the task and moves on.
      [--all]                          Every event in the workspace (default:
                                       only this key's tasks, as --mine)
      [--concurrency <n>]              Tasks run at the same time (default 1)
      [--timeout <minutes>]            Stop a command that runs longer; counts
                                       as a failure (default: no limit)
      [--grace <seconds>]              How long a stopped command gets between
                                       SIGTERM and SIGKILL (default 30)
      [--state <path>]                 Progress file (default
                                       ~/.config/automate-it/run/<workspace>.json).
                                       Unfinished events run again after a
                                       restart; one runner per state file.

Skills (workspace voice, formatting rules, bundled reference files):
  ait skills list                      id, name, description, isDefault for
                                       each skill
  ait skills get <skillId>             Full instructions, memory entries,
                                       bundled file ids
  ait skills create --name <n>         [--description <text>]
      [--instructions <text>] [--file-ids <csv>] [--folder-ids <csv>]
      [--default]                      --default attaches the skill to every
                                       new task and automation created
                                       without --skills
                                       Instructions capped at 24,000 characters;
                                       name must be unique in the workspace
  ait skills update <skillId>          [--name <n>] [--description <text>]
      [--instructions <text>] [--file-ids <csv>] [--folder-ids <csv>]
      [--default | --default=false]    Existing tasks and automations keep
                                       their skills either way
                                       Only provided fields are changed
  ait skills delete <skillId> --yes    Fails if an automation or active task
                                       still references the skill

Automations:
  ait automation create --name <n>     [--instructions <text>]
      --platforms x,... [--schedule <json>] [--no-review]
      [--skills <names or ids>]        --platforms is required. Omit
                                       --skills for the workspace's default
                                       skills; --skills "" attaches none
  ait automation list                  pausedForReview is true while an
                                       automation has paused itself because
                                       pendingReviewCount posts await review;
                                       reviewing one resumes it
  ait automation get <automationId>    Full detail, including memory entries
  ait automation update <automationId> [--name <n>] [--instructions <text>]
      [--platforms x,...] [--schedule <json>]
  ait automation delete <automationId> --yes
                                       Also deletes its unfinished tasks (to
                                       do, in progress, in review); approved
                                       and published tasks are kept
  ait automation run <automationId>    Trigger now; returns the spawned task
  ait automation pause <automationId>  Stops new tasks from being created;
                                       existing tasks still publish, Run Now
                                       still works
  ait automation resume <automationId> Resumes at the next slot; missed runs
                                       are not backfilled

Files:
  ait upload-url --filename <f> --mime-type <m>
                                       Presigned upload URL for media
  ait files upload-status <fileId>     After the PUT: pending, ready, or
                                       rejected with the reason
  ait files import <url> [--filename <f>] [--folder <folderId>]
                                       Copy the file at a download link into
                                       the workspace; returns its fileId
  ait files list [--search <s>] [--mime-type <m>] [--limit <n>]
  ait files download-url <fileId> [--expires-in <seconds>]
                                       Presigned URL — download it yourself
  ait files move <fileId> [--folder <folderId>]
                                       Move into a folder; omit --folder for
                                       the workspace root
  ait files copy <fileId> [--folder <folderId>]
                                       Duplicate the file (new file + object)

Folders:
  ait folders list [--parent <folderId>] [--root]
                                       --root lists top-level folders only
  ait folders create --name <n> [--parent <folderId>]
  ait folders rename <folderId> --name <n>
  ait folders delete <folderId> --yes  Also deletes every file and nested
                                       folder inside it

Composing posts:
  ait limits [--platform <p>]          Text limits for every platform, or one.
       [--text <draft>]                With --text, returns the draft's length
                                       under that platform's counting rule and
                                       whether it fits. Platforms count
                                       differently: X counts a URL as 23 and
                                       emoji as 2, Threads counts emoji as
                                       UTF-8 bytes, Bluesky counts graphemes.
  ait shorten <url> [--title <t>]      Shorten a link for a post

All workspace commands accept --workspace <id>.

Output: tool results may include a human-readable status line before the
JSON. Pass --json to print only the JSON value, pipable to jq.`;

export class CliError extends Error {}

/** A request that got no usable answer: the network, a timeout, or a server error. Worth retrying. */
export class RequestError extends CliError {}

/** A request the server refused, carrying the HTTP status for a caller that acts on it. */
export class HttpStatusError extends CliError {
  constructor(message, status) {
    super(message);
    this.status = status;
  }
}

const BOOLEAN_FLAGS = new Set(["all", "no-review", "review", "claim", "mine", "clear", "clear-publish-at", "auto", "help", "yes", "root", "json", "clear-link", "clear-topic", "ai-disclosed", "default", "review-only"]);

// MCP tools that permanently remove data, keyed to what they destroy. Keyed by
// tool rather than by command so the gate lives next to the thing that does
// the damage — a second command routing to one of these inherits it.
const DESTRUCTIVE_TOOLS = new Map([
  ["delete_task", "delete the task and everything attached to it"],
  ["delete_content_item", "delete the content item"],
  ["clear_task_content", "remove every content item from the task"],
  ["delete_automation", "delete the automation and its unfinished tasks (to do, in progress, in review); approved and published tasks are kept"],
  ["delete_folder", "delete the folder and every file and folder inside it"],
  ["delete_skill", "delete the skill"],
]);

/** Destructive tools need an explicit --yes; nothing else is affected. */
function requireConfirmation(flags, toolName) {
  const effect = DESTRUCTIVE_TOOLS.get(toolName);
  if (!effect || flags.yes === true) return;
  throw new CliError(
    `Refusing to run without --yes: this would ${effect}. It cannot be undone — confirm with the operator, then re-run with --yes.`
  );
}

/**
 * Flags are last-one-wins; `lists` keeps every value of a flag in order, for
 * the flags a command takes more than once (ait ask --option/--media).
 */
export function parseArgs(argv) {
  const positional = [];
  const flags = {};
  const lists = {};
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (!arg.startsWith("--")) {
      positional.push(arg);
      continue;
    }
    let key = arg.slice(2);
    let value;
    const eq = key.indexOf("=");
    if (eq !== -1) {
      value = key.slice(eq + 1);
      key = key.slice(0, eq);
      if (BOOLEAN_FLAGS.has(key)) value = value !== "false";
    } else if (BOOLEAN_FLAGS.has(key)) {
      value = true;
    } else {
      value = argv[++i];
      if (value === undefined) throw new CliError(`Missing value for --${key}`);
    }
    flags[key] = value;
    (lists[key] ??= []).push(value);
  }
  return { positional, flags, lists };
}

function csv(value) {
  if (!value) return [];
  return String(value)
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
}

/** --topic as the Threads topicTag field it sets, when given. */
function topicArgs(flags) {
  return flags.topic !== undefined ? { topicTag: flags.topic } : {};
}

/** --link-url / --link-action as the content fields they set, when given. */
function linkArgs(flags) {
  return {
    ...(flags["link-url"] !== undefined ? { linkUrl: flags["link-url"] } : {}),
    ...(flags["link-action"] !== undefined ? { linkAction: flags["link-action"] } : {}),
  };
}

/** --ai-disclosed as the content field it sets, when given. */
function aiDisclosedArgs(flags) {
  return flags["ai-disclosed"] !== undefined ? { aiDisclosed: flags["ai-disclosed"] } : {};
}

function parseJsonFlag(value, flagName) {
  try {
    return JSON.parse(value);
  } catch {
    throw new CliError(`--${flagName} must be valid JSON`);
  }
}

// Tool results are text designed for agent consumption; some prefix JSON
// with a status line ("Successfully created task:\n{...}"). This pulls the
// first JSON value out of such text.
export function extractJson(text) {
  try {
    return JSON.parse(text);
  } catch {
    // fall through to bracket scan
  }
  const candidates = ["{", "["]
    .map((ch) => text.indexOf(ch))
    .filter((i) => i !== -1);
  if (candidates.length === 0) return null;
  try {
    return JSON.parse(text.slice(Math.min(...candidates)));
  } catch {
    return null;
  }
}

export function formatOutput(result, jsonOnly) {
  let output = typeof result === "string" ? result : JSON.stringify(result, null, 2);
  if (jsonOnly) {
    const extracted = extractJson(output);
    if (extracted !== null) output = JSON.stringify(extracted, null, 2);
  }
  return output;
}

function parseRpcResponse(contentType, text) {
  if (contentType.includes("text/event-stream")) {
    for (const line of text.split("\n")) {
      if (!line.startsWith("data:")) continue;
      let message;
      try {
        message = JSON.parse(line.slice(5).trim());
      } catch {
        continue;
      }
      if (message.result !== undefined || message.error !== undefined) return message;
    }
    throw new CliError("No JSON-RPC response found in MCP event stream");
  }
  try {
    return JSON.parse(text);
  } catch {
    throw new CliError(`Unparseable MCP response: ${text.slice(0, 200)}`);
  }
}

const LOCAL_HOSTNAMES = new Set(["localhost", "127.0.0.1", "[::1]"]);

function baseUrl(ctx) {
  const raw = (ctx.env.AUTOMATE_IT_API_URL || DEFAULT_API_URL).replace(/\/+$/, "");
  let url;
  try {
    url = new URL(raw);
  } catch {
    throw new CliError(`AUTOMATE_IT_API_URL is not a valid URL: "${raw}"`);
  }
  const isLocalHttp = url.protocol === "http:" && LOCAL_HOSTNAMES.has(url.hostname);
  if (url.protocol !== "https:" && !isLocalHttp) {
    throw new CliError(
      `AUTOMATE_IT_API_URL must use https:// (plain http:// is only allowed for localhost, ` +
        `127.0.0.1, or [::1]) to avoid sending the API key to a plaintext endpoint: "${raw}"`
    );
  }
  return raw;
}

function apiKey(ctx) {
  const key = ctx.env.AUTOMATE_IT_API_KEY;
  if (!key) {
    throw new CliError(
      "AUTOMATE_IT_API_KEY is not set. Ask the operator to create an API key in Automate It (Profile → API keys) " +
        "and load it from their runtime's secret store or a mode-600 env file — not an interactive shell export."
    );
  }
  return key;
}

/**
 * An abort signal for one request: the timeout, plus the caller's signal when
 * there is one. Built by hand because AbortSignal.any needs Node 20.
 */
function requestSignal(timeoutMs, signal) {
  const timeout = AbortSignal.timeout(timeoutMs);
  if (!signal) return { signal: timeout, done: () => {} };
  const controller = new AbortController();
  const abort = () => controller.abort();
  if (signal.aborted) abort();
  signal.addEventListener("abort", abort);
  timeout.addEventListener("abort", abort);
  return {
    signal: controller.signal,
    done: () => {
      signal.removeEventListener("abort", abort);
      timeout.removeEventListener("abort", abort);
    },
  };
}

async function mcpRequest(ctx, method, params, timeoutMs = REQUEST_TIMEOUT_MS, signal) {
  const url = `${baseUrl(ctx)}/mcp`;
  const headers = {
    Authorization: `Bearer ${apiKey(ctx)}`,
    "Content-Type": "application/json",
    Accept: "application/json, text/event-stream",
  };
  const request = requestSignal(timeoutMs, signal);
  let res;
  let text;
  try {
    res = await ctx.fetchFn(url, {
      method: "POST",
      headers,
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
      signal: request.signal,
    });
    text = await res.text();
  } catch (err) {
    throw new RequestError(`Request to ${url} failed: ${err?.message || err}`);
  } finally {
    request.done();
  }
  if (!res.ok) {
    const detail = extractJson(text)?.error ?? text.slice(0, 200) ?? res.statusText;
    const Failure = res.status >= 500 || res.status === 429 ? RequestError : CliError;
    throw new Failure(`MCP HTTP ${res.status}: ${typeof detail === "string" ? detail : JSON.stringify(detail)}`);
  }
  const message = parseRpcResponse(res.headers.get("content-type") || "", text);
  if (message.error) {
    throw new CliError(`MCP error ${message.error.code}: ${message.error.message}`);
  }
  return message.result;
}

/**
 * One read of the task event feed over REST (GET /api/workspaces/:id/events).
 * `ait run` reads here and not through the list_task_events tool because the
 * HTTP status says what kind of failure it was: a RequestError (the network,
 * 5xx, 429) is worth retrying, and an HttpStatusError carries the refusal's
 * status, 410 for a cursor past the feed's retention.
 */
async function readEventFeed(ctx, workspaceId, { after, mine }, timeoutMs, signal) {
  const query = new URLSearchParams({ wait: String(FEED_WAIT_SECONDS) });
  if (after) query.set("after", after);
  if (mine) query.set("mine", "true");
  const url = `${baseUrl(ctx)}/api/workspaces/${encodeURIComponent(workspaceId)}/events`;
  const request = requestSignal(timeoutMs, signal);
  let res;
  let text;
  try {
    res = await ctx.fetchFn(`${url}?${query}`, {
      headers: { Authorization: `Bearer ${apiKey(ctx)}`, Accept: "application/json" },
      signal: request.signal,
    });
    text = await res.text();
  } catch (err) {
    throw new RequestError(`Request to ${url} failed: ${err?.message || err}`);
  } finally {
    request.done();
  }
  if (!res.ok) {
    const detail = extractJson(text)?.error ?? text.slice(0, 200) ?? res.statusText;
    const message = `HTTP ${res.status}: ${typeof detail === "string" ? detail : JSON.stringify(detail)}`;
    if (res.status >= 500 || res.status === 429) throw new RequestError(message);
    throw new HttpStatusError(message, res.status);
  }
  const page = extractJson(text);
  if (!page || !Array.isArray(page.events) || typeof page.cursor !== "string") {
    throw new RequestError(`unexpected event feed response: ${text.slice(0, 200)}`);
  }
  return page;
}

async function callTool(ctx, name, args, timeoutMs, signal) {
  const result = await mcpRequest(ctx, "tools/call", { name, arguments: args }, timeoutMs, signal);
  const text = (result?.content ?? [])
    .filter((c) => c.type === "text")
    .map((c) => c.text)
    .join("\n");
  if (result?.isError) throw new CliError(text || `Tool ${name} failed`);
  return text;
}

async function resolveWorkspace(ctx, flags) {
  if (flags.workspace) return flags.workspace;
  if (ctx.env.AUTOMATE_IT_WORKSPACE) return ctx.env.AUTOMATE_IT_WORKSPACE;
  const workspaces = extractJson(await callTool(ctx, "list_workspaces", {}));
  if (!Array.isArray(workspaces) || workspaces.length === 0) {
    throw new CliError("This API key has no workspaces.");
  }
  if (workspaces.length === 1) return workspaces[0].id;
  const options = workspaces.map((w) => `${w.id} (${w.name})`).join(", ");
  throw new CliError(
    `Multiple workspaces available — pass --workspace <id> or set AUTOMATE_IT_WORKSPACE. Options: ${options}`
  );
}

export function shapeLinks(task) {
  const results = Array.isArray(task?.publishResults) ? task.publishResults : [];
  return {
    taskId: task?.id ?? null,
    status: task?.status ?? null,
    links: results.map((r) => ({
      platform: r.platform ?? null,
      postUrl: r.postUrl ?? null,
      postId: r.postId ?? null,
    })),
  };
}

/** Fields shared by `task create` and `task submit`. */
function buildCreateTaskArgs(flags) {
  if (!flags.title) throw new CliError("--title is required for task create");
  const publishMode = flags["publish-mode"];
  if (publishMode && !PUBLISH_MODES.includes(publishMode)) {
    throw new CliError(`--publish-mode must be one of: ${PUBLISH_MODES.join(", ")}`);
  }
  const reviewOnly = flags["review-only"] === true;
  return {
    title: flags.title,
    ...(flags.instructions ? { instructions: flags.instructions } : {}),
    ...(reviewOnly ? { reviewOnly: true } : {}),
    // A review-only task names no platforms; the server refuses any it is sent.
    ...(reviewOnly && flags.platforms === undefined ? {} : { platforms: csv(flags["platforms"]) }),
    ...(publishMode ? { publishMode } : {}),
    ...(flags["publish-at"] ? { publishAt: flags["publish-at"] } : {}),
    requiresReview: flags["no-review"] !== true,
  };
}

/** A date flag as the ISO string the server's datetime inputs take. */
function isoDateFlag(value, name) {
  const date = new Date(value);
  if (isNaN(date.getTime())) throw new CliError(`--${name} is not a valid date: ${value}`);
  return date.toISOString();
}

function requirePositional(rest, name, usage) {
  const value = rest[0];
  if (!value) throw new CliError(`Usage: ${usage} — missing <${name}>`);
  return value;
}

function requirePositionalAt(rest, index, name, usage) {
  const value = rest[index];
  if (!value) throw new CliError(`Usage: ${usage} — missing <${name}>`);
  return value;
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Turn `--skills "brand-voice,<uuid>"` into skill ids. Agents know skills by
 * name, so anything that isn't already a uuid is looked up via list_skills.
 */
async function resolveSkillIds(ctx, workspaceId, value) {
  const entries = csv(value);
  if (entries.length === 0) return [];

  const needsLookup = entries.some((entry) => !UUID_RE.test(entry));
  if (!needsLookup) return entries;

  const text = await callTool(ctx, "list_skills", { workspaceId });
  const skills = extractJson(text);
  if (!Array.isArray(skills)) {
    throw new CliError(`No skills in this workspace to match ${entries.filter((e) => !UUID_RE.test(e)).join(", ")}`);
  }

  return entries.map((entry) => {
    if (UUID_RE.test(entry)) return entry;
    const match = skills.find((skill) => skill.name?.toLowerCase() === entry.toLowerCase());
    if (!match) {
      throw new CliError(`Unknown skill "${entry}". Available: ${skills.map((s) => s.name).join(", ") || "(none)"}`);
    }
    return match.id;
  });
}

/** Upload types `ait ask --media` recognizes, by file extension. */
const MEDIA_MIME_TYPES = {
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".gif": "image/gif",
  ".webp": "image/webp",
  ".mp4": "video/mp4",
  ".mov": "video/quicktime",
  ".webm": "video/webm",
};

/**
 * The card `ait ask` puts in front of the reviewer: the short title, then a
 * body with the question, the options considered, the pick with its reason, and
 * what happens on a yes — always in that order, so every question reads the same.
 */
export function buildAskCard({ title, question, options, pick, why, onYes, media = [] }) {
  const sections = [
    question,
    `**Options considered**\n${options.map((o) => `- ${o}`).join("\n")}`,
    `**My pick: ${pick}**\n${why}`,
    ...(onYes ? [`**If you say yes**\n${onYes}`] : []),
    ...(media.length > 0 ? [`**Media**\n\n${media.map(markdownMediaRef).join("\n\n")}`] : []),
  ];
  return {
    contentType: "card",
    title,
    body: sections.join("\n\n"),
    ...(media.length > 0 ? { media } : {}),
  };
}

/**
 * How a card body embeds one of its attached files by filename: an image
 * inline, a video as a link (the card plays its videos after the body).
 */
function markdownMediaRef({ type, filename }) {
  const dest = /[\s()<>]/.test(filename) ? `<${filename}>` : filename;
  return type === "video" ? `[${filename}](${dest})` : `![${filename}](${dest})`;
}

/** A card title is a heading; the server refuses one longer than this. */
const ASK_MAX_TITLE_LENGTH = 120;

/** Validates the ask flags and returns the card's fields; throws on a bad combination. */
function askCardFields(flags, lists) {
  for (const name of ["title", "question", "pick", "why"]) {
    if (typeof flags[name] !== "string" || !flags[name].trim()) {
      throw new CliError(`--${name} is required for ask`);
    }
  }
  // The server enforces the same cap (contentTypeRules.ts); checking here
  // refuses a long title before any --media file is uploaded.
  if (flags.title.trim().length > ASK_MAX_TITLE_LENGTH) {
    throw new CliError(`--title must be at most ${ASK_MAX_TITLE_LENGTH} characters: it is shown as a heading. Put the detail in --question`);
  }
  const options = (lists.option ?? []).map((o) => String(o).trim()).filter(Boolean);
  if (options.length < 2) {
    throw new CliError("ask needs at least two --option flags: the options you considered");
  }
  const pick = flags.pick.trim();
  if (!options.includes(pick)) {
    throw new CliError(`--pick must be one of the --option values (${options.join(", ")})`);
  }
  // The card body references each file by filename, so two files sharing one
  // would both render as whichever was attached last.
  const seen = new Set();
  for (const path of lists.media ?? []) {
    const name = basename(path);
    if (seen.has(name)) {
      throw new CliError(`--media files must have different filenames; "${name}" is given more than once`);
    }
    seen.add(name);
  }
  const onYes = typeof flags["on-yes"] === "string" && flags["on-yes"].trim() ? flags["on-yes"].trim() : undefined;
  return { title: flags.title.trim(), question: flags.question.trim(), options, pick, why: flags.why.trim(), onYes };
}

/** Uploads one local file through get_upload_url and returns its media entry. */
async function uploadMediaFile(ctx, workspaceId, path) {
  const mimeType = MEDIA_MIME_TYPES[extname(path).toLowerCase()];
  if (!mimeType) {
    throw new CliError(`--media ${path}: unsupported file type. Use one of ${Object.keys(MEDIA_MIME_TYPES).join(", ")}`);
  }
  let bytes;
  try {
    bytes = await ctx.readFileFn(path);
  } catch (err) {
    throw new CliError(`--media ${path}: ${err?.message || err}`);
  }
  const filename = basename(path);
  const started = extractJson(await callTool(ctx, "get_upload_url", { workspaceId, filename, mimeType }));
  if (!started?.uploadUrl || !started?.fileId) {
    throw new CliError(`--media ${path}: the server returned no upload URL`);
  }
  let res;
  try {
    res = await ctx.fetchFn(started.uploadUrl, {
      method: "PUT",
      headers: { "Content-Type": mimeType },
      body: bytes,
      signal: AbortSignal.timeout(IMPORT_TIMEOUT_MS),
    });
  } catch (err) {
    throw new CliError(`--media ${path}: upload failed: ${err?.message || err}`);
  }
  if (!res.ok) throw new CliError(`--media ${path}: upload failed with HTTP ${res.status}`);
  return { type: mimeType.startsWith("video/") ? "video" : "image", fileId: started.fileId, filename };
}

export async function runCommand(argv, opts = {}) {
  const ctx = {
    fetchFn: opts.fetchFn || globalThis.fetch,
    env: opts.env || process.env,
    readFileFn: opts.readFileFn || readFile,
  };
  const { positional, flags, lists } = parseArgs(argv);
  const [resource, action, ...rest] = positional;

  if (!resource || resource === "help" || flags.help === true) {
    return USAGE;
  }

  const SINGLE_WORD_COMMANDS = new Set([
    "workspaces",
    "whoami",
    "upload-url",
    "integrations",
    "limits",
    "shorten",
    "calendar",
    "events",
    "ask",
  ]);
  const command = SINGLE_WORD_COMMANDS.has(resource)
    ? resource
    : [resource, action].filter(Boolean).join(" ");

  switch (command) {
    case "workspaces":
      return callTool(ctx, "list_workspaces", {});

    case "whoami":
      return callTool(ctx, "get_clerk_user_data", {});

    case "upload-url": {
      if (!flags.filename || !flags["mime-type"]) {
        throw new CliError("--filename and --mime-type are required for upload-url");
      }
      const workspaceId = await resolveWorkspace(ctx, flags);
      return callTool(ctx, "get_upload_url", {
        workspaceId,
        filename: flags.filename,
        mimeType: flags["mime-type"],
      });
    }

    case "ask": {
      const fields = askCardFields(flags, lists);
      const context = flags.context !== undefined ? parseJsonFlag(flags.context, "context") : undefined;
      if (context !== undefined && (context === null || typeof context !== "object" || Array.isArray(context))) {
        throw new CliError("--context must be a JSON object");
      }
      const workspaceId = await resolveWorkspace(ctx, flags);
      const media = [];
      for (const path of lists.media ?? []) {
        media.push(await uploadMediaFile(ctx, workspaceId, path));
      }
      const text = await callTool(ctx, "create_task", {
        workspaceId,
        title: fields.title,
        reviewOnly: true,
        requiresReview: true,
        ...(context !== undefined ? { context } : {}),
        content: [buildAskCard({ ...fields, media })],
      });
      const task = extractJson(text);
      if (!task?.id) return text;
      return { taskId: task.id, status: task.status ?? null, url: task.url ?? null };
    }

    case "task create": {
      const workspaceId = await resolveWorkspace(ctx, flags);
      const skillIds = await resolveSkillIds(ctx, workspaceId, flags.skills);
      return callTool(ctx, "create_task", {
        workspaceId,
        ...buildCreateTaskArgs(flags),
        ...(flags.claim === true ? { claim: true } : {}),
        ...(flags.assign ? { assignToUserId: flags.assign } : {}),
        ...(flags.skills !== undefined ? { skillIds } : {}),
      });
    }

    case "task submit": {
      if (flags.items !== undefined) {
        const singleFlags = ["body", "media", "type", "link-url", "link-action", "topic", "ai-disclosed", "destinations"].filter((f) => flags[f] !== undefined);
        if (singleFlags.length > 0) {
          throw new CliError(
            `task submit takes either --items or the single-post flags (${singleFlags.map((f) => `--${f}`).join(", ")}), not both`
          );
        }
        const items = parseJsonFlag(flags.items, "items");
        if (!Array.isArray(items) || items.length === 0) {
          throw new CliError("--items must be a non-empty JSON array of content items");
        }
        const workspaceId = await resolveWorkspace(ctx, flags);
        const skillIds = await resolveSkillIds(ctx, workspaceId, flags.skills);
        return callTool(ctx, "create_task", {
          workspaceId,
          ...buildCreateTaskArgs(flags),
          ...(flags.assign ? { assignToUserId: flags.assign } : {}),
          ...(flags.skills !== undefined ? { skillIds } : {}),
          content: items,
        });
      }
      if (!flags.body && !flags.media) {
        throw new CliError("task submit requires --body and/or --media, or --items (finished content)");
      }
      const workspaceId = await resolveWorkspace(ctx, flags);
      const skillIds = await resolveSkillIds(ctx, workspaceId, flags.skills);
      return callTool(ctx, "create_task", {
        workspaceId,
        ...buildCreateTaskArgs(flags),
        ...(flags.assign ? { assignToUserId: flags.assign } : {}),
        ...(flags.skills !== undefined ? { skillIds } : {}),
        content: [
          {
            ...(flags.body ? { body: flags.body } : {}),
            ...(flags.type ? { contentType: flags.type } : {}),
            ...(flags.media ? { media: parseJsonFlag(flags.media, "media") } : {}),
            ...linkArgs(flags),
            ...topicArgs(flags),
            ...aiDisclosedArgs(flags),
            ...(flags.destinations !== undefined ? { destinations: csv(flags.destinations) } : {}),
          },
        ],
      });
    }

    case "task list":
    case "task find": {
      const workspaceId = await resolveWorkspace(ctx, flags);
      return callTool(ctx, command === "task find" ? "find_tasks" : "list_tasks", {
        workspaceId,
        ...(flags.status ? { status: flags.status } : {}),
        ...(flags.mine === true ? { assignedTo: "me" } : {}),
        ...(flags.platform ? { platform: flags.platform } : {}),
        ...(flags.automation ? { automationId: flags.automation } : {}),
        ...(flags["publish-after"] ? { publishAfter: isoDateFlag(flags["publish-after"], "publish-after") } : {}),
        ...(flags["publish-before"] ? { publishBefore: isoDateFlag(flags["publish-before"], "publish-before") } : {}),
        ...(flags.limit !== undefined ? { limit: Number(flags.limit) } : {}),
        ...(flags.offset !== undefined ? { offset: Number(flags.offset) } : {}),
      });
    }

    case "calendar": {
      const start = flags.start !== undefined ? isoDateFlag(flags.start, "start") : new Date().toISOString();
      const end = flags.end !== undefined
        ? isoDateFlag(flags.end, "end")
        : new Date(new Date(start).getTime() + 7 * 24 * 60 * 60 * 1000).toISOString();
      const workspaceId = await resolveWorkspace(ctx, flags);
      return callTool(ctx, "get_calendar", { workspaceId, startDate: start, endDate: end });
    }

    case "events": {
      const wait = flags.wait === undefined ? undefined : Number(flags.wait);
      if (wait !== undefined && (!Number.isFinite(wait) || wait < 0)) {
        throw new CliError("--wait must be a number of seconds, 0 or more");
      }
      const workspaceId = await resolveWorkspace(ctx, flags);
      return callTool(ctx, "list_task_events", {
        workspaceId,
        ...(flags.after ? { after: flags.after } : {}),
        ...(wait !== undefined ? { wait } : {}),
        ...(flags.mine === true ? { mine: true } : {}),
      });
    }

    case "task update": {
      const taskId = requirePositional(rest, "taskId", "ait task update <taskId> [flags]");
      const workspaceId = await resolveWorkspace(ctx, flags);
      const publishMode = flags["publish-mode"];
      if (publishMode && !PUBLISH_MODES.includes(publishMode)) {
        throw new CliError(`--publish-mode must be one of: ${PUBLISH_MODES.join(", ")}`);
      }
      if (flags.review === true && flags["no-review"] === true) {
        throw new CliError("Use only one of --review, --no-review");
      }
      if (flags["publish-at"] && flags["clear-publish-at"] === true) {
        throw new CliError("Use only one of --publish-at, --clear-publish-at");
      }
      let requiresReview;
      if (flags.review === true) requiresReview = true;
      else if (flags["no-review"] === true) requiresReview = false;
      let publishAt;
      if (flags["clear-publish-at"] === true) publishAt = null;
      else if (flags["publish-at"]) publishAt = flags["publish-at"];
      const skillIds = flags.skills !== undefined ? await resolveSkillIds(ctx, workspaceId, flags.skills) : undefined;
      return callTool(ctx, "update_task", {
        workspaceId,
        taskId,
        ...(flags.title ? { title: flags.title } : {}),
        ...(flags.instructions !== undefined ? { instructions: flags.instructions } : {}),
        ...(flags["platforms"] ? { platforms: csv(flags["platforms"]) } : {}),
        ...(publishMode ? { publishMode } : {}),
        ...(publishAt !== undefined ? { publishAt } : {}),
        ...(requiresReview !== undefined ? { requiresReview } : {}),
        ...(skillIds !== undefined ? { skillIds } : {}),
      });
    }

    case "task get":
    case "task links": {
      const taskId = requirePositional(rest, "taskId", `ait task ${action} <taskId>`);
      const workspaceId = await resolveWorkspace(ctx, flags);
      if (action === "get") {
        return callTool(ctx, "get_task", {
          workspaceId,
          taskId,
          ...(flags.types ? { contentTypes: csv(flags.types) } : {}),
          ...(flags["body-preview"] !== undefined ? { bodyPreview: Number(flags["body-preview"]) } : {}),
        });
      }
      // Links come from the task's publish results, so the bodies are left out.
      const text = await callTool(ctx, "get_task", { workspaceId, taskId, bodyPreview: 0 });
      const task = extractJson(text);
      if (!task) throw new CliError(`Could not parse task detail from MCP response: ${text.slice(0, 200)}`);
      return shapeLinks(task);
    }

    case "task logs": {
      const taskId = requirePositional(rest, "taskId", "ait task logs <taskId> [--max-chars <n>]");
      const workspaceId = await resolveWorkspace(ctx, flags);
      return callTool(ctx, "get_task_logs", {
        workspaceId,
        taskId,
        ...(flags["max-chars"] !== undefined ? { maxChars: Number(flags["max-chars"]) } : {}),
      });
    }

    case "task approve": {
      const taskId = requirePositional(rest, "taskId", "ait task approve <taskId> [--tiktok '<json>']");
      requireConfirmation(flags, "approve_task");
      const workspaceId = await resolveWorkspace(ctx, flags);
      return callTool(ctx, "approve_task", {
        workspaceId,
        taskId,
        ...(flags.tiktok ? { tiktok: parseJsonFlag(flags.tiktok, "tiktok") } : {}),
      });
    }

    case "task claim":
    case "task complete":
    case "task delete": {
      const toolByAction = {
        claim: "claim_task",
        complete: "complete_task",
        delete: "delete_task",
      };
      const taskId = requirePositional(rest, "taskId", `ait task ${action} <taskId>`);
      requireConfirmation(flags, toolByAction[action]);
      const workspaceId = await resolveWorkspace(ctx, flags);
      return callTool(ctx, toolByAction[action], { workspaceId, taskId });
    }

    case "task reject": {
      const taskId = requirePositional(rest, "taskId", "ait task reject <taskId> [--comment <text>]");
      const workspaceId = await resolveWorkspace(ctx, flags);
      return callTool(ctx, "reject_task", {
        workspaceId,
        taskId,
        ...(flags.comment ? { comment: flags.comment } : {}),
      });
    }

    case "task unapprove": {
      const taskId = requirePositional(rest, "taskId", "ait task unapprove <taskId> [--comment <text>]");
      const workspaceId = await resolveWorkspace(ctx, flags);
      return callTool(ctx, "unapprove_task", {
        workspaceId,
        taskId,
        ...(flags.comment ? { comment: flags.comment } : {}),
      });
    }

    case "task publish": {
      const taskId = requirePositional(rest, "taskId", "ait task publish <taskId> [--platforms a,b]");
      const workspaceId = await resolveWorkspace(ctx, flags);
      return callTool(ctx, "publish_task", {
        workspaceId,
        taskId,
        ...(flags.platforms ? { platforms: csv(flags.platforms) } : {}),
      });
    }

    case "task schedule": {
      const usage = "ait task schedule <taskId> [<taskId> ...] --at <ISO date> | --auto | --clear, or --tasks '<json array>'";
      if (flags.tasks !== undefined) {
        const conflicting = [rest.length > 0 ? "<taskId>" : null, flags.at ? "--at" : null, flags.auto === true ? "--auto" : null, flags.clear === true ? "--clear" : null].filter(Boolean);
        if (conflicting.length > 0) {
          throw new CliError(`task schedule takes either --tasks or task ids with --at/--auto/--clear, not both (got ${conflicting.join(", ")})`);
        }
        const tasks = parseJsonFlag(flags.tasks, "tasks");
        if (!Array.isArray(tasks) || tasks.length === 0) {
          throw new CliError("--tasks must be a non-empty JSON array of { taskId, publishAt }");
        }
        // Clock times go out in UTC, the same as --at, since the tool's schema takes only a Z suffix.
        const normalized = tasks.map((entry, index) => {
          if (!entry || typeof entry !== "object" || entry.publishAt === "auto" || entry.publishAt == null) return entry;
          const at = new Date(entry.publishAt);
          if (isNaN(at.getTime())) throw new CliError(`--tasks[${index}].publishAt is not a valid date: ${entry.publishAt}`);
          return { ...entry, publishAt: at.toISOString() };
        });
        const workspaceId = await resolveWorkspace(ctx, flags);
        return callTool(ctx, "schedule_task", { workspaceId, tasks: normalized });
      }
      const taskId = requirePositional(rest, "taskId", usage);
      const modes = [flags.at ? "--at" : null, flags.auto === true ? "--auto" : null, flags.clear === true ? "--clear" : null].filter(Boolean);
      if (modes.length > 1) {
        throw new CliError(`Use only one of --at, --auto, --clear (got ${modes.join(" and ")})`);
      }
      let publishAt = null;
      if (flags.auto === true) {
        publishAt = "auto";
      } else if (flags.clear !== true) {
        if (!flags.at) {
          throw new CliError("task schedule requires --at <ISO date>, --auto, or --clear");
        }
        const at = new Date(flags.at);
        if (isNaN(at.getTime())) throw new CliError(`--at is not a valid date: ${flags.at}`);
        publishAt = at.toISOString();
      }
      const workspaceId = await resolveWorkspace(ctx, flags);
      if (rest.length > 1) {
        return callTool(ctx, "schedule_task", { workspaceId, tasks: rest.map((id) => ({ taskId: id, publishAt })) });
      }
      return callTool(ctx, "schedule_task", { workspaceId, taskId, publishAt });
    }

    case "task add-content": {
      const taskId = requirePositional(rest, "taskId", "ait task add-content <taskId> --body <text> | --items '<json array>'");
      if (flags.items !== undefined) {
        // One call for every post; the server validates the batch together
        // and inserts it as one transaction.
        const singleFlags = ["body", "media", "type", "title", "sort-order", "destinations", "link-url", "link-action", "topic", "ai-disclosed"].filter((f) => flags[f] !== undefined);
        if (singleFlags.length > 0) {
          throw new CliError(
            `task add-content takes either --items or the single-post flags (${singleFlags.map((f) => `--${f}`).join(", ")}), not both`
          );
        }
        const items = parseJsonFlag(flags.items, "items");
        if (!Array.isArray(items) || items.length === 0) {
          throw new CliError("--items must be a non-empty JSON array of posts");
        }
        const workspaceId = await resolveWorkspace(ctx, flags);
        return callTool(ctx, "add_content_to_task", { workspaceId, taskId, items });
      }
      if (!flags.body && !flags.media) {
        throw new CliError("task add-content requires --body and/or --media (or --items for several posts)");
      }
      const workspaceId = await resolveWorkspace(ctx, flags);
      return callTool(ctx, "add_content_to_task", {
        workspaceId,
        taskId,
        ...(flags.title ? { title: flags.title } : {}),
        ...(flags.body ? { body: flags.body } : {}),
        ...(flags.type ? { contentType: flags.type } : {}),
        ...(flags.media ? { media: parseJsonFlag(flags.media, "media") } : {}),
        ...(flags["sort-order"] !== undefined ? { sortOrder: Number(flags["sort-order"]) } : {}),
        ...(flags.destinations !== undefined ? { destinations: csv(flags.destinations) } : {}),
        ...linkArgs(flags),
        ...topicArgs(flags),
        ...aiDisclosedArgs(flags),
      });
    }

    case "task next-review": {
      const workspaceId = await resolveWorkspace(ctx, flags);
      return callTool(ctx, "get_next_review_task", { workspaceId });
    }

    case "automation create": {
      if (!flags.name) throw new CliError("--name is required for automation create");
      const workspaceId = await resolveWorkspace(ctx, flags);
      const skillIds = await resolveSkillIds(ctx, workspaceId, flags.skills);
      return callTool(ctx, "create_automation", {
        workspaceId,
        name: flags.name,
        ...(flags.instructions ? { instructions: flags.instructions } : {}),
        platforms: csv(flags["platforms"]),
        ...(flags.schedule ? { schedule: parseJsonFlag(flags.schedule, "schedule") } : {}),
        requiresReview: flags["no-review"] !== true,
        ...(flags.skills !== undefined ? { skillIds } : {}),
      });
    }

    case "automation list": {
      const workspaceId = await resolveWorkspace(ctx, flags);
      return callTool(ctx, "list_automations", { workspaceId });
    }

    case "automation get":
    case "automation delete": {
      const automationId = requirePositional(rest, "automationId", `ait automation ${action} <automationId>`);
      const tool = action === "get" ? "get_automation" : "delete_automation";
      requireConfirmation(flags, tool);
      const workspaceId = await resolveWorkspace(ctx, flags);
      return callTool(ctx, tool, { workspaceId, automationId });
    }

    case "automation update": {
      const automationId = requirePositional(rest, "automationId", "ait automation update <automationId> [flags]");
      const workspaceId = await resolveWorkspace(ctx, flags);
      return callTool(ctx, "update_automation", {
        workspaceId,
        automationId,
        ...(flags.name ? { name: flags.name } : {}),
        ...(flags.instructions ? { instructions: flags.instructions } : {}),
        ...(flags["platforms"] ? { platforms: csv(flags["platforms"]) } : {}),
        ...(flags.schedule ? { schedule: parseJsonFlag(flags.schedule, "schedule") } : {}),
      });
    }

    case "automation run": {
      const automationId = requirePositional(rest, "automationId", "ait automation run <automationId>");
      const workspaceId = await resolveWorkspace(ctx, flags);
      return callTool(ctx, "run_automation", { workspaceId, automationId });
    }

    case "automation pause":
    case "automation resume": {
      const automationId = requirePositional(rest, "automationId", `ait automation ${action} <automationId>`);
      const tool = action === "pause" ? "pause_automation" : "resume_automation";
      const workspaceId = await resolveWorkspace(ctx, flags);
      return callTool(ctx, tool, { workspaceId, automationId });
    }

    case "task claim-next": {
      const workspaceId = await resolveWorkspace(ctx, flags);
      return callTool(ctx, "claim_next_task", { workspaceId });
    }

    case "task comment": {
      const taskId = requirePositional(rest, "taskId", 'ait task comment <taskId> --comment "..." [--file-ids <csv>]');
      if (!flags.comment) throw new CliError("--comment is required for task comment");
      const workspaceId = await resolveWorkspace(ctx, flags);
      return callTool(ctx, "add_task_comment", {
        workspaceId,
        taskId,
        comment: flags.comment,
        ...(flags["file-ids"] ? { fileIds: csv(flags["file-ids"]) } : {}),
      });
    }

    case "task update-content": {
      const usage = "ait task update-content <taskId> <contentItemId>";
      const taskId = requirePositionalAt(rest, 0, "taskId", usage);
      const contentItemId = requirePositionalAt(rest, 1, "contentItemId", usage);
      const fieldFlags = ["link-url", "link-action", "clear-link", "topic", "clear-topic", "ai-disclosed", "destinations"].filter((f) => flags[f] !== undefined);
      if ((flags.replace !== undefined) !== (flags.with !== undefined)) {
        throw new CliError("--replace and --with go together: --replace <old text> --with <new text>");
      }
      const editSources = [flags.body !== undefined ? "--body" : null, flags.replace !== undefined ? "--replace" : null, flags.edits !== undefined ? "--edits" : null].filter(Boolean);
      if (editSources.length > 1) {
        throw new CliError(`Use only one of --body, --replace/--with, --edits (got ${editSources.join(" and ")})`);
      }
      let bodyEdits;
      if (flags.replace !== undefined) {
        bodyEdits = [{ oldText: flags.replace, newText: flags.with }];
      } else if (flags.edits !== undefined) {
        bodyEdits = parseJsonFlag(flags.edits, "edits");
        if (!Array.isArray(bodyEdits) || bodyEdits.length === 0) {
          throw new CliError('--edits must be a non-empty JSON array of { "oldText", "newText" }');
        }
      }
      if (flags.body === undefined && bodyEdits === undefined && flags.title === undefined && flags.media === undefined && fieldFlags.length === 0) {
        throw new CliError(
          "at least one of --body, --replace/--with, --edits, --title, --media, --link-url, --link-action, --clear-link, --topic, --clear-topic, --ai-disclosed, or --destinations is required for task update-content"
        );
      }
      if (flags["clear-topic"] === true && flags.topic !== undefined) {
        throw new CliError("--clear-topic removes the topic; don't combine it with --topic");
      }
      if (flags["clear-link"] === true && (flags["link-url"] !== undefined || flags["link-action"] !== undefined)) {
        throw new CliError("--clear-link removes the link; don't combine it with --link-url or --link-action");
      }
      const workspaceId = await resolveWorkspace(ctx, flags);
      return callTool(ctx, "update_content_item", {
        workspaceId,
        taskId,
        contentItemId,
        ...(flags.body !== undefined ? { body: flags.body } : {}),
        ...(bodyEdits !== undefined ? { bodyEdits } : {}),
        ...(flags.title !== undefined ? { title: flags.title } : {}),
        ...(flags.media !== undefined ? { media: parseJsonFlag(flags.media, "media") } : {}),
        ...(flags["clear-link"] === true ? { linkUrl: null } : linkArgs(flags)),
        ...(flags["clear-topic"] === true ? { topicTag: null } : topicArgs(flags)),
        ...aiDisclosedArgs(flags),
        ...(flags.destinations !== undefined ? { destinations: csv(flags.destinations) } : {}),
      });
    }

    case "task delete-content": {
      const usage = "ait task delete-content <taskId> <contentItemId> --yes";
      const taskId = requirePositionalAt(rest, 0, "taskId", usage);
      const contentItemId = requirePositionalAt(rest, 1, "contentItemId", usage);
      requireConfirmation(flags, "delete_content_item");
      const workspaceId = await resolveWorkspace(ctx, flags);
      return callTool(ctx, "delete_content_item", { workspaceId, taskId, contentItemId });
    }

    case "task clear-content": {
      const taskId = requirePositional(rest, "taskId", "ait task clear-content <taskId> --yes");
      requireConfirmation(flags, "clear_task_content");
      const workspaceId = await resolveWorkspace(ctx, flags);
      return callTool(ctx, "clear_task_content", { workspaceId, taskId });
    }

    case "skills list": {
      const workspaceId = await resolveWorkspace(ctx, flags);
      return callTool(ctx, "list_skills", { workspaceId });
    }

    case "skills get": {
      const skillId = requirePositional(rest, "skillId", "ait skills get <skillId>");
      const workspaceId = await resolveWorkspace(ctx, flags);
      return callTool(ctx, "get_skill", { workspaceId, skillId });
    }

    case "skills create": {
      if (!flags.name) throw new CliError("--name is required for skills create");
      const workspaceId = await resolveWorkspace(ctx, flags);
      return callTool(ctx, "create_skill", {
        workspaceId,
        name: flags.name,
        ...(flags.description !== undefined ? { description: flags.description } : {}),
        ...(flags.instructions !== undefined ? { instructions: flags.instructions } : {}),
        ...(flags["file-ids"] ? { fileIds: csv(flags["file-ids"]) } : {}),
        ...(flags["folder-ids"] ? { folderIds: csv(flags["folder-ids"]) } : {}),
        ...(flags.default !== undefined ? { isDefault: flags.default } : {}),
      });
    }

    case "skills update": {
      const skillId = requirePositional(rest, "skillId", "ait skills update <skillId> [flags]");
      const workspaceId = await resolveWorkspace(ctx, flags);
      return callTool(ctx, "update_skill", {
        workspaceId,
        skillId,
        ...(flags.name !== undefined ? { name: flags.name } : {}),
        ...(flags.description !== undefined ? { description: flags.description } : {}),
        ...(flags.instructions !== undefined ? { instructions: flags.instructions } : {}),
        ...(flags["file-ids"] !== undefined ? { fileIds: csv(flags["file-ids"]) } : {}),
        ...(flags["folder-ids"] !== undefined ? { folderIds: csv(flags["folder-ids"]) } : {}),
        ...(flags.default !== undefined ? { isDefault: flags.default } : {}),
      });
    }

    case "skills delete": {
      const skillId = requirePositional(rest, "skillId", "ait skills delete <skillId> --yes");
      requireConfirmation(flags, "delete_skill");
      const workspaceId = await resolveWorkspace(ctx, flags);
      return callTool(ctx, "delete_skill", { workspaceId, skillId });
    }

    case "files download-url": {
      const fileId = requirePositional(rest, "fileId", "ait files download-url <fileId>");
      const workspaceId = await resolveWorkspace(ctx, flags);
      return callTool(ctx, "get_download_url", {
        workspaceId,
        fileId,
        ...(flags["expires-in"] !== undefined ? { expiresIn: Number(flags["expires-in"]) } : {}),
      });
    }

    case "files import": {
      const url = requirePositional(rest, "url", "ait files import <url> [--filename <f>] [--folder <folderId>]");
      const workspaceId = await resolveWorkspace(ctx, flags);
      return callTool(ctx, "import_file_from_url", {
        workspaceId,
        url,
        ...(flags.filename ? { filename: flags.filename } : {}),
        ...(flags.folder ? { folderId: flags.folder } : {}),
      }, IMPORT_TIMEOUT_MS);
    }

    case "files upload-status": {
      const fileId = requirePositional(rest, "fileId", "ait files upload-status <fileId>");
      const workspaceId = await resolveWorkspace(ctx, flags);
      return callTool(ctx, "get_upload_status", { workspaceId, fileId });
    }

    case "files list": {
      const workspaceId = await resolveWorkspace(ctx, flags);
      return callTool(ctx, "list_workspace_files", {
        workspaceId,
        ...(flags.search ? { search: flags.search } : {}),
        ...(flags["mime-type"] ? { mimeType: flags["mime-type"] } : {}),
        ...(flags.limit !== undefined ? { limit: Number(flags.limit) } : {}),
      });
    }

    case "files move":
    case "files copy": {
      const usage = `ait files ${action} <fileId> [--folder <folderId>]`;
      const fileId = requirePositional(rest, "fileId", usage);
      const workspaceId = await resolveWorkspace(ctx, flags);
      // Omitting --folder targets the workspace root, matching the tools'
      // own default — for `move` that relocates the file, it isn't a no-op.
      return callTool(ctx, action === "move" ? "move_file" : "copy_file", {
        workspaceId,
        fileId,
        folderId: flags.folder ?? null,
      });
    }

    case "folders list": {
      const workspaceId = await resolveWorkspace(ctx, flags);
      return callTool(ctx, "list_folders", {
        workspaceId,
        ...(flags.parent ? { parentId: flags.parent } : {}),
        ...(flags.root === true ? { root: true } : {}),
      });
    }

    case "folders create": {
      if (!flags.name) throw new CliError("--name is required for folders create");
      const workspaceId = await resolveWorkspace(ctx, flags);
      return callTool(ctx, "create_folder", {
        workspaceId,
        name: flags.name,
        ...(flags.parent ? { parentId: flags.parent } : {}),
      });
    }

    case "folders rename": {
      const folderId = requirePositional(rest, "folderId", "ait folders rename <folderId> --name <n>");
      if (!flags.name) throw new CliError("--name is required for folders rename");
      const workspaceId = await resolveWorkspace(ctx, flags);
      return callTool(ctx, "rename_folder", { workspaceId, folderId, name: flags.name });
    }

    case "folders delete": {
      const folderId = requirePositional(rest, "folderId", "ait folders delete <folderId> --yes");
      requireConfirmation(flags, "delete_folder");
      const workspaceId = await resolveWorkspace(ctx, flags);
      return callTool(ctx, "delete_folder", { workspaceId, folderId });
    }

    case "integrations": {
      const workspaceId = await resolveWorkspace(ctx, flags);
      return callTool(ctx, "list_integrations", { workspaceId });
    }

    case "limits": {
      const workspaceId = await resolveWorkspace(ctx, flags);
      return callTool(ctx, "get_platform_limit", {
        workspaceId,
        ...(flags.platform !== undefined ? { platform: flags.platform } : {}),
        ...(flags.text !== undefined ? { text: flags.text } : {}),
      });
    }

    case "shorten": {
      const url = requirePositional([action, ...rest].filter(Boolean), "url", "ait shorten <url> [--title <t>]");
      const workspaceId = await resolveWorkspace(ctx, flags);
      return callTool(ctx, "shorten_url", {
        workspaceId,
        url,
        ...(flags.title ? { title: flags.title } : {}),
      });
    }

    default:
      throw new CliError(`Unknown command "${command}". Run "ait help" for the full command list.`);
  }
}

// --- ait run -----------------------------------------------------------------

const RUN_USAGE = "Usage: ait run [--all] [--concurrency <n>] [--timeout <minutes>] [--grace <seconds>] [--state <path>] -- <command> [args...]";
/** How long one feed read holds the request open: the server's cap. */
const FEED_WAIT_SECONDS = 25;
const RUN_ATTEMPTS = 3;

/** Defaults for the runner's delays; tests pass shorter ones. */
const RUN_TIMING = {
  /** Wait before the second and third attempt of a failing command. */
  retryDelaysMs: [10_000, 30_000],
  /** First wait after a failed feed read; doubles up to the cap. */
  backoffMs: 1_000,
  backoffCapMs: 60_000,
};

function positiveNumberFlag(flags, name, { integer = false, min = 0, exclusive = true } = {}) {
  if (flags[name] === undefined) return undefined;
  const value = Number(flags[name]);
  const ok = Number.isFinite(value) && (exclusive ? value > min : value >= min) && (!integer || Number.isInteger(value));
  if (!ok) {
    const kind = integer ? "a whole number" : "a number";
    throw new CliError(`--${name} must be ${kind} ${exclusive ? "above" : "of at least"} ${min}`);
  }
  return value;
}

/** Abortable sleep: resolves early when the signal fires. */
function sleep(ms, signal) {
  return new Promise((resolve) => {
    if (signal?.aborted) return resolve();
    const done = () => {
      clearTimeout(timer);
      signal?.removeEventListener("abort", done);
      resolve();
    };
    const timer = setTimeout(done, ms);
    signal?.addEventListener("abort", done);
  });
}

function defaultStatePath(env, workspaceId) {
  const configHome = env.XDG_CONFIG_HOME || join(env.HOME || homedir(), ".config");
  return join(configHome, "automate-it", "run", `${workspaceId}.json`);
}

function pidAlive(pid) {
  try {
    process.kill(pid, 0);
    return true;
  } catch (err) {
    return err?.code === "EPERM";
  }
}

/**
 * Take `<state>.lock` for this process, or refuse when a live runner holds it.
 * A lock left by a runner that died without cleaning up names a dead pid and
 * is taken over. Returns the release function.
 */
function acquireStateLock(statePath) {
  const lockPath = `${statePath}.lock`;
  for (let tries = 0; tries < 3; tries++) {
    try {
      writeFileSync(lockPath, String(process.pid), { flag: "wx" });
      return () => {
        try {
          if (readFileSync(lockPath, "utf8") === String(process.pid)) unlinkSync(lockPath);
        } catch {
          // Already gone.
        }
      };
    } catch (err) {
      if (err?.code !== "EEXIST") throw err;
    }
    let holder = NaN;
    try {
      holder = Number(readFileSync(lockPath, "utf8").trim());
    } catch {
      continue; // Released between the two calls; try again.
    }
    // A lock naming this very pid was left by an earlier runner that got the
    // same pid (pid 1 in a container, or a reboot), so it is stale too.
    if (Number.isSafeInteger(holder) && holder > 0 && holder !== process.pid && pidAlive(holder)) {
      throw new CliError(
        `Another ait run (pid ${holder}) is already using the state file ${statePath}. ` +
          `Stop that runner first, or give this one its own file with --state <path>. ` +
          `If no runner is running, delete ${lockPath}.`
      );
    }
    try {
      unlinkSync(lockPath);
    } catch {
      // Someone else removed it first.
    }
  }
  throw new CliError(`Could not lock the state file ${statePath}: ${lockPath} keeps reappearing.`);
}

function loadRunState(statePath) {
  let text;
  try {
    text = readFileSync(statePath, "utf8");
  } catch (err) {
    if (err?.code === "ENOENT") return { cursor: null, pending: [] };
    throw err;
  }
  let state;
  try {
    state = JSON.parse(text);
  } catch {
    throw new CliError(`The state file ${statePath} is not valid JSON. Move it aside to start again from now.`);
  }
  return {
    cursor: typeof state?.cursor === "string" ? state.cursor : null,
    pending: Array.isArray(state?.pending) ? state.pending : [],
  };
}

/** Write the state file whole, through a rename, so a crash never leaves half of one. */
function saveRunState(statePath, state) {
  const tmp = `${statePath}.${process.pid}.tmp`;
  writeFileSync(tmp, `${JSON.stringify(state, null, 2)}\n`, { mode: 0o600 });
  renameSync(tmp, statePath);
}

/** Signal a command and everything it started (it leads its own process group). */
function signalCommand(child, sig) {
  try {
    process.kill(-child.pid, sig);
  } catch {
    try {
      child.kill(sig);
    } catch {
      // Already gone.
    }
  }
}

function seconds(ms) {
  return `${(ms / 1000).toFixed(1)}s`;
}

/**
 * `ait run`: read the task event feed and start a command once per event.
 *
 * Progress lives in a state file: the feed cursor, and the events read but not
 * yet finished. Events are saved before anything runs and removed only when
 * their command exits 0 (or has failed every attempt and been reported), so a
 * crash or restart runs unfinished events again and never a finished one.
 *
 * Resolves when `opts.signal` fires and the running commands have ended or
 * been killed. Network and server errors are retried forever.
 */
export async function runRunner(argv, opts = {}) {
  const ctx = {
    fetchFn: opts.fetchFn || globalThis.fetch,
    env: opts.env || process.env,
  };
  const timing = { ...RUN_TIMING, ...opts.timing };
  const stop = opts.signal ?? new AbortController().signal;
  const log = opts.log ?? ((line) => process.stderr.write(`${line}\n`));
  const say = (message) => log(`${new Date().toISOString()} ${message}`);

  const split = argv.indexOf("--");
  const { positional, flags } = parseArgs(split === -1 ? argv : argv.slice(0, split));
  const command = split === -1 ? [] : argv.slice(split + 1);
  if (command.length === 0) throw new CliError(`${RUN_USAGE} — missing <command>`);
  if (positional.length > 0) throw new CliError(`${RUN_USAGE} — unexpected "${positional[0]}" before --`);
  const concurrency = positiveNumberFlag(flags, "concurrency", { integer: true }) ?? 1;
  const timeoutMinutes = positiveNumberFlag(flags, "timeout");
  const graceSeconds = positiveNumberFlag(flags, "grace", { exclusive: false }) ?? 30;
  const graceMs = graceSeconds * 1000;
  const all = flags.all === true;
  const commandText = command.join(" ");
  // Fail now, not inside the retry loop, when the key or URL is missing or wrong.
  apiKey(ctx);
  baseUrl(ctx);

  /** Retry a startup request until it answers; anything but a RequestError is fatal. */
  async function untilAnswered(what, fn) {
    let backoff = timing.backoffMs;
    for (;;) {
      try {
        return await fn();
      } catch (err) {
        if (!(err instanceof RequestError) || stop.aborted) throw err;
        say(`${what} failed: ${err.message}; retrying in ${seconds(backoff)}`);
        await sleep(backoff, stop);
        if (stop.aborted) throw err;
        backoff = Math.min(backoff * 2, timing.backoffCapMs);
      }
    }
  }

  const workspaceId = await untilAnswered("finding the workspace", () => resolveWorkspace(ctx, flags));
  const statePath = flags.state || defaultStatePath(ctx.env, workspaceId);
  const taskDirRoot = `${statePath.replace(/\.json$/, "")}.tasks`;
  mkdirSync(dirname(statePath), { recursive: true });
  const releaseLock = acquireStateLock(statePath);

  const running = new Map(); // task id → the job working through its events
  const children = new Set();
  let stopping = false;
  const onStop = () => {
    stopping = true;
    say(`stopping: sending SIGTERM to ${children.size} running command(s), waiting up to ${graceSeconds}s`);
    for (const child of children) signalCommand(child, "SIGTERM");
  };

  try {
    const state = loadRunState(statePath);
    const save = () => saveRunState(statePath, state);
    save();

    const me = extractJson(await untilAnswered("identifying the API key", () => callTool(ctx, "get_clerk_user_data", {}, REQUEST_TIMEOUT_MS, stop)));
    const ownKeyId = me?.apiKey?.id ?? null;
    if (!ownKeyId) say("warning: the server did not name this API key, so events it caused are not skipped");

    stop.addEventListener("abort", onStop);
    say(
      `ait run: workspace ${workspaceId}, ${all ? "every event" : "events on this key's tasks"}, ` +
        `concurrency ${concurrency}, state ${statePath}, command: ${commandText}` +
        (state.pending.length > 0 ? ` — ${state.pending.length} unfinished event(s) from the last run` : "")
    );

    const taskKey = (event) => event?.task?.id ?? `event-${event?.id}`;
    const label = (event) => `${event?.type ?? "event"} task ${event?.task?.id ?? "?"} (event ${event?.id ?? "?"})`;

    function finish(event) {
      const index = state.pending.findIndex((e) => e.id === event.id);
      if (index !== -1) state.pending.splice(index, 1);
      save();
    }

    /** One run of the command for one event. */
    function execute(event, attempt) {
      return new Promise((resolve) => {
        const started = Date.now();
        const taskDir = join(taskDirRoot, String(taskKey(event)).replace(/[^\w.-]/g, "_"));
        mkdirSync(taskDir, { recursive: true });
        const child = spawn(command[0], command.slice(1), {
          env: {
            ...ctx.env,
            AUTOMATE_IT_WORKSPACE: event.workspace?.id ?? workspaceId,
            AIT_EVENT_TYPE: String(event.type ?? ""),
            AIT_EVENT_ID: String(event.id ?? ""),
            AIT_TASK_ID: String(event.task?.id ?? ""),
            AIT_TASK_URL: String(event.task?.url ?? ""),
            AIT_WORKSPACE: event.workspace?.id ?? workspaceId,
            AIT_TASK_STATE_DIR: taskDir,
          },
          stdio: ["pipe", "inherit", "inherit"],
          detached: process.platform !== "win32",
        });
        children.add(child);
        say(`${label(event)} started: ${commandText}${attempt > 1 ? ` (attempt ${attempt} of ${RUN_ATTEMPTS})` : ""}`);

        let timedOut = false;
        let killTimer;
        const terminate = () => {
          signalCommand(child, "SIGTERM");
          killTimer = setTimeout(() => signalCommand(child, "SIGKILL"), graceMs);
        };
        const timeoutTimer = timeoutMinutes
          ? setTimeout(() => {
              timedOut = true;
              say(`${label(event)} ran past --timeout ${timeoutMinutes}m; sending SIGTERM`);
              terminate();
            }, timeoutMinutes * 60_000)
          : undefined;

        const describeEnd = (result) => {
          if (result.error) return `could not start (${result.error})`;
          if (result.timedOut) return `timed out after ${timeoutMinutes} minute(s)`;
          if (result.signal) return `killed by ${result.signal}`;
          return `exit code ${result.code}`;
        };
        let settled = false;
        const settle = (result) => {
          if (settled) return;
          settled = true;
          clearTimeout(timeoutTimer);
          clearTimeout(killTimer);
          children.delete(child);
          const took = seconds(Date.now() - started);
          const how = describeEnd(result);
          say(`${label(event)} ${result.ok ? "finished" : stopping ? "stopped" : "failed"}: ${how} after ${took}`);
          resolve({ ...result, how });
        };

        child.on("error", (err) => settle({ ok: false, code: null, signal: null, error: err.message }));
        child.on("exit", (code, signal) => settle({ ok: code === 0 && !timedOut, code, signal, timedOut }));
        child.stdin.on("error", () => {}); // A command that ignores stdin closes it early.
        child.stdin.end(`${JSON.stringify(event)}\n`);
      });
    }

    /** Work one event to its end: success, or every attempt failed and reported. */
    async function handle(event) {
      for (let attempt = 1; ; attempt++) {
        const result = await execute(event, attempt);
        if (result.ok) return finish(event);
        // Stopped mid-run: the event stays unfinished for the next start.
        if (stopping) return;
        if (attempt >= RUN_ATTEMPTS) {
          await report(event, result);
          return finish(event);
        }
        const delay = timing.retryDelaysMs[Math.min(attempt - 1, timing.retryDelaysMs.length - 1)];
        say(`${label(event)} retrying in ${seconds(delay)}`);
        await sleep(delay, stop);
        if (stopping) return;
      }
    }

    async function report(event, result) {
      const comment =
        `The ait run command on this task's machine failed ${RUN_ATTEMPTS} times on the ${event.type} event ` +
        `(${result.how} on the last attempt). Command: ${commandText}. The runner moved on to the next event.`;
      say(`${label(event)} gave up after ${RUN_ATTEMPTS} attempts; commenting on the task`);
      if (!event.task?.id) return;
      try {
        await callTool(ctx, "add_task_comment", { workspaceId: event.workspace?.id ?? workspaceId, taskId: event.task.id, comment }, REQUEST_TIMEOUT_MS, stop);
      } catch (err) {
        say(`${label(event)} could not comment on the task: ${err.message}`);
      }
    }

    /** Start every event that may run now: the first unfinished one of each idle task, up to the concurrency. */
    function pump() {
      if (stopping) return;
      const seen = new Set();
      for (const event of state.pending) {
        const key = taskKey(event);
        if (seen.has(key)) continue;
        seen.add(key);
        if (running.has(key)) continue;
        if (running.size >= concurrency) break;
        const job = handle(event)
          .catch((err) => say(`${label(event)} runner error: ${err?.message || err}`))
          .finally(() => {
            running.delete(key);
            pump();
          });
        running.set(key, job);
      }
    }

    pump();
    let fatal = null;
    let backoff = timing.backoffMs;
    while (!stop.aborted) {
      let page;
      try {
        page = await readEventFeed(ctx, workspaceId, { after: state.cursor, mine: !all }, REQUEST_TIMEOUT_MS, stop);
      } catch (err) {
        if (stop.aborted) break;
        if (state.cursor && err instanceof HttpStatusError && err.status === 410) {
          say("the saved cursor is past the feed's retention; reading from now (events in the gap are not returned)");
          state.cursor = null;
          save();
          continue;
        }
        if (!(err instanceof RequestError)) {
          // A refused key, a lost permission or a bad workspace won't fix itself: stop and exit 1.
          fatal = err;
          say(`reading the event feed failed: ${err.message}; stopping`);
          onStop();
          break;
        }
        say(`reading the event feed failed: ${err.message}; retrying in ${seconds(backoff)}`);
        await sleep(backoff, stop);
        backoff = Math.min(backoff * 2, timing.backoffCapMs);
        continue;
      }
      backoff = timing.backoffMs;
      for (const event of page.events) {
        if (ownKeyId && event?.apiKey?.id === ownKeyId) {
          say(`${label(event)} skipped: caused by this runner's API key`);
          continue;
        }
        if (state.pending.some((e) => e.id === event.id)) continue;
        state.pending.push(event);
        say(`${label(event)} arrived`);
      }
      state.cursor = page.cursor;
      save();
      pump();
    }

    // Stopping: give running commands the grace period, then kill what is left.
    const jobs = [...running.values()];
    if (jobs.length > 0) {
      let graceTimer;
      const graceUp = new Promise((resolve) => (graceTimer = setTimeout(resolve, graceMs)));
      await Promise.race([Promise.all(jobs), graceUp]);
      clearTimeout(graceTimer);
      if (children.size > 0) {
        say(`grace period over: sending SIGKILL to ${children.size} command(s)`);
        for (const child of children) signalCommand(child, "SIGKILL");
        await Promise.all(jobs);
      }
    }
    save();
    say(`stopped; ${state.pending.length} unfinished event(s) kept in ${statePath}`);
    if (fatal) throw fatal;
  } finally {
    stop.removeEventListener("abort", onStop);
    releaseLock();
  }
}

const isMain = (() => {
  try {
    // realpath both sides: npm installs the bin as a symlink, so argv[1] is
    // the link while import.meta.url is the resolved file.
    return import.meta.url === pathToFileURL(realpathSync(process.argv[1])).href;
  } catch {
    return false;
  }
})();

/** `ait run ...` (and not `ait run --help`), which runs until a signal stops it. */
function isRunnerInvocation(args) {
  if (args[0] !== "run") return false;
  const split = args.indexOf("--");
  return !(split === -1 ? args : args.slice(0, split)).includes("--help");
}

if (isMain && isRunnerInvocation(process.argv.slice(2))) {
  const controller = new AbortController();
  for (const sig of ["SIGINT", "SIGTERM"]) process.on(sig, () => controller.abort());
  runRunner(process.argv.slice(3), { signal: controller.signal })
    .then(() => process.exit(0))
    .catch((err) => {
      // Stopped before it finished starting up: not an error.
      if (controller.signal.aborted) process.exit(0);
      process.stderr.write(`${JSON.stringify({ error: err?.message || String(err) })}\n`);
      process.exit(1);
    });
} else if (isMain) {
  const args = process.argv.slice(2);
  const jsonOnly = args.includes("--json");
  runCommand(args)
    .then((result) => {
      process.stdout.write(`${formatOutput(result, jsonOnly)}\n`);
    })
    .catch((err) => {
      process.stderr.write(`${JSON.stringify({ error: err?.message || String(err) })}\n`);
      process.exit(1);
    });
}
