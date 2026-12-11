// Resend delivery webhook.
//
// Create the endpoint in Resend:
//   Webhooks -> Add endpoint
//   URL:    https://<project-ref>.supabase.co/functions/v1/resend-webhook
//   Events: email.sent, email.delivered, email.delivery_delayed,
//           email.bounced, email.complained, email.failed,
//           email.suppressed, email.opened, email.clicked
//   Copy the signing secret into Supabase as RESEND_WEBHOOK_SECRET.
//
// Deploy:
//   supabase functions deploy resend-webhook --no-verify-jwt
//
// The endpoint is deliberately public at the gateway because Resend does not
// send a Supabase JWT. Every request is verified with Resend's Svix signature.

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { verifySvixSignature } from '../_shared/email/svix.ts';

const JSON_HEADERS = { 'Content-Type': 'application/json' };

type ResendTags = Array<{ name?: string; value?: string }> | Record<string, string>;

type ResendEvent = {
  type?: string;
  created_at?: string;
  data?: {
    email_id?: string;
    to?: string[] | string;
    from?: string;
    subject?: string;
    created_at?: string;
    tags?: ResendTags;
    bounce?: {
      message?: string;
      type?: string;
      subType?: string;
      diagnosticCode?: string[];
    };
    failed?: { reason?: string };
    suppressed?: { message?: string; type?: string };
  };
};

Deno.serve(async (request) => {
  if (request.method === 'GET') {
    return json({
      ok: true,
      service: 'resend-webhook',
      configured: Boolean(readWebhookSecret()),
    });
  }

  if (request.method !== 'POST') {
    return json({ ok: false, message: 'Use POST.' }, 405);
  }

  const secret = readWebhookSecret();
  if (!secret) {
    log({ level: 'error', event: 'resend_webhook.missing_secret' });
    return json({ ok: false, message: 'RESEND_WEBHOOK_SECRET is not set.' }, 500);
  }

  const rawBody = await request.text();
  if (!(await verifySvixSignature(rawBody, request.headers, secret))) {
    log({ level: 'warn', event: 'resend_webhook.invalid_signature' });
    return json({ ok: false, message: 'Invalid signature.' }, 401);
  }

  let event: ResendEvent;
  try {
    event = JSON.parse(rawBody) as ResendEvent;
  } catch {
    return json({ ok: false, message: 'Invalid JSON.' }, 400);
  }

  const type = String(event.type || '').trim();
  const data = event.data || {};
  const providerId = String(data.email_id || '').trim();
  if (!type || !providerId) {
    return json({ ok: false, message: 'Missing event type or email id.' }, 400);
  }

  const occurredAt = toIso(event.created_at || data.created_at);
  const recipient = Array.isArray(data.to) ? data.to[0] : data.to;
  const tags = normalizeTags(data.tags);
  const source = tags.event || null;
  const kind = tags.auth_action || tags.template || null;
  const bounceMessage =
    data.bounce?.message ||
    data.bounce?.diagnosticCode?.join('; ') ||
    data.bounce?.type ||
    null;
  const failedMessage = data.failed?.reason || null;
  const suppressedMessage = data.suppressed?.message || data.suppressed?.type || null;

  const supabaseUrl = Deno.env.get('SUPABASE_URL')?.trim();
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')?.trim();
  if (!supabaseUrl || !serviceKey) {
    log({ level: 'error', event: 'resend_webhook.missing_supabase' });
    return json({ ok: false, message: 'Supabase service credentials are not available.' }, 500);
  }

  const admin = createClient(supabaseUrl, serviceKey);

  // Store only delivery metadata, never a rendered email body.
  const safePayload = {
    type,
    created_at: event.created_at ?? null,
    data: {
      email_id: providerId,
      to: data.to ?? null,
      from: data.from ?? null,
      subject: data.subject ?? null,
      created_at: data.created_at ?? null,
      tags: data.tags ?? null,
      bounce: data.bounce ?? null,
      failed: data.failed ?? null,
      suppressed: data.suppressed ?? null,
    },
  };

  const { error: eventError } = await admin.from('email_events').upsert(
    {
      provider: 'resend',
      provider_id: providerId,
      event_type: type,
      recipient: recipient ? String(recipient).trim().toLowerCase() : null,
      subject: data.subject ? String(data.subject).slice(0, 500) : null,
      source,
      kind,
      occurred_at: occurredAt,
      payload: safePayload,
    },
    { onConflict: 'provider_id,event_type,occurred_at', ignoreDuplicates: true }
  );

  if (eventError) {
    log({
      level: 'error',
      event: 'resend_webhook.event_insert_failed',
      message: eventError.message,
    });
    return json({ ok: false, message: 'Could not record the event.' }, 500);
  }

  const queueUpdate: Record<string, unknown> = {
    provider_status: type,
    last_event_at: occurredAt,
  };
  if (type === 'email.delivered') {
    queueUpdate.delivered_at = occurredAt;
    queueUpdate.error = null;
  }
  if (type === 'email.delivery_delayed') {
    queueUpdate.error = 'Delivery delayed by the receiving mail server';
  }
  if (type === 'email.bounced') {
    queueUpdate.bounced_at = occurredAt;
    queueUpdate.error = `Bounced${bounceMessage ? `: ${bounceMessage}` : ''}`.slice(0, 500);
  }
  if (type === 'email.complained') {
    queueUpdate.error = 'Recipient marked the message as spam';
  }
  if (type === 'email.failed') {
    queueUpdate.error = `Failed${failedMessage ? `: ${failedMessage}` : ''}`.slice(0, 500);
  }
  if (type === 'email.suppressed') {
    queueUpdate.error = `Suppressed${suppressedMessage ? `: ${suppressedMessage}` : ''}`.slice(0, 500);
  }

  const { error: queueError } = await admin
    .from('email_queue')
    .update(queueUpdate)
    .eq('provider_id', providerId);

  if (queueError) {
    // The event is already recorded. Do not make Resend retry forever just
    // because the queue row could not be updated.
    log({
      level: 'warn',
      event: 'resend_webhook.queue_update_failed',
      message: queueError.message,
    });
  }

  log({
    level: 'info',
    event: 'resend_webhook.received',
    type,
    provider_id: providerId,
    recipient: recipient ? maskEmail(String(recipient)) : null,
    source,
    kind,
  });

  return json({ ok: true });
});

function readWebhookSecret(): string | null {
  const raw = Deno.env.get('RESEND_WEBHOOK_SECRET')?.trim();
  if (!raw) return null;
  return raw.replace(/^whsec_/, '');
}

function normalizeTags(tags: ResendTags | undefined): Record<string, string> {
  if (!tags) return {};
  if (Array.isArray(tags)) {
    return Object.fromEntries(
      tags
        .filter((tag) => tag && typeof tag.name === 'string' && typeof tag.value === 'string')
        .map((tag) => [String(tag.name), String(tag.value)])
    );
  }
  return Object.fromEntries(
    Object.entries(tags).filter(([, value]) => typeof value === 'string')
  ) as Record<string, string>;
}

function toIso(value: string | undefined): string {
  const parsed = value ? new Date(value) : new Date();
  return Number.isNaN(parsed.getTime()) ? new Date().toISOString() : parsed.toISOString();
}

function maskEmail(email: string): string {
  const [local, domain] = email.split('@');
  if (!local || !domain) return '***';
  const visible = local.slice(0, 1);
  return `${visible}${'*'.repeat(Math.max(1, local.length - 1))}@${domain}`;
}

function log(entry: Record<string, unknown>): void {
  console.log(JSON.stringify({ service: 'selorah-email', ...entry }));
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: JSON_HEADERS });
}
