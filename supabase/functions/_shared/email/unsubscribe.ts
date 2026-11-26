import { Buffer } from 'node:buffer';
import {
  createCipheriv,
  createDecipheriv,
  createHash,
  createHmac,
  randomBytes,
} from 'node:crypto';

const SITE = 'https://www.selorah.app';
const SUPPORT = 'support@selorah.app';

function signingSecret(): string {
  return (
    Deno.env.get('EMAIL_UNSUBSCRIBE_SECRET')?.trim() ||
    Deno.env.get('EMAIL_CRON_SECRET')?.trim() ||
    ''
  );
}

function encryptionKey(secret: string): Buffer {
  // AES-256-GCM needs a 32-byte key. Hashing the configured secret keeps it
  // independent from the raw value while still rotating when the secret does.
  return createHash('sha256').update(secret).digest();
}

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

/**
 * A compact, opaque token that carries the address without putting it in the
 * URL. AES-GCM also authenticates the value, so a forged token cannot opt an
 * address out.
 */
export function unsubscribeToken(email: string): string | null {
  const secret = signingSecret();
  const normalized = normalizeEmail(email);
  if (!secret || !normalized) return null;

  try {
    const iv = randomBytes(12);
    const cipher = createCipheriv('aes-256-gcm', encryptionKey(secret), iv);
    const encrypted = Buffer.concat([
      cipher.update(normalized, 'utf8'),
      cipher.final(),
    ]);
    const tag = cipher.getAuthTag();
    return [iv, encrypted, tag].map((part) => part.toString('base64url')).join('.');
  } catch {
    return null;
  }
}

export function readUnsubscribeToken(token: string): string | null {
  const secret = signingSecret();
  if (!secret || !token) return null;

  const parts = token.split('.');
  if (parts.length !== 3) return null;

  try {
    const [ivPart, encryptedPart, tagPart] = parts;
    const decipher = createDecipheriv(
      'aes-256-gcm',
      encryptionKey(secret),
      Buffer.from(ivPart, 'base64url')
    );
    decipher.setAuthTag(Buffer.from(tagPart, 'base64url'));
    const plain = Buffer.concat([
      decipher.update(Buffer.from(encryptedPart, 'base64url')),
      decipher.final(),
    ]).toString('utf8');
    return normalizeEmail(plain);
  } catch {
    return null;
  }
}

export function unsubscribeUrl(email: string): string {
  const token = unsubscribeToken(email);
  if (!token) {
    return `mailto:${SUPPORT}?subject=${encodeURIComponent('Unsubscribe from Selorah email')}`;
  }
  return `${SITE}/unsubscribe?token=${encodeURIComponent(token)}`;
}

function safeEqual(left: string, right: string): boolean {
  const a = new TextEncoder().encode(left);
  const b = new TextEncoder().encode(right);
  if (a.length !== b.length) return false;
  let mismatch = 0;
  for (let index = 0; index < a.length; index += 1) {
    mismatch |= a[index] ^ b[index];
  }
  return mismatch === 0;
}

/**
 * Verify a token. New links use the encrypted token; older links used an HMAC
 * over the address plus an `email` query parameter. Both are supported so
 * already-sent messages can still be honoured.
 *
 * Fail closed when no secret is configured. An email-only link must never be
 * enough to unsubscribe someone else.
 */
export function verifyUnsubscribeToken(email: string, token: string): boolean {
  const normalized = normalizeEmail(email);
  if (!normalized || !token) return false;

  const decoded = readUnsubscribeToken(token);
  if (decoded) return safeEqual(decoded, normalized);

  const secret = signingSecret();
  if (!secret) return false;

  const expected = createHmac('sha256', secret).update(normalized).digest('base64url');
  return safeEqual(expected, token);
}
