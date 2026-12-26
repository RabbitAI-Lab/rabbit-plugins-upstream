#!/usr/bin/env bash
# scripts/calendar-write.sh
# Create, update, fetch, or delete events on the signed-in user's primary calendar.
#
# SAFETY MODEL
# ------------
# Every write/delete operation requires TWO safeguards:
#   1. The explicit --apply flag (without it, the script only prints the JSON it
#      WOULD have sent and exits 0). This lets the agent and the user inspect
#      the payload before anything touches the calendar.
#   2. A typed "YES" confirmation prompt at the terminal (skipped only when
#      --yes is also passed). The prompt summarizes subject / start / end /
#      location / id.
# Delete additionally requires --event-id and an explicit --subject <expected>
# match (or --force). It refuses to act on an event whose subject is empty/
# whitespace, and on any subject matching the DO NOT DELETE glob guard list
# (env OUTLOOK_CAL_DO_NOT_DELETE, default: *DO NOT DELETE*, *[PROTECTED]*, *DO NOT REMOVE*).
# The check is enforced even when --yes is passed.
#
# Subcommands:
#   create   --subject S --start "YYYY-MM-DD HH:MM" --end "YYYY-MM-DD HH:MM"
#            [--tz TZ] [--body B] [--location L] [--all-day]
#   update   --event-id ID [--subject S] [--start ...] [--end ...] [--tz TZ]
#            [--body B] [--location L] [--clear-location]
#   get      --event-id ID
#   delete   --event-id ID
#
# Common flags:
#   --apply           Actually call Graph (default: dry-run; print JSON to stdout).
#   --yes             Skip the "type YES" confirmation prompt.
#   --tz TZ           Timezone for start/end (default: Asia/Shanghai).
#
# Examples:
#   # Dry-run: see what would be sent
#   calendar-write.sh create --subject "Lunch" --start "2026-06-18 12:00" --end "2026-06-18 13:00"
#
#   # Real call
#   calendar-write.sh create --subject "Lunch" --start "2026-06-18 12:00" --end "2026-06-18 13:00" --apply
#
#   # Update
#   calendar-write.sh update --event-id AAMkAD... --subject "Lunch (moved)" --apply
#
#   # Delete
#   calendar-write.sh delete --event-id AAMkAD... --apply

set -Eeuo pipefail
IFS=$' \t\n'

SCRIPT_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" >/dev/null 2>&1 && pwd)"
# shellcheck source=./_lib.sh
. "$SCRIPT_DIR/_lib.sh"

usage() {
    cat >&2 <<'USAGE'
Usage: calendar-write.sh <subcommand> [options]

Subcommands:
  create   Create a new event.
  update   Update an existing event.
  get      Fetch a single event by id.
  delete   Delete an event by id.

Global options:
  --apply           Send the request. Without it, only the JSON payload is printed.
  --yes             Skip the "type YES" confirmation prompt.
  --tz TZ           IANA timezone (default: Asia/Shanghai).

Options for create / update:
  --subject S       Event subject.
  --start  S        Start as "YYYY-MM-DD HH:MM" (local in --tz) or full ISO datetime.
  --end    S        End   as "YYYY-MM-DD HH:MM" (local in --tz) or full ISO datetime.
  --body    B       Free-text body.
  --location L      Location display name.
  --clear-location  (update only) Remove the location.

Options for update / get / delete:
  --event-id ID     Graph event id (AAMkAGI...). Pass the raw id exactly as Graph
                    returned it (e.g. from calendar-read.sh --format ids); it is
                    validated and percent-encoded before use. Never pre-encode.

Options for delete:
  --expected-subject S  The subject you saw in the preview; must match the fetched
                        event (case-insensitive). --force skips this check.
  --force               Skip the --expected-subject match on delete. Empty-subject
                        and DO NOT DELETE guard-list protections still apply.

Other:
  --all-day         (create only) Treat start/end as YYYY-MM-DD (date-only).
  -h, --help        Show this help.
USAGE
}

# ---- Arg parsing (subcommand + flags) -------------------------------------
SUBCMD="${1:-}"
shift || true
if [[ -z "$SUBCMD" || "$SUBCMD" == "-h" || "$SUBCMD" == "--help" ]]; then
    usage; exit 0
fi
case "$SUBCMD" in
    create|update|get|delete) : ;;
    *) usage; die "unknown subcommand: $SUBCMD" ;;
esac

APPLY=0
YES=0
SUBJECT=""
START=""
END=""
TZ="Asia/Shanghai"
BODY=""
LOCATION=""
CLEAR_LOC=0
EVENT_ID=""
ALL_DAY=0
FORCE=0
DELETE_SUBJECT=""

while (( $# > 0 )); do
    case "$1" in
        --apply)          APPLY=1; shift ;;
        --yes)            YES=1; shift ;;
        --subject)        SUBJECT="${2:-}"; shift 2 ;;
        --start)          START="${2:-}"; shift 2 ;;
        --end)            END="${2:-}"; shift 2 ;;
        --tz)             TZ="${2:-}"; shift 2 ;;
        --body)           BODY="${2:-}"; shift 2 ;;
        --location)       LOCATION="${2:-}"; shift 2 ;;
        --clear-location) CLEAR_LOC=1; shift ;;
        --event-id)       EVENT_ID="${2:-}"; shift 2 ;;
        --all-day)        ALL_DAY=1; shift ;;
        --force)          FORCE=1; shift ;;
        --expected-subject) DELETE_SUBJECT="${2:-}"; shift 2 ;;
        -h|--help)        usage; exit 0 ;;
        *) die "unknown argument: $1  (try --help)" ;;
    esac
done

# ---- Validations -----------------------------------------------------------

# Validate timezone
if ! command -v python3 >/dev/null 2>&1; then
    die "python3 is required for timezone validation"
fi
TZ_FOR_CHECK="$TZ" python3 -c '
import os, sys
from zoneinfo import available_timezones
sys.exit(0 if os.environ["TZ_FOR_CHECK"] in available_timezones() else 1)
' || die "invalid --tz: $TZ"

# Normalize "YYYY-MM-DD HH:MM" -> ISO with offset in $TZ
# Accepts also a full ISO datetime.
normalize_dt() {
    local raw="$1" which="$2"
    [[ -n "$raw" ]] || die "--$which is required"
    if [[ "$raw" =~ ^[0-9]{4}-[0-9]{2}-[0-9]{2}[[:space:]][0-9]{2}:[0-9]{2}(:[0-9]{2})?$ ]]; then
        local norm
        norm=$(printf '%s' "$raw" | tr ' ' 'T')
        local out
        out=$(RAW="$norm" TZ_FOR="$TZ" python3 - <<'PY'
import os, sys
from datetime import datetime
from zoneinfo import ZoneInfo
raw, tz = os.environ["RAW"], os.environ["TZ_FOR"]
try:
    dt = datetime.fromisoformat(raw).replace(tzinfo=ZoneInfo(tz))
    print(dt.isoformat(timespec="seconds"))
except Exception as e:
    sys.stderr.write(str(e))
    sys.exit(2)
PY
) || die "invalid --$which: $raw (could not interpret in $TZ)"
        printf '%s' "$out"
    elif [[ "$raw" =~ ^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}(:[0-9]{2})?(Z|[+-][0-9]{2}:[0-9]{2})?$ ]]; then
        # Already ISO; pass through
        printf '%s' "$raw"
    else
        die "invalid --$which format: $raw (expected 'YYYY-MM-DD HH:MM' or ISO datetime)"
    fi
}

# ---- Subcommand: create ----------------------------------------------------
cmd_create() {
    [[ -n "$SUBJECT" ]] || die "--subject is required for create"

    local start_iso end_iso
    if (( ALL_DAY )); then
        # All-day: start.date is YYYY-MM-DD, end.date is exclusive next day.
        [[ "$START" =~ ^[0-9]{4}-[0-9]{2}-[0-9]{2}$ ]] || die "--start must be YYYY-MM-DD with --all-day"
        [[ -z "$END" ]] && END="$START"
        [[ "$END" =~ ^[0-9]{4}-[0-9]{2}-[0-9]{2}$ ]] || die "--end must be YYYY-MM-DD with --all-day"

        PAYLOAD=$(jq -n \
            --arg subject "$SUBJECT" \
            --arg body    "$BODY" \
            --arg loc     "$LOCATION" \
            --arg start   "$START" \
            --arg end     "$END" \
            --arg tz      "$TZ" \
            '{
                subject:  $subject,
                isAllDay: true,
                body:     { contentType: "Text", content: $body },
                start:    { dateTime: ($start + "T00:00:00"), timeZone: $tz },
                end:      { dateTime: ($end   + "T00:00:00"), timeZone: $tz },
                location: (if $loc == "" then null else { displayName: $loc } end)
              }
              | with_entries(
                  select(
                    (.key == "isAllDay")
                    or (.value != null and (.value | type == "object" or . != ""))
                  )
                )')
    else
        start_iso=$(normalize_dt "$START" start)
        end_iso=$(normalize_dt "$END" end)
        # Validate chronological order (ISO 8601 strings sort lexically when same format)
        if [[ "$start_iso" > "$end_iso" ]]; then
            die "--end ($end_iso) must be after --start ($start_iso)"
        fi
        PAYLOAD=$(build_event_body "$SUBJECT" "$start_iso" "$end_iso" "$TZ" "$BODY" "$LOCATION")
    fi

    cat >&2 <<EOF
Subject:  $SUBJECT
Start:    $START  ($TZ)
End:      $END    ($TZ)
Body:     ${BODY:-<none>}
Location: ${LOCATION:-<none>}
EOF

    if ! require_apply_and_confirm "$APPLY" "$YES" "CREATE event on your primary calendar"; then
        echo "$PAYLOAD" | jq .
        exit 0
    fi

    ensure_fresh_token
    log_info "POST /me/events"
    RESP=$(graph_request POST "/me/events" "$PAYLOAD")
    echo "$RESP" | jq '{id, subject, start, end, location, webLink}'
}

# ---- Subcommand: update ----------------------------------------------------
cmd_update() {
    [[ -n "$EVENT_ID" ]] || die "--event-id is required for update"
    # T09 hardening: never interpolate a raw event id into a URL.
    local eid
    eid=$(encode_event_id "$EVENT_ID")

    # Start/end handling
    local start_iso="" end_iso=""
    if [[ -n "$START" ]]; then
        start_iso=$(normalize_dt "$START" start)
    fi
    if [[ -n "$END" ]]; then
        end_iso=$(normalize_dt "$END" end)
    fi

    # Validate chronological order if both start and end were given
    if [[ -n "$start_iso" && -n "$end_iso" ]] && [[ "$start_iso" > "$end_iso" ]]; then
        die "--end ($end_iso) must be after --start ($start_iso)"
    fi

    # Build partial payload: only include fields the user actually passed.
    # jq with --arg passes values safely. We use sentinel "__OMIT__" to detect
    # "user didn't pass this arg" inside jq.
    PAYLOAD=$(jq -n \
        --arg subject  "$SUBJECT" \
        --arg body     "$BODY" \
        --arg loc      "$LOCATION" \
        --arg start    "$start_iso" \
        --arg end      "$end_iso" \
        --arg tz_arg   "$TZ" \
        --argjson clear_loc "$CLEAR_LOC" \
        '
        def provided(v): v != "";
        {
            subject: (if provided($subject) then $subject else null end),
            body:    (if provided($body)    then { contentType: "Text", content: $body } else null end),
            location:(
                if $clear_loc == 1 then null
                elif provided($loc) then { displayName: $loc }
                else null end
            ),
            start:   (if provided($start) then { dateTime: $start, timeZone: $tz_arg } else null end),
            end:     (if provided($end)   then { dateTime: $end,   timeZone: $tz_arg } else null end)
        }
        | with_entries(select(.value != null))
        ')

    if [[ "$PAYLOAD" == "{}" ]]; then
        die "update: nothing to change (specify at least one of --subject, --start, --end, --body, --location, --clear-location)"
    fi

    cat >&2 <<EOF
Event-id: $EVENT_ID
EOF
    echo "$PAYLOAD" | jq . >&2

    if ! require_apply_and_confirm "$APPLY" "$YES" "UPDATE event $EVENT_ID"; then
        echo "$PAYLOAD" | jq .
        exit 0
    fi

    ensure_fresh_token
    log_info "PATCH /me/events/$eid"
    RESP=$(graph_request PATCH "/me/events/$eid" "$PAYLOAD")
    echo "$RESP" | jq '{id, subject, start, end, location}'
}

# ---- Subcommand: get -------------------------------------------------------
cmd_get() {
    [[ -n "$EVENT_ID" ]] || die "--event-id is required for get"
    # T09 hardening: never interpolate a raw event id into a URL.
    local eid
    eid=$(encode_event_id "$EVENT_ID")
    ensure_fresh_token
    log_info "GET /me/events/$eid"
    graph_request GET "/me/events/$eid" | jq .
}

# ---- Subcommand: delete ----------------------------------------------------
cmd_delete() {
    [[ -n "$EVENT_ID" ]] || die "--event-id is required for delete"
    # T09 hardening: never interpolate a raw event id into a URL.
    local eid
    eid=$(encode_event_id "$EVENT_ID")

    # Fetch the event first so we can show the human what they're about to remove.
    # Privacy minimization (1.0.9): the preview uses a minimal $select projection —
    # only the documented fields (id, subject, start, end, location, organizer) are
    # fetched from Graph and printed; nothing else is retrieved or echoed.
    ensure_fresh_token
    log_info "GET /me/events/$eid (preview)"
    local preview
    preview=$(graph_request GET "/me/events/$eid?\$select=id,subject,start,end,location,organizer") \
        || die "could not fetch event; refusing to delete blindly"
    echo "$preview" | jq '{id, subject, start, end, location, organizer}' >&2
    echo "$preview" | jq -r '"organizer: \(.organizer.emailAddress.name // "-")  <\(.organizer.emailAddress.address // "-")"' >&2

    print_event_summary "$preview"

    # Subject guards (always enforced, even with --apply --yes --force):
    #   1. refuse empty / whitespace-only subject
    #   2. refuse any subject matching the DO NOT DELETE guard list
    local del_subject _guard_msg
    del_subject=$(echo "$preview" | jq -r '.subject // ""')
    if ! _guard_msg=$(check_delete_subject "$del_subject" 2>&1); then
        die "refusing to delete event $EVENT_ID: $_guard_msg"
    fi

    # 3. Explicit expected-subject match: the caller must pass
    # --expected-subject equal to the fetched subject (case-insensitive) so a
    # wrong event id cannot be deleted by accident; --force bypasses only this
    # match check (the empty/protected guards above still apply).
    if [[ "$FORCE" -ne 1 ]]; then
        if [[ -z "${DELETE_SUBJECT:-}" ]]; then
            die "delete requires --expected-subject <the event subject shown above> (or --force)"
        fi
        if ! check_delete_match "$DELETE_SUBJECT" "$del_subject"; then
            die "subject mismatch: expected '$DELETE_SUBJECT', fetched '$del_subject' (use --force to override)"
        fi
    fi

    if ! require_apply_and_confirm "$APPLY" "$YES" "DELETE event $EVENT_ID"; then
        echo "(dry-run; nothing was sent)" >&2
        exit 0
    fi

    log_info "DELETE /me/events/$eid"
    # Graph returns 204 No Content on successful delete
    graph_request DELETE "/me/events/$eid" "" >/dev/null
    log_info "deleted."
}

# ---- Dispatch --------------------------------------------------------------
case "$SUBCMD" in
    create) cmd_create ;;
    update) cmd_update ;;
    get)    cmd_get    ;;
    delete) cmd_delete ;;
esac
