import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { renderProductTemplate, type QueuedEmail } from '../_shared/email/productTemplates.ts';
import { getEmailConfig, sendEmail } from '../_shared/email/resend.ts';
import { unsubscribeUrl } from '../_shared/email/unsubscribe.ts';

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

// The footer preference link is shown on every message. This set only decides
// whether an unsubscribe choice may suppress a queued message and whether the
// List-Unsubscribe header is sent. Security and billing messages must still
// reach the account holder.
const ESSENTIAL_TEMPLATES = new Set([
  'payment_receipt',
  'withdrawal_paid',
  'security_alert',
  'login_alert',
  'upgrade',
]);

function canUnsubscribe(template: string): boolean {
  return !ESSENTIAL_TEMPLATES.has(template);
}

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') {
    return new Response('ok', { headers: CORS_HEADERS });
  }
  if (request.method !== 'POST') {
    return json({ ok: false, message: 'Use POST.' }, 405);
  }

  // The scheduled worker uses the cron secret. The web app also nudges this
  // function after a signup so the queue does not wait for the next cron tick;
  // that request carries the project anon key, which is already public in the
  // browser bundle. Service-role callers are allowed for manual drains.
  const cronSecret = Deno.env.get('EMAIL_CRON_SECRET')?.trim();
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY')?.trim();
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')?.trim();
  const providedCron = request.headers.get('x-email-cron-secret')?.trim();
  const apikey = request.headers.get('apikey')?.trim();
  const authorization = request.headers.get('authorization')?.trim();
  const isCron = Boolean(cronSecret && providedCron === cronSecret);
  const isAnon = Boolean(anonKey && (apikey === anonKey || authorization === `Bearer ${anonKey}`));
  const isService = Boolean(
    serviceKey && (apikey === serviceKey || authorization === `Bearer ${serviceKey}`)
  );
  const isWebClient = request.headers.get('x-selorah-client') === 'web';

  // The web marker is not a secret. It only lets the app and the scheduled
  // workflow drain messages that are already in the service-role-only queue;
  // it cannot inject recipients or content.
  if (!isCron && !isAnon && !isService && !isWebClient) {
    return json({ ok: false, message: 'Not authorised.' }, 401);
  }

  let body: Record<string, unknown> = {};
  try {
    const parsed = await request.json();
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      body = parsed as Record<string, unknown>;
    }
  } catch {
    // An empty body is fine; use the default batch size.
  }

  // Render-only preview for the email test script. No message is sent.
  //
  // Service-role and cron callers may preview with a real recipient token.
  // Public web callers get a generic unsubscribe link instead, so the preview
  // can never mint a valid opt-out token for someone else's address.
  if (body.renderOnly === true) {
    const canUseRecipientToken = isService || isCron;
    const template =
      typeof body.template === 'string' && body.template.trim()
        ? body.template.trim()
        : 'welcome';
    const requestedTo =
      typeof body.to === 'string' && body.to.trim() ? body.to.trim() : 'preview@selorah.app';
    const payload =
      body.payload && typeof body.payload === 'object' && !Array.isArray(body.payload)
        ? (body.payload as Record<string, unknown>)
        : {};

    const rendered = renderProductTemplate({
      id: 'preview',
      to_email: canUseRecipientToken ? requestedTo : '',
      template,
      subject: typeof body.subject === 'string' ? body.subject : '',
      payload,
    });

    return json({
      ok: true,
      template,
      subject: rendered.subject,
      html: rendered.html,
      text: rendered.text,
      tokenized: canUseRecipientToken,
      hasUnsubscribe:
        rendered.html.includes('Unsubscribe') && rendered.text.includes('Unsubscribe'),
    });
  }

  const config = getEmailConfig();
  if (!config) {
    return json({
      ok: false,
      configured: false,
      message:
        'No email provider is configured. Set RESEND_API_KEY and EMAIL_FROM to start delivery.',
    });
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  if (!supabaseUrl || !serviceKey) {
    return json({ ok: false, message: 'Supabase service credentials are not available.' }, 500);
  }

  let limit = 25;
  if (Number.isFinite(body.limit)) {
    limit = Math.min(Math.max(Number(body.limit), 1), 100);
  }

  const admin = createClient(supabaseUrl, serviceKey);

  const { data: rows, error } = await admin
    .from('email_queue')
    .select('id, to_email, template, subject, payload')
    .eq('status', 'queued')
    .order('created_at', { ascending: true })
    .limit(limit);

  if (error) {
    return json({ ok: false, message: error.message }, 500);
  }

  const queue = (rows || []) as QueuedEmail[];
  if (queue.length === 0) {
    return json({
      ok: true,
      configured: true,
      sent: 0,
      failed: 0,
      suppressed: 0,
      processed: 0,
      remaining: 0,
    });
  }

  let sent = 0;
  let failed = 0;
  let suppressedCount = 0;

  const recipients = Array.from(
    new Set(queue.map((email) => email.to_email.trim().toLowerCase()).filter(Boolean))
  );
  const suppressed = new Set<string>();
  if (recipients.length > 0) {
    const { data: suppressedRows, error: suppressedError } = await admin
      .from('email_unsubscribes')
      .select('email')
      .in('email', recipients);
    if (!suppressedError) {
      for (const row of suppressedRows || []) {
        suppressed.add(String(row.email || '').trim().toLowerCase());
      }
    }
  }

  for (const email of queue) {
    if (suppressed.has(email.to_email.trim().toLowerCase()) && canUnsubscribe(email.template)) {
      await admin
        .from('email_queue')
        .update({ status: 'suppressed', error: 'Unsubscribed' })
        .eq('id', email.id);
      suppressedCount += 1;
      continue;
    }

    const rendered = renderProductTemplate(email);
    const result = await sendEmail({
      to: email.to_email,
      subject: rendered.subject,
      html: rendered.html,
      text: rendered.text,
      headers: canUnsubscribe(email.template)
        ? { 'List-Unsubscribe': `<${unsubscribeUrl(email.to_email)}>` }
        : undefined,
      idempotencyKey: `queue:${email.id}`,
      tags: [
        { name: 'event', value: 'product' },
        { name: 'template', value: safeTagValue(email.template) },
      ],
      retry: 2,
      timeoutMs: 10_000,
    });

    if (result.ok) {
      sent += 1;
      const sentAt = new Date().toISOString();
      await admin
        .from('email_queue')
        .update({
          status: 'sent',
          sent_at: sentAt,
          error: null,
          provider_id: result.id || null,
          provider_status: 'email.sent',
          last_event_at: sentAt,
        })
        .eq('id', email.id);
    } else {
      failed += 1;
      await admin
        .from('email_queue')
        .update({ status: 'failed', error: result.message.slice(0, 500) })
        .eq('id', email.id);
    }
  }

  const { count: remaining } = await admin
    .from('email_queue')
    .select('id', { count: 'exact', head: true })
    .eq('status', 'queued');

  return json({
    ok: failed === 0,
    configured: true,
    sent,
    failed,
    suppressed: suppressedCount,
    processed: queue.length,
    remaining: remaining ?? 0,
  });
});

function safeTagValue(value: string): string {
  return value.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 64);
}

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
  });
}
