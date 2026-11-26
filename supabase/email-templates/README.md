# Selorah email templates

These files are the design source for Selorah email. They use the same brand,
colours, and layout as the app: a dark navy outer area, a white card, a dark
banner, a blue call to action, and a dark footer with social links.

## Auth email

The five HTML files are compiled into the Edge Function template module. Edit
the shared shell or the template copy in `generate.mjs`, then run:

```sh
node supabase/email-templates/generate.mjs
node supabase/email-templates/build-edge-templates.mjs
```

The second command writes
`supabase/functions/_shared/email/auth-templates.generated.ts`. Deploy
`auth-email-hook` after the generated file changes.

| Auth action | File |
| --- | --- |
| Confirm signup | `confirmation.html` |
| Reset password | `recovery.html` |
| Magic link | `magic-link.html` |
| Invite user | `invite.html` |
| Change email address | `email-change.html` |

The templates keep Go-style placeholders because the designs are easy to edit
that way. The hook replaces them before sending:

- `{{ .SiteURL }}` becomes the current site URL.
- `{{ .ConfirmationURL }}` becomes the Supabase verify URL.
- `{{ .UnsubscribeURL }}` becomes the signed email-preference link for the recipient.

Do not paste these files into Authentication, Emails. Auth email is delivered by
the `auth-email-hook` Send Email Hook, not by Supabase templates or SMTP. See
`docs/RESEND_SETUP.md` for deployment and hook setup.

Set the Auth Site URL to `https://www.selorah.app` and add these redirect URLs:

- `https://www.selorah.app/auth/callback`
- `https://selorah.app/auth/callback`
- `http://localhost:5199/auth/callback`
- `https://www.selorah.app/reset-password`
- `https://selorah.app/reset-password`
- `http://localhost:5199/reset-password`

The app callback reads the session, sends new patients to `/onboarding`, and
sends existing patients and staff to their portal. Recovery links are routed to
`/reset-password`; the app also redirects a recovery session that lands on the
home page or the generic callback.

## Product email

The `send-email` Edge Function renders these templates:

- `welcome`
- `new_survey`
- `upgrade`
- `payment_receipt`
- `withdrawal_paid`
- `security_alert`
- `login_alert`

Product email is queued in `public.email_queue` and delivered by Resend. The
layout includes the Selorah logo, an eyebrow label, a detail table, a clear call
to action, and a footer with Privacy, Terms, and Contact links.

Every template includes an Unsubscribe link in the footer. The link lets people
stop product and marketing email; essential account, security, and payment
messages may still be sent. Auth templates use the same `{{ .UnsubscribeURL }}`
placeholder so the preference path is consistent across every message.

See `docs/RESEND_SETUP.md` for DNS, secrets, deployment, the Send Email Hook, and
the scheduled queue worker.
