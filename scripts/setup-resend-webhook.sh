#!/usr/bin/env bash
set -euo pipefail

# Create or reuse the Resend webhook for Selorah, then store its signing
# secret as the RESEND_WEBHOOK_SECRET Supabase function secret.
#
# Requirements:
#   RESEND_API_KEY          Resend API key with webhook access
#   SUPABASE_ACCESS_TOKEN   Supabase personal access token
#   SUPABASE_PROJECT_ID     e.g. dbpyyhrbekamyejizson
#
# Usage:
#   RESEND_API_KEY=re_... \
#   SUPABASE_ACCESS_TOKEN=sbp_... \
#   SUPABASE_PROJECT_ID=dbpyyhrbekamyejizson \
#     ./scripts/setup-resend-webhook.sh
#
# The signing secret is never printed. If the sending key cannot manage
# webhooks, create the endpoint in the Resend dashboard and set the secret
# manually instead.

: "${RESEND_API_KEY:?Set RESEND_API_KEY}"
: "${SUPABASE_ACCESS_TOKEN:?Set SUPABASE_ACCESS_TOKEN}"
: "${SUPABASE_PROJECT_ID:?Set SUPABASE_PROJECT_ID}"

ENDPOINT="https://${SUPABASE_PROJECT_ID}.supabase.co/functions/v1/resend-webhook"
EVENTS='["email.sent","email.delivered","email.delivery_delayed","email.bounced","email.complained","email.failed","email.suppressed","email.opened","email.clicked"]'

webhooks="$(curl -fsS https://api.resend.com/webhooks \
  -H "Authorization: Bearer ${RESEND_API_KEY}")"

webhook_id="$(printf '%s' "$webhooks" | jq -r --arg endpoint "$ENDPOINT" '
  (if type == "array" then . else .data end)
  | map(select(.endpoint == $endpoint))
  | .[0].id // empty
')"

if [ -z "$webhook_id" ]; then
  created="$(curl -fsS -X POST https://api.resend.com/webhooks \
    -H "Authorization: Bearer ${RESEND_API_KEY}" \
    -H 'Content-Type: application/json' \
    --data "$(jq -n --arg endpoint "$ENDPOINT" --argjson events "$EVENTS" \
      '{endpoint: $endpoint, events: $events}')")"

  webhook_id="$(printf '%s' "$created" | jq -r '.id // empty')"
  signing_secret="$(printf '%s' "$created" | jq -r '.signing_secret // empty')"

  if [ -z "$webhook_id" ] || [ -z "$signing_secret" ]; then
    echo "Resend did not return a webhook id and signing secret." >&2
    exit 1
  fi

  echo "Created Resend webhook ${webhook_id}."
else
  detail="$(curl -fsS "https://api.resend.com/webhooks/${webhook_id}" \
    -H "Authorization: Bearer ${RESEND_API_KEY}")"
  signing_secret="$(printf '%s' "$detail" | jq -r '.signing_secret // empty')"

  if [ -z "$signing_secret" ]; then
    echo "The existing Resend webhook has no signing secret." >&2
    echo "Delete it in Resend and rerun this script." >&2
    exit 1
  fi

  echo "Reusing Resend webhook ${webhook_id}."
fi

payload="$(jq -n --arg value "$signing_secret" \
  '[{name: "RESEND_WEBHOOK_SECRET", value: $value}]')"

curl -fsS -X POST "https://api.supabase.com/v1/projects/${SUPABASE_PROJECT_ID}/secrets" \
  -H "Authorization: Bearer ${SUPABASE_ACCESS_TOKEN}" \
  -H 'Content-Type: application/json' \
  --data "$payload" >/dev/null

echo "Stored RESEND_WEBHOOK_SECRET in Supabase."
echo "Health check:"
curl -fsS "https://${SUPABASE_PROJECT_ID}.supabase.co/functions/v1/resend-webhook" | jq .
