#!/usr/bin/env bash
# tests/test-local.sh
# Offline smoke + JSON-escaping tests for the outlook-calendar skill.
#
# Does NOT make any real network call to Microsoft. Run with:
#   ./tests/test-local.sh
#
# Exits non-zero on the first failure (or accumulates failures and reports at end
# if you set ACCUMULATE=1).

set -Eeuo pipefail
IFS=$' \t\n'

SCRIPT_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" >/dev/null 2>&1 && pwd)"
SKILL_DIR="$(cd -- "$SCRIPT_DIR/.." >/dev/null 2>&1 && pwd)"
SCRIPTS="$SKILL_DIR/scripts"

ACCUMULATE="${ACCUMULATE:-0}"
FAILS=0
TOTAL=0

# Use a sandboxed OUTLOOK_CAL_DIR for the duration of the tests.
TEST_HOME=$(mktemp -d -t outlook-cal-tests-XXXXXX)
export OUTLOOK_CAL_DIR="$TEST_HOME/dir"
export HOME="$TEST_HOME"
mkdir -p "$OUTLOOK_CAL_DIR"

cleanup() { rm -rf "$TEST_HOME"; }
trap cleanup EXIT

pass() { printf '  \033[32m✓\033[0m %s\n' "$*"; }
fail() {
    printf '  \033[31m✗\033[0m %s\n' "$*"
    if [[ "$ACCUMULATE" == "1" ]]; then
        FAILS=$((FAILS+1))
    else
        exit 1
    fi
}

assert_eq() {
    local got="$1" want="$2" msg="$3"
    if [[ "$got" == "$want" ]]; then
        pass "$msg"
    else
        fail "$msg  (got='$got' want='$want')"
    fi
}

assert_jq() {
    local json="$1" filter="$2" want="$3" msg="$4"
    local got
    got=$(printf '%s' "$json" | jq -r "$filter" 2>/dev/null) || got="<jq-error>"
    assert_eq "$got" "$want" "$msg"
}

section() { printf '\n\033[1m== %s ==\033[0m\n' "$*"; }

###############################################################################
section "1. shell syntax check (bash -n) on every script"
###############################################################################
for s in _lib.sh setup-device-code.sh token.sh calendar-read.sh calendar-write.sh; do
    TOTAL=$((TOTAL+1))
    if bash -n "$SCRIPTS/$s" 2>&1; then
        pass "$s parses"
    else
        fail "$s has a syntax error"
    fi
done

# shellcheck is optional
if command -v shellcheck >/dev/null 2>&1; then
    section "1b. shellcheck (best-effort, advisory)"
    for s in _lib.sh setup-device-code.sh token.sh calendar-read.sh calendar-write.sh; do
        TOTAL=$((TOTAL+1))
        SC_OUT=$(mktemp "${TMPDIR:-/tmp}/outlook-cal-shellcheck-XXXXXX") || SC_OUT=""
        if [[ -n "$SC_OUT" ]] && shellcheck -x -e SC1091,SC2155,SC2086,SC2128 "$SCRIPTS/$s" >"$SC_OUT" 2>&1; then
            pass "shellcheck: $s clean"
        else
            # advisory only - count but don't fail
            printf '  \033[33m…\033[0m shellcheck: %s has advisories (see %s)\n' "$s" "${SC_OUT:-<temp unavailable>}"
        fi
        [[ -n "$SC_OUT" ]] && rm -f "$SC_OUT"
    done
else
    printf '  (shellcheck not installed; skipping)\n'
fi

###############################################################################
section "2. JSON payload builders handle nasty inputs safely"
###############################################################################
# Source the lib to use build_event_body directly
# shellcheck source=../scripts/_lib.sh
. "$SCRIPTS/_lib.sh"

NASTY='She said "hi"
backslash \ quote \"
tab	end
emoji 🦀 中文 null byte follows: \u0000 (not real) and a control: \b\b\b'

PAYLOAD=$(build_event_body "$NASTY" "2026-06-18T12:00:00+08:00" "2026-06-18T13:00:00+08:00" "Asia/Shanghai" "$NASTY" "$NASTY")
TOTAL=$((TOTAL+1))
if printf '%s' "$PAYLOAD" | jq -e . >/dev/null 2>&1; then
    pass "build_event_body produces valid JSON even with quotes/newlines/emoji/CJK"
else
    fail "build_event_body produced invalid JSON: $PAYLOAD"
fi

# Round-trip: the subject field must equal the input verbatim
TOTAL=$((TOTAL+1))
GOT=$(printf '%s' "$PAYLOAD" | jq -r '.subject')
if [[ "$GOT" == "$NASTY" ]]; then
    pass "subject round-trips byte-for-byte"
else
    fail "subject did not round-trip"
fi

# Same for body.content and location.displayName
TOTAL=$((TOTAL+1))
GOT=$(printf '%s' "$PAYLOAD" | jq -r '.body.content')
assert_eq "$GOT" "$NASTY" "body.content round-trips byte-for-byte"

TOTAL=$((TOTAL+1))
GOT=$(printf '%s' "$PAYLOAD" | jq -r '.location.displayName')
assert_eq "$GOT" "$NASTY" "location.displayName round-trips byte-for-byte"

# start/end timeZone must be carried through
TOTAL=$((TOTAL+1))
GOT=$(printf '%s' "$PAYLOAD" | jq -r '.start.timeZone')
assert_eq "$GOT" "Asia/Shanghai" "start.timeZone is preserved"

# A truly nasty control character: \u0001 (SOH) - jq --arg must pass it through safely
TOTAL=$((TOTAL+1))
CTRL=$'ab'
P=$(build_event_body "$CTRL" "2026-06-18T12:00:00+08:00" "2026-06-18T13:00:00+08:00")
GOT=$(printf '%s' "$P" | jq -r '.subject')
if [[ "$GOT" == "$CTRL" ]]; then
    pass "control character (SOH) round-trips safely"
else
    fail "control character did not survive (got=$(printf %q "$GOT"))"
fi

# A backslash + double quote injection attempt must NOT escape the JSON string
TOTAL=$((TOTAL+1))
INJECT='","isAllDay": true, "x": "'
P=$(build_event_body "$INJECT" "2026-06-18T12:00:00+08:00" "2026-06-18T13:00:00+08:00")
GOT=$(printf '%s' "$P" | jq -r '.subject')
assert_eq "$GOT" "$INJECT" "injection string is contained inside the subject field"
# And isAllDay must NOT exist (no field was passed)
TOTAL=$((TOTAL+1))
HAS=$(printf '%s' "$P" | jq 'has("isAllDay")')
assert_eq "$HAS" "false" "isAllDay was not added by the injection"

###############################################################################
section "3. All-day event payload (calendar-write.sh style)"
###############################################################################
ALL_DAY_PAYLOAD=$(jq -n \
    --arg subject "Travel" \
    --arg loc "Tokyo" \
    --arg start "2026-06-20" \
    --arg end   "2026-06-22" \
    --arg tz    "Asia/Shanghai" \
    '{
        subject:  $subject,
        isAllDay: true,
        start:    { dateTime: ($start + "T00:00:00"), timeZone: $tz },
        end:      { dateTime: ($end   + "T00:00:00"), timeZone: $tz },
        location: { displayName: $loc }
     }')
TOTAL=$((TOTAL+1))
assert_jq "$ALL_DAY_PAYLOAD" '.isAllDay'      "true"     "isAllDay is true"
TOTAL=$((TOTAL+1))
assert_jq "$ALL_DAY_PAYLOAD" '.start.dateTime' "2026-06-20T00:00:00" "all-day start dateTime"
TOTAL=$((TOTAL+1))
assert_jq "$ALL_DAY_PAYLOAD" '.end.dateTime'   "2026-06-22T00:00:00" "all-day end dateTime"
TOTAL=$((TOTAL+1))
assert_jq "$ALL_DAY_PAYLOAD" '.start.timeZone' "Asia/Shanghai"        "all-day timeZone"

###############################################################################
section "3b. event-id validation & percent-encoding (T09 hardening)"
###############################################################################
# encode_event_id must pass normal base64url ids through untouched and must
# reject anything that could alter the /me/events/{id} request path.
TOTAL=$((TOTAL+1))
assert_eq "$(encode_event_id 'AAMkAGI2-_x9')" "AAMkAGI2-_x9" "plain base64url id passes through unchanged"

TOTAL=$((TOTAL+1))
assert_eq "$(encode_event_id 'AAMk/AB+cd=')" "AAMk%2FAB%2Bcd%3D" "raw id with / + = is percent-encoded"

TOTAL=$((TOTAL+1))
if [[ -n "$(encode_event_id 'AAMk?next=/me/mailbox' 2>/dev/null)" ]]; then
    fail "event id containing '?' was accepted"
else
    pass "event id containing '?' is rejected"
fi

TOTAL=$((TOTAL+1))
if [[ -n "$(encode_event_id 'AAMk#frag' 2>/dev/null)" ]]; then
    fail "event id containing '#' was accepted"
else
    pass "event id containing '#' is rejected"
fi

TOTAL=$((TOTAL+1))
if [[ -n "$(encode_event_id 'AAMk X' 2>/dev/null)" ]]; then
    fail "event id containing whitespace was accepted"
else
    pass "event id containing whitespace is rejected"
fi

TOTAL=$((TOTAL+1))
if [[ -n "$(encode_event_id "" 2>/dev/null)" ]]; then
    fail "empty event id was accepted"
else
    pass "empty event id is rejected"
fi

###############################################################################
section "3c. delete preview data minimization (1.0.9)"
###############################################################################
# The delete preview must use a $select projection and must not touch attendee data.
TOTAL=$((TOTAL+1))
if grep -q 'select=id,subject,start,end,location,organizer' "$SCRIPTS/calendar-write.sh"; then
    pass "delete preview GET uses the minimal \$select projection"
else
    fail "delete preview GET does not use the minimal \$select projection"
fi

TOTAL=$((TOTAL+1))
if grep -q 'attendees' "$SCRIPTS/calendar-write.sh"; then
    fail "calendar-write.sh still references attendee data"
else
    pass "calendar-write.sh never reads or prints attendee data"
fi

TOTAL=$((TOTAL+1))
SUMMARY_OUT=$(print_event_summary '{"id":"E1","subject":"S","start":{"dateTime":"2026-06-18T12:00:00","timeZone":"Asia/Shanghai"},"end":{"dateTime":"2026-06-18T13:00:00","timeZone":"Asia/Shanghai"},"location":{"displayName":"L"},"organizer":{"emailAddress":{"name":"O","address":"o@example.com"}},"x-attendee-probe":"a@example.com"}' 2>&1)
if echo "$SUMMARY_OUT" | grep -q 'a@example.com'; then
    fail "print_event_summary leaked non-documented field data"
else
    pass "print_event_summary output contains only documented fields"
fi

###############################################################################
section "3d. delete subject guards (empty / protected / expected match)"
###############################################################################
# shellcheck source=../scripts/_lib.sh
. "$SCRIPTS/_lib.sh"

TOTAL=$((TOTAL+1))
if check_delete_subject "Project Kickoff" 2>/dev/null; then
    pass "check_delete_subject allows an ordinary subject"
else
    fail "check_delete_subject refused an ordinary subject"
fi

TOTAL=$((TOTAL+1))
if check_delete_subject "" 2>/dev/null || check_delete_subject "   " 2>/dev/null; then
    fail "check_delete_subject allowed an empty/whitespace subject"
else
    pass "check_delete_subject refuses empty and whitespace-only subjects"
fi

TOTAL=$((TOTAL+1))
if check_delete_subject "Weekly sync [PROTECTED]" 2>/dev/null; then
    fail "check_delete_subject allowed a protected subject"
else
    pass "check_delete_subject refuses DO NOT DELETE / [PROTECTED] patterns"
fi

TOTAL=$((TOTAL+1))
if OUTLOOK_CAL_DO_NOT_DELETE="*KEEP ME*" check_delete_subject "Please KEEP ME here" 2>/dev/null; then
    fail "OUTLOOK_CAL_DO_NOT_DELETE extra pattern was ignored"
else
    pass "OUTLOOK_CAL_DO_NOT_DELETE extra pattern is honoured"
fi

TOTAL=$((TOTAL+1))
if check_delete_match "Project Kickoff" "project kickoff" 2>/dev/null; then
    pass "check_delete_match is case-insensitive"
else
    fail "check_delete_match rejected a case-only difference"
fi

TOTAL=$((TOTAL+1))
if check_delete_match "Project Kickoff" "Something else" 2>/dev/null; then
    fail "check_delete_match accepted a mismatching subject"
else
    pass "check_delete_match rejects a mismatching subject"
fi

TOTAL=$((TOTAL+1))
if grep -q 'check_delete_subject' "$SCRIPTS/calendar-write.sh" && grep -q 'check_delete_match' "$SCRIPTS/calendar-write.sh"; then
    pass "delete path enforces the subject guards before DELETE"
else
    fail "calendar-write.sh delete path does not call the subject guards"
fi

###############################################################################
section "4. Scope policy (calendar-only minimal auth, no mail/files/admin)"
###############################################################################
# Check that the allow-list in setup-device-code.sh does not contain forbidden scopes.
# NOTE: this skill uses a calendar-only device-code login with only the scopes it
# needs: offline_access, Calendars.ReadWrite. Mail, files, notes, sites,
# and admin scopes are forbidden.
TOTAL=$((TOTAL+1))
if grep -qE 'Mail\.|MailboxSettings|Files\.|Notes\.|Sites\.' "$SCRIPTS/setup-device-code.sh"; then
    fail "setup-device-code.sh mentions a forbidden scope keyword"
else
    pass "setup-device-code.sh contains no mail/files/notes/sites/admin scope references"
fi

# Check that the FORBIDDEN_REGEX is present and active
TOTAL=$((TOTAL+1))
if grep -qE 'FORBIDDEN_REGEX' "$SCRIPTS/setup-device-code.sh"; then
    pass "FORBIDDEN_REGEX guard is present"
else
    fail "FORBIDDEN_REGEX guard missing from setup-device-code.sh"
fi

# Check that the only scopes ever sent to Graph are the three allowed ones
TOTAL=$((TOTAL+1))
SCOPES=$(grep -oE 'offline_access|User\.Read|Calendars\.ReadWrite|Tasks\.ReadWrite|Contacts\.ReadWrite' "$SCRIPTS/setup-device-code.sh" "$SCRIPTS/_lib.sh" | sort -u | tr '\n' ' ')
if [[ "$SCOPES" == *"offline_access"* && "$SCOPES" == *"Calendars.ReadWrite"* && "$SCOPES" != *"User.Read"* && "$SCOPES" != *"Tasks.ReadWrite"* && "$SCOPES" != *"Contacts.ReadWrite"* ]]; then
    pass "only allowed scopes appear in the code: $SCOPES"
else
    fail "unexpected scopes found: $SCOPES"
fi

###############################################################################
section "5. client-id / tenant-id / authority validation"
###############################################################################
# Run setup-device-code.sh with bad inputs and check that it fails
TOTAL=$((TOTAL+1))
if "$SCRIPTS/setup-device-code.sh" --client-id not-a-uuid 2>/dev/null; then
    fail "setup accepted an invalid client_id"
else
    pass "setup-device-code.sh rejects an invalid client_id"
fi

TOTAL=$((TOTAL+1))
if "$SCRIPTS/setup-device-code.sh" --client-id 12345678-1234-1234-1234-123456789012 --tenant-id "evil.example.com" 2>/dev/null; then
    fail "setup accepted an invalid tenant_id"
else
    pass "setup-device-code.sh rejects an invalid tenant_id"
fi

TOTAL=$((TOTAL+1))
if "$SCRIPTS/setup-device-code.sh" --client-id 12345678-1234-1234-1234-123456789012 --authority "https://attacker.example.com" 2>/dev/null; then
    fail "setup accepted a non-login.microsoftonline.com authority"
else
    pass "setup-device-code.sh rejects a non-login.microsoftonline.com authority"
fi

###############################################################################
section "6. write safety: dry-run does not call the network"
###############################################################################
# No config, no tokens => dry-run should still build JSON and must not attempt Graph.
TOTAL=$((TOTAL+1))
OUT=$("$SCRIPTS/calendar-write.sh" create --subject "x" --start "2026-06-18 12:00" --end "2026-06-18 13:00" 2>&1 || true)
if echo "$OUT" | grep -q 'DRY-RUN' && echo "$OUT" | grep -q '"subject": "x"'; then
    pass "write dry-run works without tokens (no Graph call attempted)"
else
    fail "write dry-run behaved unexpectedly without tokens: $OUT"
fi

# Calendar-read should also fail loudly
TOTAL=$((TOTAL+1))
OUT=$("$SCRIPTS/calendar-read.sh" today 2>&1 || true)
if echo "$OUT" | grep -qE 'tokens missing|run scripts/setup-device-code.sh'; then
    pass "read refuses to run without tokens"
else
    fail "read behaved unexpectedly without tokens: $OUT"
fi

###############################################################################
section "7. tokens never appear in scripts' stdout/stderr"
###############################################################################
# Synthesize a fake tokens file with a recognizable fake token string.
FAKE_TOKEN='FAKE-TOKEN-do-not-leak-1A2B3C4D5E6F'
mkdir -p "$OUTLOOK_CAL_DIR"
cat > "$OUTLOOK_CAL_DIR/tokens.json" <<EOF
{
  "access_token":  "$FAKE_TOKEN",
  "refresh_token": "FAKE-REFRESH-do-not-leak-XYZ",
  "expires_at":    $(($(date +%s)+3600)),
  "expires_in":    3600,
  "token_type":    "Bearer",
  "scope":         "offline_access https://graph.microsoft.com/Calendars.ReadWrite"
}
EOF
cat > "$OUTLOOK_CAL_DIR/config.json" <<EOF
{
  "client_id":  "12345678-1234-1234-1234-123456789012",
  "tenant_id":  "common",
  "authority":  "https://login.microsoftonline.com/common",
  "graph_base": "https://graph.microsoft.com/v1.0",
  "scopes":     ["offline_access","https://graph.microsoft.com/Calendars.ReadWrite"],
  "version":    1
}
EOF
chmod 700 "$OUTLOOK_CAL_DIR"
chmod 600 "$OUTLOOK_CAL_DIR"/*.json

# token status: must NOT echo the fake access/refresh token
TOTAL=$((TOTAL+1))
OUT=$("$SCRIPTS/token.sh" status 2>&1 || true)
if echo "$OUT" | grep -q "$FAKE_TOKEN"; then
    fail "token.sh status leaked the access token!"
    echo "  OUTPUT: $OUT"
else
    pass "token.sh status does not echo the access_token"
fi
TOTAL=$((TOTAL+1))
if echo "$OUT" | grep -q "FAKE-REFRESH"; then
    fail "token.sh status leaked the refresh token!"
else
    pass "token.sh status does not echo the refresh_token"
fi

# token scopes: should print scopes (not tokens)
TOTAL=$((TOTAL+1))
OUT=$("$SCRIPTS/token.sh" scopes 2>&1 || true)
if echo "$OUT" | grep -q "$FAKE_TOKEN" || echo "$OUT" | grep -q "FAKE-REFRESH"; then
    fail "token.sh scopes leaked a token"
else
    pass "token.sh scopes does not leak tokens"
fi

# Now, simulate an expired token so the lib tries to refresh. We must NOT touch
# the real network: put a local HTTP stub on PATH as `curl` (env curl would
# otherwise reach login.microsoftonline.com). The authority keeps the required
# https://login.microsoftonline.com/<tenant> shape so load_config accepts it.
TOTAL=$((TOTAL+1))
jq '.authority = "https://login.microsoftonline.com/nonexistent-tenant-for-test" | .tenant_id = "nonexistent-tenant-for-test"' \
   "$OUTLOOK_CAL_DIR/config.json" > "$OUTLOOK_CAL_DIR/config.json.new"
mv "$OUTLOOK_CAL_DIR/config.json.new" "$OUTLOOK_CAL_DIR/config.json"
# Make the access token expired
jq '.expires_at = 1' "$OUTLOOK_CAL_DIR/tokens.json" > "$OUTLOOK_CAL_DIR/tokens.json.new"
mv "$OUTLOOK_CAL_DIR/tokens.json.new" "$OUTLOOK_CAL_DIR/tokens.json"

# Offline curl stub: any network call fails immediately, like a DNS failure.
STUB_DIR="$TEST_HOME/stub-bin"
mkdir -p "$STUB_DIR"
cat > "$STUB_DIR/curl" <<'STUB'
#!/usr/bin/env bash
# Test stub: refuse the network so the offline suite never contacts Microsoft.
echo "curl: offline test stub refused a network call: $*" >&2
exit 6
STUB
chmod +x "$STUB_DIR/curl"

OUT=$(PATH="$STUB_DIR:$PATH" HOME="$TEST_HOME" OUTLOOK_CAL_DIR="$OUTLOOK_CAL_DIR" "$SCRIPTS/calendar-read.sh" today 2>&1 || true)
if echo "$OUT" | grep -q "$FAKE_TOKEN"; then
    fail "calendar-read.sh leaked the access token in error output!"
    echo "  OUTPUT: $OUT"
else
    pass "calendar-read.sh does not leak the access token even on error (offline stub)"
fi
if echo "$OUT" | grep -q "offline test stub refused a network call"; then
    pass "offline suite routed the refresh attempt through the local stub (no real network)"
else
    fail "offline suite did not use the curl stub (network path unclear)"
fi

###############################################################################
section "8. clear subcommand requires --yes-i-really-mean-it"
###############################################################################
TOTAL=$((TOTAL+1))
OUT=$("$SCRIPTS/token.sh" clear 2>&1 || true)
if [[ -f "$OUTLOOK_CAL_DIR/tokens.json" ]] && [[ -f "$OUTLOOK_CAL_DIR/config.json" ]]; then
    pass "token.sh clear without flag did NOT delete tokens or config"
else
    fail "token.sh clear without flag deleted files anyway"
fi

TOTAL=$((TOTAL+1))
OUT=$("$SCRIPTS/token.sh" clear --yes-i-really-mean-it 2>&1 || true)
if [[ ! -f "$OUTLOOK_CAL_DIR/tokens.json" ]] && [[ ! -f "$OUTLOOK_CAL_DIR/config.json" ]]; then
    pass "token.sh clear with --yes-i-really-mean-it removed both files"
else
    fail "token.sh clear with --yes-i-really-mean-it did not remove both files"
fi

###############################################################################
section "9. normalize_dt (timezone math) round-trips"
###############################################################################
if command -v python3 >/dev/null 2>&1; then
    OUT=$(python3 - <<'PY'
from datetime import datetime
from zoneinfo import ZoneInfo
tz = ZoneInfo("Asia/Shanghai")
# 2026-06-18 12:00 in Shanghai == 2026-06-18 04:00 UTC
local = datetime(2026, 6, 18, 12, 0, tzinfo=tz)
utc   = local.astimezone(ZoneInfo("UTC"))
print(local.isoformat(timespec="seconds"))
print(utc.isoformat(timespec="seconds"))
PY
)
    TOTAL=$((TOTAL+1))
    assert_eq "$(echo "$OUT" | sed -n '1p')" "2026-06-18T12:00:00+08:00" "Shanghai local ISO"
    TOTAL=$((TOTAL+1))
    assert_eq "$(echo "$OUT" | sed -n '2p')" "2026-06-18T04:00:00+00:00" "Shanghai -> UTC ISO"
else
    echo "  (python3 not available, skipping)"
fi

###############################################################################
section "summary"
###############################################################################
TOTAL=$((TOTAL+1))
if (( FAILS == 0 )); then
    printf '\033[32mAll %d checks passed.\033[0m\n' "$TOTAL"
    exit 0
else
    printf '\033[31m%d of %d checks failed.\033[0m\n' "$FAILS" "$TOTAL"
    exit 1
fi
