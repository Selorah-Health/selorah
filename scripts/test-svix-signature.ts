import { verifySvixSignature } from '../supabase/functions/_shared/email/svix.ts';

Deno.test('verifies Svix signatures', async () => {
  const secretBytes = crypto.getRandomValues(new Uint8Array(32));
  const secret = btoa(String.fromCharCode(...secretBytes));
  const otherSecret = btoa(
    String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32)))
  );
  const id = 'msg_test_123';
  const timestamp = String(Math.floor(Date.now() / 1000));
  const body = JSON.stringify({
    type: 'email.delivered',
    created_at: new Date().toISOString(),
    data: { email_id: 're_test_123', to: ['person@example.com'], subject: 'Test' },
  });

  async function sign(payload: string, ts: string, signingSecret: string): Promise<string> {
    const bytes = Uint8Array.from(atob(signingSecret), (char) => char.charCodeAt(0));
    const key = await crypto.subtle.importKey(
      'raw',
      bytes,
      { name: 'HMAC', hash: 'SHA-256' },
      false,
      ['sign']
    );
    const digest = new Uint8Array(
      await crypto.subtle.sign(
        'HMAC',
        key,
        new TextEncoder().encode(`${id}.${ts}.${payload}`)
      )
    );
    return btoa(String.fromCharCode(...digest));
  }

  function headers(signature: string, ts = timestamp): Headers {
    return new Headers({
      'svix-id': id,
      'svix-timestamp': ts,
      'svix-signature': signature,
    });
  }

  function assert(condition: unknown, message: string): asserts condition {
    if (!condition) throw new Error(message);
  }

  const validSignature = await sign(body, timestamp, secret);

  assert(
    await verifySvixSignature(body, headers(`v1,${validSignature}`), secret, Number(timestamp)),
    'valid signature must pass'
  );

  assert(
    await verifySvixSignature(
      body,
      headers(`v1,bm90LXRoZS1yaWdodC1zaWduYXR1cmU= v1,${validSignature}`),
      secret,
      Number(timestamp)
    ),
    'one valid signature among several must pass'
  );

  assert(
    !(await verifySvixSignature(
      body,
      headers('v1,bm90LXRoZS1yaWdodC1zaWduYXR1cmU='),
      secret,
      Number(timestamp)
    )),
    'invalid signature must fail'
  );

  assert(
    !(await verifySvixSignature(
      body,
      headers(`v1,${validSignature}`),
      otherSecret,
      Number(timestamp)
    )),
    'a different signing secret must fail'
  );

  assert(
    !(await verifySvixSignature(
      '{"tampered":true}',
      headers(`v1,${validSignature}`),
      secret,
      Number(timestamp)
    )),
    'a tampered body must fail'
  );

  assert(
    !(await verifySvixSignature(
      body,
      headers(`v1,${validSignature}`, String(Number(timestamp) - 301)),
      secret,
      Number(timestamp)
    )),
    'a stale timestamp must fail'
  );

  assert(
    !(await verifySvixSignature(body, new Headers(), secret, Number(timestamp))),
    'missing Svix headers must fail'
  );

  const futureTimestamp = String(Number(timestamp) + 301);
  const futureSignature = await sign(body, futureTimestamp, secret);
  assert(
    !(await verifySvixSignature(
      body,
      headers(`v1,${futureSignature}`, futureTimestamp),
      secret,
      Number(timestamp)
    )),
    'a future timestamp outside the skew window must fail'
  );
});
