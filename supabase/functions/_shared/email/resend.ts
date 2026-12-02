// Shared Resend delivery service for Supabase Edge Functions.
//
// Every Selorah email goes through Resend. Auth emails are sent by the
// auth-email-hook function, and product emails are drained from email_queue by
// the send-email function. Both use this module so timeouts, retries, logging,
// and error handling stay consistent.

export type EmailConfig = {
  apiKey: string;
  from: string;
};

export type EmailTag = { name: string; value: string };

export type SendEmailInput = {
  to: string | string[];
  subject: string;
  html: string;
  text?: string;
  idempotencyKey?: string;
  tags?: EmailTag[];
  headers?: Record<string, string>;
  timeoutMs?: number;
  retry?: number;
};

export type SendEmailResult =
  | { ok: true; id: string | null }
  | { ok: false; status: number | null; message: string; retryable: boolean };

export function getEmailConfig(): EmailConfig | null {
  const apiKey = Deno.env.get('RESEND_API_KEY')?.trim();
  // Selorah mail is sent from an unmonitored no-reply address. EMAIL_FROM is
  // still configurable for local/staging domains, but it must never point at
  // an inbox that invites replies.
  const from = Deno.env.get('EMAIL_FROM')?.trim() || 'Selorah Health <no-reply@selorah.app>';
  if (!apiKey) return null;

  return { apiKey, from };
}

export async function sendEmail(input: SendEmailInput): Promise<SendEmailResult> {
  const config = getEmailConfig();
  if (!config) {
    return {
      ok: false,
      status: null,
      message: 'Email provider is not configured. Set RESEND_API_KEY and EMAIL_FROM.',
      retryable: false,
    };
  }

  const recipients = (Array.isArray(input.to) ? input.to : [input.to])
    .map((value) => value.trim())
    .filter(Boolean);

  if (recipients.length === 0 || recipients.some((email) => !isEmail(email))) {
    return {
      ok: false,
      status: null,
      message: 'A valid recipient email address is required.',
      retryable: false,
    };
  }

  if (!input.subject.trim() || !input.html.trim()) {
    return {
      ok: false,
      status: null,
      message: 'Email subject and HTML body are required.',
      retryable: false,
    };
  }

  const maxRetries = Math.min(Math.max(input.retry ?? 0, 0), 3);
  const timeoutMs = Math.min(Math.max(input.timeoutMs ?? 10_000, 1_000), 20_000);
  const startedAt = Date.now();

  for (let attempt = 0; attempt <= maxRetries; attempt += 1) {
    const result = await sendOnce(config, input, recipients, timeoutMs);

    if (result.ok) {
      log({
        level: 'info',
        event: 'email.sent',
        to: maskEmail(recipients[0]),
        recipients: recipients.length,
        id: result.id,
        attempt: attempt + 1,
        duration_ms: Date.now() - startedAt,
      });
      return result;
    }

    const canRetry = result.retryable && attempt < maxRetries;
    log({
      level: canRetry ? 'warn' : 'error',
      event: canRetry ? 'email.retry' : 'email.failed',
      to: maskEmail(recipients[0]),
      recipients: recipients.length,
      status: result.status,
      attempt: attempt + 1,
      duration_ms: Date.now() - startedAt,
      message: result.message.slice(0, 300),
    });

    if (!canRetry) return result;
    await sleep(250 * 2 ** attempt);
  }

  return {
    ok: false,
    status: null,
    message: 'Email delivery failed after retries.',
    retryable: true,
  };
}

export function isEmailConfigured(): boolean {
  return getEmailConfig() !== null;
}

export function maskEmail(email: string): string {
  const [local, domain] = email.split('@');
  if (!local || !domain) return '***';
  return `${local.slice(0, 1)}***@${domain}`;
}

async function sendOnce(
  config: EmailConfig,
  input: SendEmailInput,
  recipients: string[],
  timeoutMs: number
): Promise<SendEmailResult> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);

  const headers: Record<string, string> = {
    Authorization: `Bearer ${config.apiKey}`,
    'Content-Type': 'application/json',
    'User-Agent': 'SelorahEmail/1.0',
  };

  if (input.idempotencyKey) {
    headers['Idempotency-Key'] = safeIdempotencyKey(input.idempotencyKey);
  }

  try {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers,
      signal: controller.signal,
      body: JSON.stringify({
        from: config.from,
        to: recipients,
        subject: input.subject,
        html: input.html,
        text: input.text || undefined,
        tags: input.tags?.length ? input.tags : undefined,
        headers: input.headers,
      }),
    });

    const body = await response.text();
    const payload = parseJson(body);

    if (response.ok) {
      return { ok: true, id: typeof payload?.id === 'string' ? payload.id : null };
    }

    return {
      ok: false,
      status: response.status,
      message: resendErrorMessage(response.status, payload, body),
      retryable: response.status === 408 || response.status === 429 || response.status >= 500,
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return {
      ok: false,
      status: null,
      message: controller.signal.aborted ? `Resend request timed out after ${timeoutMs}ms.` : message,
      retryable: true,
    };
  } finally {
    clearTimeout(timeout);
  }
}

function parseJson(value: string): Record<string, unknown> | null {
  try {
    const parsed = JSON.parse(value);
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

function resendErrorMessage(
  status: number,
  payload: Record<string, unknown> | null,
  raw: string
): string {
  const message =
    (typeof payload?.message === 'string' && payload.message) ||
    (typeof payload?.error === 'string' && payload.error) ||
    raw ||
    'Unknown Resend error';
  return `Resend ${status}: ${message}`.slice(0, 800);
}

function isEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

function safeIdempotencyKey(value: string): string {
  return value.replace(/[^a-zA-Z0-9:_-]/g, '-').slice(0, 250);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function log(entry: Record<string, unknown>): void {
  console.log(JSON.stringify({ service: 'selorah-email', ...entry }));
}
