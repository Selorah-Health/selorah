#!/usr/bin/env bash
#
# Render every Selorah product email template through the deployed send-email
# function and assert that the footer contains an unsubscribe link.
#
# This script never sends a message. It calls the service-role-only
# renderOnly mode and checks the generated HTML and text.
#
# Usage:
#   SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... ./scripts/test-email-templates.sh
#   # or load frontend/.env.local automatically:
#   ./scripts/test-email-templates.sh

set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

if [[ -f "$ROOT/frontend/.env.local" ]]; then
  set -a
  # shellcheck disable=SC1091
  source "$ROOT/frontend/.env.local"
  set +a
fi

: "${SUPABASE_URL:?Set SUPABASE_URL or add it to frontend/.env.local}"
: "${SUPABASE_SERVICE_ROLE_KEY:?Set SUPABASE_SERVICE_ROLE_KEY or add it to frontend/.env.local}"

endpoint="${SUPABASE_URL%/}/functions/v1/send-email"
tmp="$(mktemp)"
trap 'rm -f "$tmp"' EXIT

pass=0
fail=0

check_template() {
  local template="$1"
  local payload="$2"
  local http_code

  http_code="$(
    curl -sS -o "$tmp" -w '%{http_code}' \
      -X POST "$endpoint" \
      -H 'Content-Type: application/json' \
      -H 'x-selorah-client: web' \
      -H "apikey: ${SUPABASE_SERVICE_ROLE_KEY}" \
      --data "$(jq -n \
        --arg template "$template" \
        --argjson payload "$payload" \
        '{renderOnly: true, template: $template, to: "delivered@resend.dev", payload: $payload}')"
  )"

  if [[ "$http_code" != "200" ]]; then
    printf 'FAIL  %-26s HTTP %s\n' "$template" "$http_code"
    jq -r '.message // .' "$tmp" 2>/dev/null | head -3 || true
    fail=$((fail + 1))
    return
  fi

  if ! jq -e '.ok == true and .hasUnsubscribe == true' "$tmp" >/dev/null 2>&1; then
    printf 'FAIL  %-26s missing unsubscribe or render error\n' "$template"
    jq -r '{ok, subject, hasUnsubscribe, message}' "$tmp" 2>/dev/null | head -8 || true
    fail=$((fail + 1))
    return
  fi

  if jq -e '.html | test("mailto:")' "$tmp" >/dev/null 2>&1; then
    printf 'FAIL  %-26s contains a mailto: link\n' "$template"
    fail=$((fail + 1))
    return
  fi

  if ! jq -e '.html | test("do not reply"; "i")' "$tmp" >/dev/null 2>&1; then
    printf 'FAIL  %-26s missing the automated no-reply notice\n' "$template"
    fail=$((fail + 1))
    return
  fi

  printf 'PASS  %-26s %s\n' "$template" "$(jq -r '.subject' "$tmp")"
  pass=$((pass + 1))
}

check_template 'waitlist_confirmation' '{"first_name":"Ada","city":"Lagos","role":"patient"}'
check_template 'welcome' '{"first_name":"Ada"}'
check_template 'login_alert' '{"first_name":"Ada","device":"Chrome on macOS","time":"2026-11-27T22:00:00Z"}'
check_template 'new_survey' '{"first_name":"Ada","survey_title":"Care experience","points":"10","minutes":"5"}'
check_template 'upgrade' '{"first_name":"Ada","plan":"Selorah Pro","expires_at":"2027-11-27T00:00:00Z"}'
check_template 'payment_receipt' '{"first_name":"Ada","amount":"₦5,000","reference":"PAY-123","time":"2026-11-27T22:00:00Z"}'
check_template 'withdrawal_paid' '{"first_name":"Ada","amount":"₦2,000","bank":"GTBank ****1234","reference":"WD-123"}'
check_template 'password_reset_success' '{"first_name":"Ada","device":"Chrome on macOS","time":"2026-11-27T22:00:00Z"}'
check_template 'record_shared' '{"first_name":"Ada","sharer_name":"Dr Bello","record_label":"Visit report","access_scope":"Visit summary","access_expires_at":"2026-12-04T00:00:00Z","access_url":"https://www.selorah.app/hospital/access"}'
check_template 'access_granted' '{"first_name":"Ada","record_label":"Visit report","access_scope":"Visit summary","access_expires_at":"2026-12-04T00:00:00Z","access_url":"https://www.selorah.app/hospital/access"}'
check_template 'access_revoked' '{"first_name":"Ada","record_label":"Visit report"}'
check_template 'referral_reward' '{"first_name":"Ada","amount":"₦1,000","referral_code":"ADA-123"}'
check_template 'security_alert' '{"first_name":"Ada","event":"Password changed","time":"2026-11-27T22:00:00Z","device":"Chrome on macOS"}'
check_template 'hospital_invite' '{"first_name":"Ada","organization":"Lagos General","role":"Doctor","invite_url":"https://www.selorah.app/login"}'
check_template 'partner_invite' '{"first_name":"Ada","organization":"Research Co","role":"Researcher","invite_url":"https://www.selorah.app/login"}'

echo
echo "Passed: $pass  Failed: $fail"
[[ "$fail" -eq 0 ]]
