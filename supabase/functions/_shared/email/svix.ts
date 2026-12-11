// Resend uses Svix to sign webhooks. The signing secret is shown as
// `whsec_...`; callers strip that prefix before passing it here.

const MAX_CLOCK_SKEW_SECONDS = 300;

export async function verifySvixSignature(
  rawBody: string,
  headers: Headers,
  secret: string,
  nowSeconds = Math.floor(Date.now() / 1000)
): Promise<boolean> {
  const id = headers.get('svix-id')?.trim();
  const timestamp = headers.get('svix-timestamp')?.trim();
  const signature = headers.get('svix-signature')?.trim();
  if (!id || !timestamp || !signature) return false;

  const timestampSeconds = Number(timestamp);
  if (!Number.isFinite(timestampSeconds)) return false;
  if (Math.abs(nowSeconds - timestampSeconds) > MAX_CLOCK_SKEW_SECONDS) return false;

  try {
    const keyBytes = Uint8Array.from(atob(secret), (char) => char.charCodeAt(0));
    const key = await crypto.subtle.importKey(
      'raw',
      keyBytes,
      { name: 'HMAC', hash: 'SHA-256' },
      false,
      ['sign']
    );
    const signed = `${id}.${timestamp}.${rawBody}`;
    const digest = new Uint8Array(
      await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(signed))
    );
    const expected = btoa(String.fromCharCode(...digest));

    return signature
      .split(' ')
      .map((part) => part.trim())
      .filter(Boolean)
      .some((part) => {
        const [version, value] = part.split(',');
        return version === 'v1' && value === expected;
      });
  } catch {
    return false;
  }
}
