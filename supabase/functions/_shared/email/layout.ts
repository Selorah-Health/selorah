import { BRAND, SOCIAL_LINKS } from './brand.ts';
import { unsubscribeUrl } from './unsubscribe.ts';

export type EmailDetail = { label: string; value: string };

export type LayoutInput = {
  subject: string;
  preheader?: string;
  eyebrow?: string;
  heading: string;
  paragraphs: string[];
  details?: EmailDetail[];
  action?: { label: string; href: string };
  code?: string;
  note?: string;
  /** Recipient address used to build the unsubscribe link. */
  to?: string;
  /**
   * Show the preference link in the footer. Every Selorah email now includes
   * one so the option is never hidden, even on transactional messages.
   * Suppression of essential account and security email is handled separately.
   */
  allowUnsubscribe?: boolean;
};

export type RenderedEmail = { subject: string; html: string; text: string };

export function layout(input: LayoutInput): RenderedEmail {
  const paragraphsHtml = input.paragraphs
    .map(
      (paragraph) =>
        `<p style="margin:0 0 16px;font-size:16px;line-height:1.65;color:${BRAND.ink};">${escapeHtml(
          paragraph
        )}</p>`
    )
    .join('');

  const detailsHtml = input.details?.length
    ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 22px;background:#F7F9FF;border:1px solid ${BRAND.border};border-radius:14px;">
         <tr>
           <td style="padding:8px 18px;">
             <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
               ${input.details
                 .map(
                   (detail) => `<tr>
                     <td style="padding:7px 0;font-size:16px;line-height:1.5;color:${BRAND.muted};">${escapeHtml(
                       detail.label
                     )}</td>
                     <td style="padding:7px 0;text-align:right;font-size:16px;line-height:1.5;font-weight:700;color:${BRAND.ink};">${escapeHtml(
                       detail.value
                     )}</td>
                   </tr>`
                 )
                 .join('')}
             </table>
           </td>
         </tr>
       </table>`
    : '';

  const codeHtml = input.code
    ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 22px;background:#F5F7FF;border:1px solid ${BRAND.border};border-radius:14px;">
         <tr>
           <td align="center" style="padding:22px 18px;">
             <p style="margin:0 0 8px;font-size:14px;line-height:1.4;letter-spacing:0.18em;text-transform:uppercase;color:${BRAND.muted};font-weight:800;">Verification code</p>
             <p style="margin:0;font-size:34px;line-height:1.2;letter-spacing:0.28em;color:${BRAND.ink};font-weight:800;">${escapeHtml(
               input.code
             )}</p>
           </td>
         </tr>
       </table>`
    : '';

  const actionHtml = input.action
    ? `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:24px 0 0;">
         <tr>
           <td style="border-radius:12px;background:${BRAND.deep};">
             <a href="${escapeHtml(
               input.action.href
             )}" style="display:inline-block;padding:14px 24px;font-size:16px;font-weight:700;color:#ffffff;text-decoration:none;border-radius:12px;">${escapeHtml(
               input.action.label
             )}</a>
           </td>
         </tr>
       </table>`
    : '';

  const noteHtml = input.note
    ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:24px 0 26px;background:#F5F7FF;border:1px solid ${BRAND.border};border-radius:10px;">
         <tr>
           <td style="padding:16px 18px;font-size:16px;line-height:1.65;color:${BRAND.muted};">${escapeHtml(
             input.note
           )}</td>
         </tr>
       </table>`
    : '';

  const socialHtml = SOCIAL_LINKS.map(
    (social) => `<td style="padding:0;">
      <a href="${social.href}" style="display:inline-block;padding:12px;text-decoration:none;">
        <img src="${social.icon}" width="20" height="20" alt="${social.name}" style="display:block;border:0;opacity:0.9;">
      </a>
    </td>`
  ).join('');

  const unsubscribeHref = input.to
    ? unsubscribeUrl(input.to)
    : `${BRAND.site}/unsubscribe`;
  // Render the preference link unconditionally. The suppression policy still
  // decides which templates may be skipped, but every footer exposes the link.
  const unsubscribeFooterHtml = `&nbsp;&middot;&nbsp;
                  <a href="${unsubscribeHref}" style="display:inline-block;padding:10px 6px;color:rgba(255,255,255,0.88);text-decoration:underline;">Unsubscribe</a>`;

  const html = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="color-scheme" content="light only">
    <meta name="supported-color-schemes" content="light only">
    <title>${escapeHtml(input.subject)}</title>
    <style>
      @media only screen and (max-width: 620px) {
        .email-outer { padding: 0 !important; }
        .email-card { width: 100% !important; border-radius: 0 !important; }
        .banner-cell { padding: 26px 24px 28px !important; }
        .banner-icon-cell { display: none !important; }
        .body-cell { padding: 28px 24px 8px !important; }
        .footer-cell { padding: 26px 24px 30px !important; }
        .banner-heading { font-size: 26px !important; }
      }
    </style>
  </head>
  <body style="margin:0;padding:0;background:${BRAND.background};font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;font-size:16px;-webkit-font-smoothing:antialiased;">
    <div style="display:none;font-size:1px;color:${BRAND.background};line-height:1px;max-height:0;max-width:0;opacity:0;overflow:hidden;">${escapeHtml(
      input.preheader || input.heading
    )}</div>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${BRAND.background};padding:36px 14px;" class="email-outer">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;background:#FFFFFF;border-radius:8px;overflow:hidden;" class="email-card">
            <tr>
              <td style="background:${BRAND.background};padding:0;">
                <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
                  <tr>
                    <td style="padding:28px 30px 30px;" class="banner-cell" valign="top">
                      <a href="${BRAND.site}" style="text-decoration:none;">
                        <img src="${BRAND.logo}" width="44" height="44" alt="${BRAND.name}" style="display:block;border:0;border-radius:11px;">
                      </a>
                      <p style="margin:22px 0 0;font-size:12px;line-height:1.4;letter-spacing:0.2em;text-transform:uppercase;color:#8FA8FF;font-weight:800;">${escapeHtml(
                        input.eyebrow || BRAND.name
                      )}</p>
                      <h1 class="banner-heading" style="margin:10px 0 0;font-size:30px;line-height:1.16;color:#FFFFFF;font-weight:800;letter-spacing:-0.02em;">${escapeHtml(
                        input.heading
                      )}</h1>
                      <p style="margin:12px 0 0;max-width:390px;font-size:16px;line-height:1.65;color:rgba(255,255,255,0.78);">${escapeHtml(
                        input.preheader || 'Private health records you control.'
                      )}</p>
                    </td>
                    <td width="118" align="center" valign="middle" style="padding:0 24px 0 0;" class="banner-icon-cell">
                      <div aria-hidden="true" style="width:74px;height:74px;border-radius:22px;background:${BRAND.deep};color:#FFFFFF;font-size:38px;line-height:74px;text-align:center;font-weight:300;box-shadow:0 18px 40px rgba(97,131,255,0.35);">+</div>
                    </td>
                  </tr>
                </table>
              </td>
            </tr>
            <tr>
              <td style="padding:34px 36px 8px;" class="body-cell">
                ${paragraphsHtml}
                ${detailsHtml}
                ${codeHtml}
                ${actionHtml}
                ${noteHtml}
              </td>
            </tr>
            <tr>
              <td style="background:${BRAND.background};padding:28px 36px 30px;" class="footer-cell">
                <p style="margin:0;font-size:16px;line-height:1.6;color:#FFFFFF;font-weight:800;">Stay in control. Stay informed.</p>
                <p style="margin:6px 0 0;font-size:16px;line-height:1.6;color:rgba(255,255,255,0.78);">Team Selorah</p>
                <table role="presentation" cellpadding="0" cellspacing="0" style="margin:18px 0 0;">
                  <tr>${socialHtml}</tr>
                </table>
                <p style="margin:20px 0 0;font-size:16px;line-height:1.6;color:rgba(255,255,255,0.82);">${BRAND.name} Limited, Lagos, Nigeria. This is an automated message from ${BRAND.noReply}; please do not reply.</p>
                <p style="margin:10px 0 0;font-size:16px;line-height:1.6;color:rgba(255,255,255,0.82);">
                  <a href="${BRAND.site}/privacy" style="display:inline-block;padding:10px 6px;color:rgba(255,255,255,0.88);text-decoration:underline;">Privacy</a>
                  &nbsp;&middot;&nbsp;
                  <a href="${BRAND.site}/terms" style="display:inline-block;padding:10px 6px;color:rgba(255,255,255,0.88);text-decoration:underline;">Terms</a>
                  ${unsubscribeFooterHtml}
                  &nbsp;&middot;&nbsp;
                  <a href="${BRAND.contact}" style="display:inline-block;padding:10px 6px;color:rgba(255,255,255,0.88);text-decoration:underline;">Contact support</a>
                </p>
              </td>
            </tr>
          </table>
          <p style="margin:18px 0 0;max-width:600px;text-align:center;font-size:14px;line-height:1.6;color:rgba(255,255,255,0.78);">You received this email because you have a Selorah account.</p>
        </td>
      </tr>
    </table>
  </body>
</html>`;

  const text = [
    input.heading,
    '',
    ...input.paragraphs,
    ...(input.details?.length ? [''] : []),
    ...(input.details || []).map((detail) => `${detail.label}: ${detail.value}`),
    ...(input.code ? ['', `Verification code: ${input.code}`] : []),
    input.action ? `\n${input.action.label}: ${input.action.href}` : '',
    input.note ? `\n${input.note}` : '',
    '',
    BRAND.name,
    `This is an automated message from ${BRAND.noReply}. Please do not reply.`,
    `Contact support: ${BRAND.contact}`,
    `${BRAND.site}/privacy - ${BRAND.site}/terms`,
    `Unsubscribe: ${unsubscribeHref}`,
  ]
    .filter((line, index, lines) => !(line === '' && lines[index - 1] === ''))
    .join('\n');

  return { subject: input.subject, html, text };
}

export function stringValue(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

export function formatDate(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString('en-NG', { day: 'numeric', month: 'long', year: 'numeric' });
}

export function formatDateTime(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString('en-NG', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}
