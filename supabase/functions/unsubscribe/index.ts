// Public unsubscribe endpoint for Selorah email.
//
// Deploy:
//   supabase functions deploy unsubscribe --no-verify-jwt
//
// Required function secrets:
//   SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are provided by Supabase.
//   EMAIL_UNSUBSCRIBE_SECRET signs and encrypts the link. EMAIL_CRON_SECRET is
//   used as a fallback so an existing deployment keeps working during rollout.

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import {
  normalizeEmail,
  readUnsubscribeToken,
  verifyUnsubscribeToken,
} from '../_shared/email/unsubscribe.ts';

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') {
    return new Response('ok', { headers: CORS_HEADERS });
  }

  if (request.method !== 'POST') {
    return json({ ok: false, message: 'Use POST.' }, 405);
  }

  let body: { email?: unknown; token?: unknown };
  try {
    body = await request.json();
  } catch {
    return json({ ok: false, message: 'A JSON body is required.' }, 400);
  }

  const providedEmail = normalizeEmail(typeof body.email === 'string' ? body.email : '');
  const token = typeof body.token === 'string' ? body.token : '';
  const tokenEmail = readUnsubscribeToken(token);
  const email = tokenEmail || providedEmail;

  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return json(
      { ok: false, message: 'This unsubscribe link is incomplete or invalid.' },
      400
    );
  }

  if (!verifyUnsubscribeToken(email, token)) {
    return json({ ok: false, message: 'This unsubscribe link is invalid.' }, 401);
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!supabaseUrl || !serviceKey) {
    return json({ ok: false, message: 'Email preferences are unavailable.' }, 500);
  }

  const admin = createClient(supabaseUrl, serviceKey);

  const { error: saveError } = await admin
    .from('email_unsubscribes')
    .upsert({ email, source: 'email_link' }, { onConflict: 'email' });

  if (saveError) {
    console.error(
      JSON.stringify({
        service: 'selorah-email',
        event: 'unsubscribe.save_failed',
        email: maskEmail(email),
        message: saveError.message,
      })
    );
    return json({ ok: false, message: 'We could not save your preference.' }, 500);
  }

  // Stop anything already waiting in the queue. Transactional messages are not
  // marketing and must still reach the account holder.
  await admin.rpc('suppress_queued_email', { p_email: email });

  console.log(
    JSON.stringify({
      service: 'selorah-email',
      event: 'unsubscribe.saved',
      email: maskEmail(email),
    })
  );

  return json({ ok: true, message: 'You have been unsubscribed.' });
});

function maskEmail(email: string) {
  const [local, domain] = email.split('@');
  if (!local || !domain) return '***';
  return `${local.slice(0, 1)}***@${domain}`;
}

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
  });
}
