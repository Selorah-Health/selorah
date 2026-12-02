// Render Supabase Auth emails from the designed Selorah HTML templates.
//
// The Send Email Hook is the only auth email sender. It runs for signup,
// recovery, magic links, invites, email changes, OTP codes, reauthentication,
// and security notifications. Every message is rendered here and delivered by
// the shared Resend service.

import { AUTH_HTML_TEMPLATES } from './auth-templates.generated.ts';
import { BRAND } from './brand.ts';
import { escapeHtml, layout } from './layout.ts';
import { maskEmail } from './resend.ts';
import { unsubscribeUrl } from './unsubscribe.ts';

export type AuthActionType =
  | 'signup'
  | 'invite'
  | 'magiclink'
  | 'recovery'
  | 'email_change'
  | 'email'
  | 'reauthentication'
  | 'password_changed_notification'
  | 'email_changed_notification'
  | 'phone_changed_notification'
  | 'identity_linked_notification'
  | 'identity_unlinked_notification'
  | 'mfa_factor_enrolled_notification'
  | 'mfa_factor_unenrolled_notification';

export type AuthHookUser = {
  id: string;
  email?: string | null;
  new_email?: string | null;
  user_metadata?: Record<string, unknown> | null;
};

export type AuthHookEmailData = {
  token?: string | null;
  token_hash?: string | null;
  redirect_to?: string | null;
  email_action_type?: AuthActionType | string | null;
  site_url?: string | null;
  token_new?: string | null;
  token_hash_new?: string | null;
  old_email?: string | null;
  old_phone?: string | null;
  provider?: string | null;
  factor_type?: string | null;
};

export type AuthHookPayload = {
  user?: AuthHookUser | null;
  email_data?: AuthHookEmailData | null;
};

export type RenderedAuthEmail = {
  to: string;
  subject: string;
  html: string;
  text: string;
  /** Stable kind used for logs and Resend idempotency keys. */
  kind: string;
};

const NOTIFICATION_SUBJECTS: Record<string, string> = {
  password_changed_notification: 'Your Selorah password was changed',
  email_changed_notification: 'Your Selorah email was changed',
  phone_changed_notification: 'Your Selorah phone number was changed',
  identity_linked_notification: 'A sign-in method was linked to your Selorah account',
  identity_unlinked_notification: 'A sign-in method was removed from your Selorah account',
  mfa_factor_enrolled_notification: 'Two-step verification was added to your Selorah account',
  mfa_factor_unenrolled_notification: 'Two-step verification was removed from your Selorah account',
};

const NOTIFICATION_EVENTS: Record<string, string> = {
  password_changed_notification: 'Password changed',
  email_changed_notification: 'Email address changed',
  phone_changed_notification: 'Phone number changed',
  identity_linked_notification: 'Sign-in method linked',
  identity_unlinked_notification: 'Sign-in method removed',
  mfa_factor_enrolled_notification: 'Two-step verification added',
  mfa_factor_unenrolled_notification: 'Two-step verification removed',
};

export function renderAuthEmails(payload: AuthHookPayload): RenderedAuthEmail[] {
  const user = payload.user;
  const data = payload.email_data;

  if (!user || !data) {
    throw new Error('Auth hook payload is missing user or email_data.');
  }

  const action = String(data.email_action_type || '');
  const siteUrl = normalizeSiteUrl(data.site_url);
  const redirectTo =
    action === 'recovery'
      ? resolveRecoveryRedirect(data.redirect_to, siteUrl)
      : resolveRedirect(data.redirect_to, siteUrl);
  const firstName = resolveFirstName(user);

  switch (action) {
    case 'signup':
      return [
        renderTemplateEmail({
          to: requireEmail(user.email, 'user.email'),
          kind: 'signup',
          subject: 'Confirm your Selorah email',
          template: AUTH_HTML_TEMPLATES.signup,
          siteUrl,
          confirmationUrl: buildVerifyUrl(requireValue(data.token_hash, 'token_hash'), 'signup', redirectTo),
          firstName,
          textLines: [
            'Welcome to Selorah. You are one step away from a private health record that you control.',
            'Confirm your email address so we know this account belongs to you. The link is single use and expires soon.',
          ],
          note: 'If you did not create a Selorah account, ignore this email. No account will be activated without this confirmation.',
        }),
      ];

    case 'recovery':
      return [
        renderTemplateEmail({
          to: requireEmail(user.email, 'user.email'),
          kind: 'recovery',
          subject: 'Reset your Selorah password',
          template: AUTH_HTML_TEMPLATES.recovery,
          siteUrl,
          confirmationUrl: buildVerifyUrl(requireValue(data.token_hash, 'token_hash'), 'recovery', redirectTo),
          firstName,
          textLines: [
            'We received a request to reset the password for your Selorah account.',
            'Choose a new password using the secure link below. If you did not ask for this, you can ignore this email and your password will stay the same.',
          ],
          note: 'This link is single use and expires soon. For your safety, never share this link with anyone.',
        }),
      ];

    case 'magiclink':
      return [
        renderTemplateEmail({
          to: requireEmail(user.email, 'user.email'),
          kind: 'magiclink',
          subject: 'Your Selorah sign-in link',
          template: AUTH_HTML_TEMPLATES.magiclink,
          siteUrl,
          confirmationUrl: buildVerifyUrl(requireValue(data.token_hash, 'token_hash'), 'magiclink', redirectTo),
          firstName,
          textLines: [
            'Use the secure link below to sign in to your Selorah account.',
            'This link is single use. If you did not request it, you can ignore this email.',
          ],
          note: 'For your safety, never forward this email or share the sign-in link with anyone.',
        }),
      ];

    case 'invite':
      return [
        renderTemplateEmail({
          to: requireEmail(user.email, 'user.email'),
          kind: 'invite',
          subject: 'You have been invited to Selorah',
          template: AUTH_HTML_TEMPLATES.invite,
          siteUrl,
          confirmationUrl: buildVerifyUrl(requireValue(data.token_hash, 'token_hash'), 'invite', redirectTo),
          firstName,
          textLines: [
            'You have been invited to join Selorah, a patient owned health record.',
            'Accept the invitation below to create your account. If you were not expecting this invitation, you can ignore this email.',
          ],
          note: 'This invitation is tied to this email address. It should only be used by the person it was sent to.',
        }),
      ];

    case 'email':
    case 'reauthentication':
      return [
        renderOtpEmail({
          to: requireEmail(user.email, 'user.email'),
          kind: action,
          token: requireValue(data.token, 'token'),
          firstName,
          action,
        }),
      ];

    case 'email_change':
      return renderEmailChangeEmails(user, data, siteUrl, redirectTo, firstName);

    default:
      return [
        renderNotificationEmail({
          to: requireEmail(user.email, 'user.email'),
          action: action || 'security_notification',
          firstName,
          siteUrl,
        }),
      ];
  }
}

function renderEmailChangeEmails(
  user: AuthHookUser,
  data: AuthHookEmailData,
  siteUrl: string,
  redirectTo: string,
  firstName: string
): RenderedAuthEmail[] {
  const newEmail = requireEmail(user.new_email, 'user.new_email');
  const hasCurrentPair = Boolean(data.token && data.token_hash_new);
  const hasNewPair = Boolean(data.token_new && data.token_hash);

  if (hasCurrentPair && hasNewPair) {
    const currentEmail = requireEmail(user.email, 'user.email');
    const currentUrl = buildVerifyUrl(
      requireValue(data.token_hash_new, 'token_hash_new'),
      'email_change',
      redirectTo
    );
    const newUrl = buildVerifyUrl(requireValue(data.token_hash, 'token_hash'), 'email_change', redirectTo);

    return [
      renderEmailChangeCurrent({
        to: currentEmail,
        firstName,
        newEmail,
        confirmationUrl: currentUrl,
      }),
      renderTemplateEmail({
        to: newEmail,
        kind: 'email_change_new',
        subject: 'Confirm your new Selorah email',
        template: AUTH_HTML_TEMPLATES.email_change,
        siteUrl,
        confirmationUrl: newUrl,
        firstName,
        textLines: [
          `A request was made to change the email address on your Selorah account to ${newEmail}.`,
          'Confirm the change below. Until you do, your current email will stay active.',
        ],
        note: 'If you did not request this change, ignore this email and review your account security.',
      }),
    ];
  }

  const hash = data.token_hash || data.token_hash_new;
  const url = buildVerifyUrl(requireValue(hash, 'token_hash'), 'email_change', redirectTo);

  return [
    renderTemplateEmail({
      to: newEmail,
      kind: 'email_change_new',
      subject: 'Confirm your new Selorah email',
      template: AUTH_HTML_TEMPLATES.email_change,
      siteUrl,
      confirmationUrl: url,
      firstName,
      textLines: [
        `A request was made to change the email address on your Selorah account to ${newEmail}.`,
        'Confirm the change below. Until you do, your current email will stay active.',
      ],
      note: 'If you did not request this change, ignore this email and review your account security.',
    }),
  ];
}

function renderEmailChangeCurrent(input: {
  to: string;
  firstName: string;
  newEmail: string;
  confirmationUrl: string;
}): RenderedAuthEmail {
  const subject = 'Approve your Selorah email change';
  const email = layout({
    to: input.to,
    allowUnsubscribe: true,
    subject,
    preheader: `Approve the change to ${input.newEmail}.`,
    eyebrow: 'Email change',
    heading: 'Approve this email change',
    paragraphs: [
      `Hi ${input.firstName}, a request was made to change the email on your Selorah account to ${input.newEmail}.`,
      'Approve the change below. The new address also needs to confirm before the change is complete.',
    ],
    action: { label: 'Approve email change', href: input.confirmationUrl },
    note: 'If you did not request this change, ignore this email and review your account security.',
  });

  return {
    to: input.to,
    subject,
    html: email.html,
    text: textFor({
      firstName: input.firstName,
      lines: [
        `A request was made to change the email on your Selorah account to ${input.newEmail}.`,
        'Approve the change using the link below. The new address also needs to confirm before the change is complete.',
      ],
      url: input.confirmationUrl,
      note: 'If you did not request this change, ignore this email and review your account security.',
      unsubscribeTo: input.to,
    }),
    kind: 'email_change_current',
  };
}

function renderOtpEmail(input: {
  to: string;
  kind: string;
  token: string;
  firstName: string;
  action: 'email' | 'reauthentication';
}): RenderedAuthEmail {
  const isReauth = input.action === 'reauthentication';
  const subject = isReauth ? 'Your Selorah verification code' : 'Your Selorah sign-in code';
  const heading = isReauth ? 'Verify your identity' : 'Your sign-in code';
  const email = layout({
    to: input.to,
    allowUnsubscribe: true,
    subject,
    preheader: 'Use this one-time code to continue.',
    eyebrow: isReauth ? 'Identity check' : 'Secure sign in',
    heading,
    paragraphs: [
      `Hi ${input.firstName}, use the one-time code below to ${
        isReauth ? 'verify your identity' : 'sign in to Selorah'
      }.`,
      'The code expires shortly and can only be used once.',
    ],
    code: input.token,
    note: 'Never share this code with anyone. Selorah will never ask you for it.',
  });

  return {
    to: input.to,
    subject,
    html: email.html,
    text: textFor({
      firstName: input.firstName,
      lines: [
        `Use the one-time code below to ${isReauth ? 'verify your identity' : 'sign in to Selorah'}.`,
        'The code expires shortly and can only be used once.',
        '',
        `Verification code: ${input.token}`,
      ],
      note: 'Never share this code with anyone. Selorah will never ask you for it.',
      unsubscribeTo: input.to,
    }),
    kind: input.kind,
  };
}

function renderNotificationEmail(input: {
  to: string;
  action: string;
  firstName: string;
  siteUrl: string;
}): RenderedAuthEmail {
  const subject = NOTIFICATION_SUBJECTS[input.action] || 'A security update for your Selorah account';
  const event = NOTIFICATION_EVENTS[input.action] || 'Security setting updated';
  const securityUrl = `${input.siteUrl}/dashboard/security`;

  const email = layout({
    to: input.to,
    allowUnsubscribe: true,
    subject,
    preheader: 'Review this security update on your Selorah account.',
    eyebrow: 'Security',
    heading: subject,
    paragraphs: [
      `Hi ${input.firstName}, ${event.toLowerCase()} on your Selorah account.`,
      'If you made this change, no action is needed. If you did not, secure your account immediately.',
    ],
    details: [
      { label: 'Event', value: event },
      { label: 'Account', value: maskEmail(input.to) },
      { label: 'Time', value: new Date().toISOString() },
    ],
    action: { label: 'Review account security', href: securityUrl },
    note: `If this was not you, change your password immediately and contact support at ${BRAND.contact}.`,
  });

  return {
    to: input.to,
    subject,
    html: email.html,
    text: textFor({
      firstName: input.firstName,
      lines: [
        `${event} on your Selorah account.`,
        'If you made this change, no action is needed. If you did not, secure your account immediately.',
      ],
      url: securityUrl,
      note: `If this was not you, change your password immediately and contact support at ${BRAND.contact}.`,
      unsubscribeTo: input.to,
    }),
    kind: `notification:${input.action}`,
  };
}

function renderTemplateEmail(input: {
  to: string;
  kind: string;
  subject: string;
  template: string;
  siteUrl: string;
  confirmationUrl: string;
  firstName: string;
  textLines: string[];
  note: string;
}): RenderedAuthEmail {
  const preferenceUrl = unsubscribeUrl(input.to);
  const html = input.template
    .replaceAll('{{ .SiteURL }}', escapeHtml(input.siteUrl))
    .replaceAll('{{ .ConfirmationURL }}', escapeHtml(input.confirmationUrl))
    .replaceAll('{{ .UnsubscribeURL }}', escapeHtml(preferenceUrl))
    .replace('>Hi there,<', `>Hi ${escapeHtml(input.firstName)},<`)
    .replace('>Hello,<', `>Hello ${escapeHtml(input.firstName)},<`);

  return {
    to: input.to,
    subject: input.subject,
    html,
    text: textFor({
      firstName: input.firstName,
      lines: input.textLines,
      url: input.confirmationUrl,
      note: input.note,
      unsubscribeTo: input.to,
    }),
    kind: input.kind,
  };
}

function textFor(input: {
  firstName: string;
  lines: string[];
  url?: string;
  note?: string;
  unsubscribeTo?: string;
}): string {
  return [
    `Hi ${input.firstName},`,
    '',
    ...input.lines,
    ...(input.url ? ['', input.url] : []),
    ...(input.note ? ['', input.note] : []),
    '',
    BRAND.name,
    `This is an automated message from ${BRAND.noReply}. Please do not reply.`,
    `Contact support: ${BRAND.contact}`,
    BRAND.site,
    ...(input.unsubscribeTo ? [`Unsubscribe: ${unsubscribeUrl(input.unsubscribeTo)}`] : []),
  ].join('\n');
}

function buildVerifyUrl(
  tokenHash: string,
  actionType: string,
  redirectTo: string
): string {
  const supabaseUrl = Deno.env.get('SUPABASE_URL')?.trim();
  if (!supabaseUrl) {
    throw new Error('SUPABASE_URL is not available to the auth email hook.');
  }

  const url = new URL('/auth/v1/verify', supabaseUrl);
  url.searchParams.set('token', tokenHash);
  url.searchParams.set('type', actionType);
  if (redirectTo) url.searchParams.set('redirect_to', redirectTo);
  return url.toString();
}

function normalizeSiteUrl(value: string | null | undefined): string {
  const fallback = BRAND.site;
  const raw = value?.trim();
  if (!raw) return fallback;

  try {
    const url = new URL(raw);
    return `${url.origin}${url.pathname}`.replace(/\/+$/, '');
  } catch {
    return fallback;
  }
}

function resolveRedirect(
  value: string | null | undefined,
  siteUrl: string,
  fallbackPath = '/auth/callback'
): string {
  const raw = value?.trim();
  if (!raw) return `${siteUrl}${fallbackPath}`;

  try {
    return new URL(raw, `${siteUrl}/`).toString();
  } catch {
    return `${siteUrl}${fallbackPath}`;
  }
}

/**
 * Recovery links must land on the password form. Supabase falls back to the
 * Site URL when the requested redirect is not on its allow list, so normalise
 * the home page and the generic callback to /reset-password as well.
 */
function resolveRecoveryRedirect(
  value: string | null | undefined,
  siteUrl: string
): string {
  const resolved = resolveRedirect(value, siteUrl, '/reset-password');

  try {
    const url = new URL(resolved);
    if (url.pathname === '/' || url.pathname === '/auth/callback') {
      url.pathname = '/reset-password';
      url.search = '';
      url.hash = '';
    }
    return url.toString();
  } catch {
    return `${siteUrl}/reset-password`;
  }
}

function resolveFirstName(user: AuthHookUser): string {
  const metadata = user.user_metadata || {};
  const candidates = ['first_name', 'given_name', 'full_name', 'name'];

  for (const key of candidates) {
    const value = metadata[key];
    if (typeof value === 'string' && value.trim()) {
      return value.trim().split(/\s+/)[0];
    }
  }

  const email = user.email?.trim() || '';
  const local = email.split('@')[0];
  return local || 'there';
}

function requireEmail(value: string | null | undefined, field: string): string {
  const email = value?.trim();
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error(`Auth hook payload is missing a valid ${field}.`);
  }
  return email;
}

function requireValue(value: string | null | undefined, field: string): string {
  const normalized = value?.trim();
  if (!normalized) {
    throw new Error(`Auth hook payload is missing ${field}.`);
  }
  return normalized;
}
