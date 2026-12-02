#!/usr/bin/env bash
#
# Render every Supabase Auth email through the shared auth renderer and assert
# that the HTML and plain-text versions are accessible, include an unsubscribe
# link, and tell recipients not to reply.
#
# This script does not send anything. It uses Deno because the auth templates
# are TypeScript modules shared by the Edge Function.
#
# Usage:
#   DENO_BIN=/path/to/deno ./scripts/test-auth-email-templates.sh
#   # or with deno on PATH:
#   ./scripts/test-auth-email-templates.sh

set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
DENO_BIN="${DENO_BIN:-deno}"

if ! command -v "$DENO_BIN" >/dev/null 2>&1; then
  echo "Deno is required. Install Deno or set DENO_BIN to its path." >&2
  exit 1
fi

cd "$ROOT"

"$DENO_BIN" eval --no-lock '
Deno.env.set("SUPABASE_URL", "https://example.supabase.co");

const { renderAuthEmails } = await import("./supabase/functions/_shared/email/auth.ts");

const actions = [
  "signup",
  "recovery",
  "magiclink",
  "invite",
  "email_change",
  "email",
  "reauthentication",
  "password_changed_notification",
  "email_changed_notification",
  "phone_changed_notification",
  "identity_linked_notification",
  "identity_unlinked_notification",
  "mfa_factor_enrolled_notification",
  "mfa_factor_unenrolled_notification",
];

let passed = 0;
let failed = 0;

for (const action of actions) {
  const emails = renderAuthEmails({
    user: {
      id: "test-user",
      email: "ada@example.com",
      new_email: "new@example.com",
      user_metadata: { first_name: "Ada" },
    },
    email_data: {
      email_action_type: action,
      token: "123456",
      token_hash: "token-hash",
      token_new: "654321",
      token_hash_new: "token-hash-new",
      redirect_to: "https://www.selorah.app",
      site_url: "https://www.selorah.app",
      old_email: "old@example.com",
    },
  });

  for (const email of emails) {
    const checks = {
      "html document": email.html.includes("<html") && email.html.includes("lang=\"en\""),
      "presentational tables": email.html.includes("role=\"presentation\""),
      "no mailto links": !email.html.includes("mailto:") && !email.text.includes("mailto:"),
      "automated no-reply notice":
        /do not reply/i.test(email.html) && /do not reply/i.test(email.text),
      "unsubscribe link": /unsubscribe/i.test(email.html) && /unsubscribe/i.test(email.text),
    };

    const failedChecks = Object.entries(checks)
      .filter(([, ok]) => !ok)
      .map(([name]) => name);

    if (failedChecks.length) {
      failed += 1;
      console.log(`FAIL  ${action.padEnd(34)} ${email.kind}  (${failedChecks.join(", ")})`);
    } else {
      passed += 1;
      console.log(`PASS  ${action.padEnd(34)} ${email.kind}`);
    }
  }
}

console.log("");
console.log(`Passed: ${passed}  Failed: ${failed}`);
if (failed > 0) Deno.exit(1);
'
