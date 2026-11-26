// Supabase Auth Send Email Hook: deliver every auth email through Resend.
//
// Deploy:
//   supabase functions deploy auth-email-hook --no-verify-jwt
//
// Required function secrets:
//   RESEND_API_KEY
//   EMAIL_FROM
//   SEND_EMAIL_HOOK_SECRET   e.g. v1,whsec_...
//
// The hook is called by Supabase Auth, not by the app. It verifies the
// Standard Webhooks signature, renders the designed Selorah HTML, and sends
// through the shared Resend service. When this hook is enabled, Supabase stops
// using SMTP for auth emails.

import { Webhook } from 'https://esm.sh/standardwebhooks@1.0.0';
import { renderAuthEmails, type AuthHookPayload } from '../_shared/email/auth.ts';
import { getEmailConfig, maskEmail, sendEmail } from '../_shared/email/resend.ts';
import { unsubscribeUrl } from '../_shared/email/unsubscribe.ts';

const JSON_HEADERS = { 'Content-Type': 'application/json' };

Deno.serve(async (request) => {
  if (request.method === 'GET') {
    return json({
      ok: true,
      service: 'auth-email-hook',
      configured: Boolean(getEmailConfig()),
      hasResendKey: Boolean(Deno.env.get('RESEND_API_KEY')?.trim()),
      hasEmailFrom: Boolean(Deno.env.get('EMAIL_FROM')?.trim()),
      hasHookSecret: Boolean(readHookSecret()),
    });
  }

  if (request.method !== 'POST') {
    return json({ error: { http_code: 405, message: 'Use POST.' } }, 405);
  }

  const config = getEmailConfig();
  if (!config) {
    return json(
      {
        error: {
          http_code: 500,
          message: 'Email is not configured. Set RESEND_API_KEY and EMAIL_FROM.',
        },
      },
      500
    );
  }

  const secret = readHookSecret();
  if (!secret) {
    return json(
      {
        error: {
          http_code: 500,
          message: 'SEND_EMAIL_HOOK_SECRET is not set.',
        },
      },
      500
    );
  }

  const rawBody = await request.text();
  const headers = Object.fromEntries(request.headers);
  let payload: AuthHookPayload;

  try {
    const webhook = new Webhook(secret);
    payload = webhook.verify(rawBody, headers) as AuthHookPayload;
  } catch (error) {
    log({
      level: 'warn',
      event: 'auth_email.invalid_signature',
      message: errorMessage(error),
    });
    return json({ error: { http_code: 401, message: 'Invalid webhook signature.' } }, 401);
  }

  let emails;
  try {
    emails = renderAuthEmails(payload);
  } catch (error) {
    log({
      level: 'error',
      event: 'auth_email.render_failed',
      action: payload.email_data?.email_action_type || 'unknown',
      message: errorMessage(error),
    });
    return json(
      {
        error: {
          http_code: 400,
          message: 'The auth email payload could not be rendered.',
        },
      },
      400
    );
  }

  const webhookId = request.headers.get('webhook-id') || crypto.randomUUID();
  const action = String(payload.email_data?.email_action_type || 'unknown');

  const results = await Promise.all(
    emails.map(async (email) => {
      const result = await sendEmail({
        to: email.to,
        subject: email.subject,
        html: email.html,
        text: email.text,
        headers: { 'List-Unsubscribe': `<${unsubscribeUrl(email.to)}>` },
        idempotencyKey: `${webhookId}:${email.kind}:${email.to}`,
        tags: [
          { name: 'event', value: 'auth' },
          { name: 'auth_action', value: safeTagValue(action) },
        ],
        timeoutMs: 3_500,
        retry: 0,
      });

      return { email, result };
    })
  );

  const failed = results.filter(({ result }) => !result.ok);

  log({
    level: failed.length > 0 ? 'error' : 'info',
    event: failed.length > 0 ? 'auth_email.batch_failed' : 'auth_email.batch_sent',
    action,
    sent: results.length - failed.length,
    failed: failed.length,
    kinds: emails.map((email) => email.kind),
    recipients: emails.map((email) => maskEmail(email.to)),
  });

  if (failed.length > 0) {
    return json(
      {
        error: {
          http_code: 502,
          message: 'One or more auth emails could not be delivered.',
        },
      },
      502
    );
  }

  return json({ message: 'Auth email sent.' }, 200);
});

function readHookSecret(): string | null {
  const raw = Deno.env.get('SEND_EMAIL_HOOK_SECRET')?.trim();
  if (!raw) return null;
  return raw.replace(/^v1,whsec_/, '');
}

function safeTagValue(value: string): string {
  return value.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 64);
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function log(entry: Record<string, unknown>): void {
  console.log(JSON.stringify({ service: 'selorah-email', ...entry }));
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: JSON_HEADERS });
}
