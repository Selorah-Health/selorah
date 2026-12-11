# Resend and Supabase Auth email setup

This guide connects every Selorah email to Resend.

There are two delivery paths:

- `auth-email-hook` delivers Supabase Auth email through the Send Email Hook: signup confirmation, magic link, OTP, password reset, invite, email change, and security notices.
- `send-email` drains `public.email_queue` for product email: waitlist confirmation, welcome after confirmation, survey, upgrade, receipt, and security alert.

Both functions use the same Resend service in `supabase/functions/_shared/email/resend.ts`.

Do not configure Resend SMTP. The Send Email Hook is the auth delivery path. When the hook is enabled, Supabase stops using SMTP for auth email.

Project values:

- Supabase project ref: `dbpyyhrbekamyejizson`
- Functions base URL: `https://dbpyyhrbekamyejizson.supabase.co/functions/v1`
- Public site: `https://www.selorah.app`
- Support inbox: `support@selorah.app`

## 1. Verify the sending domain

1. Open the Resend dashboard, then Domains.
2. Add `selorah.app`. Do not add `www.selorah.app` as the sending domain.
3. Add every DNS record Resend gives you at your DNS provider. The records normally include MX, SPF, and DKIM.
4. If your DNS provider is Cloudflare, set these records to DNS only, not proxied.
5. Wait for Resend to show the domain as Verified.
6. Add a DMARC record for the root domain. Start in monitor mode:

```text
_dmarc.selorah.app  TXT  "v=DMARC1; p=none; rua=mailto:support@selorah.app; fo=1"
```

Do not invent DNS values. Copy the exact values from Resend. If an SPF record already exists, merge the Resend include instead of creating a second SPF record.

### Name.com DNS steps

1. Log in to Name.com and open the domain.
2. Open DNS Records and choose Add Record for each Resend record.
3. Use host `@` for the root domain. For a subdomain record, enter only the prefix.
4. Paste the exact value from Resend. Do not add quotes unless Resend includes them.
5. Set TTL to `300` while verifying. A longer TTL is fine after verification.
6. Do not create a second SPF record.
7. Wait for Resend to show Verified. This usually takes 15 minutes and can take up to 72 hours.

## 2. Create the Resend API key

1. In Resend, go to API Keys.
2. Create a key named `Selorah production`.
3. Give it Sending access for the verified domain only.
4. Copy the key once and store it in a password manager. It starts with `re_`.

The Vercel project already has a `RESEND_API_KEY` secret, but Vercel does not expose secret values after creation. If you cannot retrieve the existing key, create a new Resend key. Do not reuse a key you cannot rotate.

## 3. Set Supabase Edge Function secrets

Use the Supabase CLI from the repository root:

```bash
supabase login
supabase link --project-ref dbpyyhrbekamyejizson
supabase secrets set \
  RESEND_API_KEY="re_your_key" \
  EMAIL_FROM="Selorah Health <no-reply@selorah.app>" \
  EMAIL_CRON_SECRET="$(openssl rand -hex 32)" \
  EMAIL_UNSUBSCRIBE_SECRET="$(openssl rand -hex 32)"
```

Set `SEND_EMAIL_HOOK_SECRET` separately in section 5. Supabase generates that value when you create the Send Email Hook, so copy it from the hook screen instead of inventing one.

You can also set these in Supabase Dashboard, Edge Functions, Secrets.

Notes:

- `EMAIL_FROM` must use the verified domain. Selorah sends from `no-reply@selorah.app`; the address is not monitored.
- Do not set `EMAIL_REPLY_TO`. Every message is automated and the footer tells recipients not to reply. Support is available through the website contact form instead.
- `SEND_EMAIL_HOOK_SECRET` must match the secret shown in Authentication, Hooks, Send Email. Copy that value exactly. Do not invent it.
- `EMAIL_CRON_SECRET` protects the queue worker. Keep it private.
- `EMAIL_UNSUBSCRIBE_SECRET` encrypts and authenticates unsubscribe links. If it is not set, the functions fall back to `EMAIL_CRON_SECRET`, but rotating the cron secret will invalidate older unsubscribe links. Rotate this secret if it is ever exposed; old links stop working by design.
- `RESEND_WEBHOOK_SECRET` is optional until you create the Resend webhook. Set it to the `whsec_...` signing secret shown by Resend; see section 10. Without it, sending still works but delivery events are not recorded.
- Function secrets are available to every function in the project. You do not need to redeploy after changing a secret, but you do need to redeploy after changing function code.

## 4. Deploy the functions

```bash
supabase functions deploy auth-email-hook --no-verify-jwt
supabase functions deploy send-email --no-verify-jwt
supabase functions deploy unsubscribe --no-verify-jwt
supabase functions deploy resend-webhook --no-verify-jwt
```

`auth-email-hook` must be deployed without JWT verification because Supabase Auth calls it with a webhook signature, not a user JWT. It verifies the Standard Webhooks signature itself.

`send-email` is deployed without JWT verification because the scheduled worker calls it with `x-email-cron-secret`.

`unsubscribe` is deployed without JWT verification because the link is opened by the recipient. It verifies the signed unsubscribe token itself.

`resend-webhook` is deployed without JWT verification because Resend calls it server-to-server. It verifies the Svix signature with `RESEND_WEBHOOK_SECRET` and rejects stale requests.

The unsubscribe table is created by `supabase/migrations/20261119000000_email_unsubscribes.sql`. Apply it with the normal migration push:

```bash
supabase db push --remote --include-all --yes
```

Every product and marketing email footer includes an `Unsubscribe` link to:

```text
https://www.selorah.app/unsubscribe?token=...
```

The token is opaque and does not put the address in the URL. The page calls the `unsubscribe` function. The function writes the lowercased address to `public.email_unsubscribes` and moves queued marketing messages for that address to `suppressed`. `send-email` checks the same table before delivery, so an unsubscribe applies to future queue drains as well.

Every Selorah email now includes the footer preference link, including auth and security messages. Unsubscribing stops product and marketing email; essential account, security, and billing messages may still be sent. `send-email` only suppresses non-essential queued templates, and the `List-Unsubscribe` header is only sent for those templates.

## 5. Enable the Send Email Hook

1. Open Supabase Dashboard, Authentication, Hooks.
2. Open Send Email.
3. Enable the hook.
4. Set the URI to:

```text
https://dbpyyhrbekamyejizson.supabase.co/functions/v1/auth-email-hook
```

5. Copy the hook secret shown by Supabase. It starts with `v1,whsec_`.
6. Set that exact value as the function secret:

```bash
supabase secrets set SEND_EMAIL_HOOK_SECRET="v1,whsec_your_hook_secret"
```

7. Save the hook.
8. Send a test email from the hook screen.

The hook must return `200`, `202`, or `204`. The function returns `200` on success, `401` for a signature mismatch, `500` for missing configuration, and `502` when Resend rejects a message.

## 6. Auth URLs and settings

Supabase Dashboard, Authentication, URL Configuration:

- Site URL: `https://www.selorah.app`
- Redirect URLs:
  - `https://www.selorah.app/auth/callback`
  - `https://selorah.app/auth/callback`
  - `http://localhost:5199/auth/callback`
  - `https://www.selorah.app/reset-password`
  - `https://selorah.app/reset-password`
  - `http://localhost:5199/reset-password`

Recovery links must be allowed to return to `/reset-password`. If Supabase
falls back to the Site URL, the app detects the recovery session and forwards it
to the password form.

Supabase Dashboard, Authentication, Providers, Email:

- Keep the Email provider enabled. If it is disabled, email signups stop working.
- Keep `mailer_autoconfirm` off. If it is on, Supabase creates accounts without a confirmation email.
- Set reasonable Auth rate limits so the form cannot be used to send unlimited messages.

Do not enable Resend SMTP. The Send Email Hook replaces SMTP for auth email.

## 7. Verify the deployment

The functions have a read-only health check. It does not send email or drain the queue.

```bash
curl -s "https://dbpyyhrbekamyejizson.supabase.co/functions/v1/auth-email-hook"
curl -s "https://dbpyyhrbekamyejizson.supabase.co/functions/v1/send-email"
```

A healthy auth hook response looks like:

```json
{
  "ok": true,
  "service": "auth-email-hook",
  "configured": true,
  "hasResendKey": true,
  "hasEmailFrom": true,
  "hasHookSecret": true
}
```

A healthy queue worker response looks like:

```json
{
  "ok": true,
  "service": "send-email",
  "configured": true,
  "hasResendKey": true,
  "hasEmailFrom": true,
  "queueWorkerProtected": true
}
```

If either endpoint returns `404`, the function is not deployed. If `configured` is false, set `RESEND_API_KEY` and `EMAIL_FROM`. If `hasHookSecret` is false, set `SEND_EMAIL_HOOK_SECRET`.

## 8. Send a real test

1. Create a test account with an address you can open.
2. Check Resend, Emails, for the message and its delivery status.
3. Check Supabase, Edge Functions, Logs for `auth_email.batch_sent`.
4. Confirm the account from the email.
5. Check `public.email_queue` for the welcome message and let the worker drain it.
6. Check the inbox and spam folder.

Useful SQL:

```sql
select status, count(*)
from public.email_queue
group by status;

select id, to_email, template, status, error, created_at
from public.email_queue
order by created_at desc
limit 20;
```

## 9. Run the queue worker

The repository's `.github/workflows/email-queue.yml` already calls the worker every five minutes. It needs the `EMAIL_CRON_SECRET` GitHub secret. Set `SUPABASE_URL` and `SUPABASE_ANON_KEY` as GitHub secrets for a staging project, or use the production defaults. You can also run it on demand from the Actions tab.

If you prefer Supabase's scheduler, enable `pg_cron` and `pg_net` in Dashboard, Database, Extensions, then run this once in the SQL editor. Replace the secret placeholder first.

```sql
select cron.schedule(
  'selorah-send-email',
  '* * * * *',
  $$
  select net.http_post(
    url := 'https://dbpyyhrbekamyejizson.supabase.co/functions/v1/send-email',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-email-cron-secret', 'YOUR_EMAIL_CRON_SECRET'
    ),
    body := '{"limit":25}'::jsonb
  );
  $$
);
```

To stop the schedule:

```sql
select cron.unschedule('selorah-send-email');
```

An external scheduler such as a GitHub Action or cron-job.org also works. Call the same endpoint once a minute or once every five minutes.

## 10. Track delivery with the Resend webhook

Resend's `sent` status only means Resend accepted the API request. To see delivered, delayed, bounced, and complained events, create a webhook in Resend:

1. Open Resend, Webhooks, Add endpoint.
2. URL: `https://dbpyyhrbekamyejizson.supabase.co/functions/v1/resend-webhook`
3. Subscribe to `email.sent`, `email.delivered`, `email.delivery_delayed`, `email.bounced`, `email.complained`, `email.failed`, `email.suppressed`, `email.opened`, and `email.clicked`.
4. Copy the signing secret (`whsec_...`).
5. Store it as the `RESEND_WEBHOOK_SECRET` Supabase function secret. Optionally add the same value as the `RESEND_WEBHOOK_SECRET` GitHub secret so the production workflow keeps it in sync:

   ```bash
   supabase secrets set RESEND_WEBHOOK_SECRET="whsec_..." --project-ref dbpyyhrbekamyejizson
   ```

6. Deploy the endpoint (the production workflow does this automatically):

   ```bash
   supabase functions deploy resend-webhook --no-verify-jwt
   ```

If you have a Resend API key with webhook access, you can create or reuse the endpoint and store the secret in one step:

```bash
RESEND_API_KEY=re_... \
SUPABASE_ACCESS_TOKEN=sbp_... \
SUPABASE_PROJECT_ID=dbpyyhrbekamyejizson \
  ./scripts/setup-resend-webhook.sh
```

The script never prints the signing secret. If the sending key is restricted to sending only, use the dashboard steps above.

The endpoint verifies every request with the Svix signature and rejects requests older than five minutes. Events are stored in `public.email_events`; product queue rows are updated by `provider_id` with `provider_status`, `delivered_at`, `bounced_at`, and `last_event_at`.

Check the latest events for a recipient:

```sql
select event_type, provider_id, subject, source, kind, occurred_at
from public.email_events
where recipient = 'person@example.com'
order by occurred_at desc
limit 20;
```

Check product queue state:

```sql
select id, template, status, provider_status, delivered_at, bounced_at, error, created_at, sent_at
from public.email_queue
where to_email = 'person@example.com'
order by created_at desc
limit 10;
```

The health check returns `configured: true` after the secret is set:

```bash
curl https://dbpyyhrbekamyejizson.supabase.co/functions/v1/resend-webhook
```

## 11. Recover queued email

When Resend was not configured, product email stayed queued. That is intentional: no message is silently dropped.

After the health checks pass, trigger the worker:

```bash
curl -X POST \
  "https://dbpyyhrbekamyejizson.supabase.co/functions/v1/send-email" \
  -H "Content-Type: application/json" \
  -H "x-email-cron-secret: YOUR_EMAIL_CRON_SECRET" \
  -d '{"limit":25}'
```

Rows that are still `queued` will send. Rows marked `failed` stay failed until you review the error and reset them:

```sql
update public.email_queue
set status = 'queued', error = null
where id = 'THE_EMAIL_ID';
```

Do not bulk reset failures without reading the errors. A bad sender or unverified domain will fail again.

## 12. Troubleshooting

| Symptom | Likely cause | Fix |
| --- | --- | --- |
| Auth hook returns `404` | `auth-email-hook` is not deployed | Run `supabase functions deploy auth-email-hook --no-verify-jwt` |
| Auth hook returns `500` with `Email is not configured` | Missing `RESEND_API_KEY` or `EMAIL_FROM` | Set both secrets |
| Auth hook returns `500` with `SEND_EMAIL_HOOK_SECRET is not set` | Missing hook secret | Copy the secret from Authentication, Hooks, Send Email and set it |
| Auth hook returns `401` | Hook secret does not match | Copy the exact `v1,whsec_...` value again |
| Auth hook returns `502` | Resend rejected the message | Check Resend logs for a 403 or 422 |
| Signup says email sent but nothing arrives | Hook is not enabled, or the function is failing | Check the hook toggle and function logs |
| `send-email` returns `configured: false` | Missing Resend secrets | Set `RESEND_API_KEY` and `EMAIL_FROM` |
| Queue stays `queued` | Worker is not running or the cron secret is wrong | Check the schedule and `x-email-cron-secret` |
| `resend-webhook` returns `500` with `RESEND_WEBHOOK_SECRET is not set` | Webhook secret is missing | Add the secret from the Resend webhook endpoint |
| `resend-webhook` returns `401` | Signing secret does not match | Copy the exact `whsec_...` value again |
| Delivery stays at `email.sent` | Webhook is not configured or not receiving events | Check the Resend webhook deliveries and the function logs |
| `mailer_autoconfirm` is true | Confirmation email is disabled | Turn it off in Authentication, Providers, Email |
| Resend returns `403` | Domain is not verified | Finish DNS records and wait for verification |
| Resend returns `422` | Sender is not on the verified domain | Use `no-reply@selorah.app` |
| Messages go to spam | SPF, DKIM, or DMARC is missing | Fix DNS, then send a fresh test |

## 13. Security

- Never commit the Resend key, hook secret, cron secret, service role key, or database password.
- Use a Resend key with sending access only.
- Rotate a key immediately if it is exposed.
- Keep `SUPABASE_SERVICE_ROLE_KEY` server-side only.
- Do not put any secret in a `VITE_` variable. Vite variables are public.

## Quick checklist

- [ ] Resend domain is Verified.
- [ ] `RESEND_API_KEY` is set in Supabase.
- [ ] `EMAIL_FROM` is `Selorah Health <no-reply@selorah.app>`.
- [ ] `EMAIL_REPLY_TO` is not set, so replies are not routed to a mailbox.
- [ ] `SEND_EMAIL_HOOK_SECRET` matches the Auth hook secret.
- [ ] `auth-email-hook` is deployed.
- [ ] `send-email` is deployed.
- [ ] `RESEND_WEBHOOK_SECRET` is set.
- [ ] `resend-webhook` is deployed.
- [ ] Resend webhook endpoint points at the function.
- [ ] Send Email Hook is enabled and points at the function.
- [ ] Email provider is enabled and `mailer_autoconfirm` is off.
- [ ] Auth Site URL and redirect URLs are correct.
- [ ] The health checks return `configured: true`.
- [ ] A real signup email arrives.
- [ ] The queue worker is scheduled.
- [ ] Queued messages are drained.
