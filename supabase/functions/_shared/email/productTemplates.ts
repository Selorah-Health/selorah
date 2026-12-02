import { BRAND } from './brand.ts';
import { formatDate, formatDateTime, layout, stringValue, type RenderedEmail } from './layout.ts';

export type QueuedEmail = {
  id: string;
  to_email: string;
  template: string;
  subject: string;
  payload: Record<string, unknown> | null;
  attempts?: number;
};

export function renderProductTemplate(email: QueuedEmail): RenderedEmail {
  const payload = email.payload || {};
  const firstName = stringValue(payload.first_name) || 'there';
  const surveyTitle = stringValue(payload.survey_title);
  const plan = stringValue(payload.plan);
  const expiresAt = stringValue(payload.expires_at);
  const points = stringValue(payload.points);
  const minutes = stringValue(payload.minutes);
  const amount = stringValue(payload.amount);
  const reference = stringValue(payload.reference);
  const bank = stringValue(payload.bank);
  const event = stringValue(payload.event);
  const eventTime = stringValue(payload.time);
  const device = stringValue(payload.device);
  const city = stringValue(payload.city);
  const role = stringValue(payload.role);
  const organization = stringValue(payload.organization);
  const inviteUrl = stringValue(payload.invite_url);
  const accessUrl = stringValue(payload.access_url);
  const recordLabel = stringValue(payload.record_label);
  const accessScope = stringValue(payload.access_scope);
  const accessExpiresAt = stringValue(payload.access_expires_at);
  const sharerName = stringValue(payload.sharer_name);
  const referralCode = stringValue(payload.referral_code);
  const rewardPoints = stringValue(payload.reward_points);

  // Every message gets the preference link. Whether an address is suppressed
  // from queued delivery is a separate decision in send-email.
  const layoutFor = (input: Parameters<typeof layout>[0]) =>
    layout({ ...input, allowUnsubscribe: true });

  switch (email.template) {
    case 'waitlist_confirmation':
      return layoutFor({
        to: email.to_email,
        subject: email.subject || 'You are on the Selorah waitlist',
        preheader: city
          ? `Early access updates for ${city} are on the way.`
          : 'Early access updates are on the way.',
        eyebrow: 'Waitlist',
        heading: city ? `You are on the list for ${city}` : 'You are on the list',
        paragraphs: [
          `Hi ${firstName}, you are on the Selorah waitlist. We will email you when early access opens in your city.`,
          role === 'hospital' || role === 'doctor'
            ? 'We will also share the hospital and clinician onboarding steps before launch.'
            : 'In the meantime, you can read the blog for product updates and practical notes on portable health records.',
        ],
        details: [
          { label: 'Role', value: role || 'Patient' },
          { label: 'City', value: city || 'Not provided' },
        ],
        action: { label: 'Read the latest updates', href: `${BRAND.site}/blog` },
        note: 'You can update your city or role from the waitlist page. We will not send spam.',
      });

    case 'welcome':
      return layoutFor({
        to: email.to_email,
        subject: email.subject || `Welcome to ${BRAND.name}`,
        preheader: 'Your health records, finally in one place.',
        eyebrow: 'Welcome',
        heading: `Welcome, ${firstName}`,
        paragraphs: [
          'Your Selorah account is ready. Your health records stay encrypted and portable, and you decide who can see them.',
          'Add your first record, invite a doctor with a temporary QR code, and keep your care history in one place.',
        ],
        action: { label: 'Open your dashboard', href: `${BRAND.site}/dashboard` },
        note: 'Start with one record. You can always add more later.',
      });

    case 'login_alert':
      return layoutFor({
        to: email.to_email,
        subject: email.subject || 'New sign in to your Selorah account',
        preheader: 'A new sign in was recorded on your account.',
        eyebrow: 'Security',
        heading: 'New sign in to your account',
        paragraphs: [
          `Hi ${firstName}, a new sign in was recorded on your Selorah account.`,
          'If this was you, no action is needed. We send this message so an unexpected sign in never goes unnoticed.',
        ],
        details: [
          {
            label: 'Time',
            value: eventTime
              ? formatDateTime(eventTime)
              : formatDateTime(new Date().toISOString()),
          },
          { label: 'Device', value: device || 'Unknown device' },
        ],
        action: { label: 'Review security', href: `${BRAND.site}/dashboard/security` },
        note: `If this was not you, change your password immediately and contact support at ${BRAND.contact}.`,
      });

    case 'new_survey':
      return layoutFor({
        to: email.to_email,
        subject: email.subject || 'A new paid survey is waiting for you',
        preheader: `${surveyTitle || 'A new survey'} is open on Selorah.`,
        eyebrow: 'Paid research',
        heading: surveyTitle ? `New survey: ${surveyTitle}` : 'A new paid survey is waiting',
        paragraphs: [
          `Hi ${firstName}, a researcher has published a new survey on Selorah.`,
          'Every question is worth 1 point, and each point is worth ₦20 when you withdraw.',
        ],
        details: [
          { label: 'Reward', value: '₦20 per point' },
          { label: 'Questions', value: points || 'Open the survey to see' },
          { label: 'Estimated time', value: minutes ? `${minutes} minutes` : 'A few minutes' },
        ],
        action: { label: 'Start the survey', href: `${BRAND.site}/dashboard/research` },
        note: 'Survey points are the only cash reward. Health points track progress and are not cash.',
      });

    case 'upgrade':
      return layoutFor({
        to: email.to_email,
        subject: email.subject || 'Your Selorah Pro plan is active',
        preheader: 'Your Selorah Pro plan is active.',
        eyebrow: 'Subscription',
        heading: 'Your Selorah Pro plan is active',
        paragraphs: [
          `Hi ${firstName}, your ${plan || 'Selorah Pro'} subscription is now active.`,
          expiresAt
            ? `Your plan is paid through ${formatDate(expiresAt)}.`
            : 'Your plan is paid and ready to use.',
          'Pro includes unlimited record storage, priority sharing, and the full research rewards programme.',
        ],
        details: [
          { label: 'Plan', value: plan || 'Selorah Pro' },
          { label: 'Paid through', value: expiresAt ? formatDate(expiresAt) : 'Active' },
        ],
        action: { label: 'Manage your plan', href: `${BRAND.site}/dashboard/settings` },
        note: 'You can cancel from Settings. Your access stays active until the paid-through date.',
      });

    case 'payment_receipt':
      return layoutFor({
        to: email.to_email,
        subject: email.subject || 'Your Selorah payment receipt',
        preheader: 'Your payment has been confirmed.',
        eyebrow: 'Payment received',
        heading: 'Your payment is confirmed',
        paragraphs: [
          `Hi ${firstName}, we received your payment and your Selorah account has been updated.`,
          'Keep this email as your receipt. You can also find the payment in your billing history.',
        ],
        details: [
          { label: 'Amount', value: amount || 'See billing history' },
          { label: 'Reference', value: reference || 'Not provided' },
          { label: 'Date', value: eventTime || formatDate(new Date().toISOString()) },
        ],
        action: { label: 'View billing history', href: `${BRAND.site}/dashboard/billing` },
      });

    case 'withdrawal_paid':
      return layoutFor({
        to: email.to_email,
        subject: email.subject || 'Your Selorah withdrawal has been paid',
        preheader: 'Your withdrawal has been sent to your bank.',
        eyebrow: 'Withdrawal paid',
        heading: 'Your withdrawal has been sent',
        paragraphs: [
          `Hi ${firstName}, your withdrawal has been processed and sent to your bank account.`,
          'Bank processing times can vary. If it does not arrive, contact support at selorah.app/contact with the reference below.',
        ],
        details: [
          { label: 'Amount', value: amount || 'See earnings' },
          { label: 'Bank', value: bank || 'Saved bank account' },
          { label: 'Reference', value: reference || 'Not provided' },
        ],
        action: { label: 'View earnings', href: `${BRAND.site}/dashboard/earnings` },
      });

    case 'password_reset_success':
      return layoutFor({
        to: email.to_email,
        subject: email.subject || 'Your Selorah password was changed',
        preheader: 'Your account password was updated.',
        eyebrow: 'Security',
        heading: 'Your password was changed',
        paragraphs: [
          `Hi ${firstName}, the password for your Selorah account was changed successfully.`,
          'If you made this change, no action is needed. If you did not, secure your account immediately.',
        ],
        details: [
          {
            label: 'Time',
            value: eventTime
              ? formatDateTime(eventTime)
              : formatDateTime(new Date().toISOString()),
          },
          { label: 'Device', value: device || 'Unknown device' },
        ],
        action: { label: 'Review security', href: `${BRAND.site}/dashboard/security` },
        note: `If this was not you, reset your password again and contact support at ${BRAND.contact}.`,
      });

    case 'record_shared':
      return layoutFor({
        to: email.to_email,
        subject: email.subject || 'A Selorah record was shared with you',
        preheader: 'A patient has shared a record with you.',
        eyebrow: 'Record shared',
        heading: 'A record has been shared with you',
        paragraphs: [
          `Hi ${firstName}, ${sharerName || 'a patient'} has shared a Selorah record with you.`,
          'Only the scope below is available. Access stops automatically when the patient withdraws consent or the access window ends.',
        ],
        details: [
          { label: 'Shared by', value: sharerName || 'A Selorah patient' },
          { label: 'Record', value: recordLabel || 'Patient record' },
          { label: 'Scope', value: accessScope || 'As authorised by the patient' },
          {
            label: 'Access ends',
            value: accessExpiresAt ? formatDate(accessExpiresAt) : 'When consent is withdrawn',
          },
        ],
        action: { label: 'Open shared record', href: accessUrl || `${BRAND.site}/hospital/access` },
        note: 'Do not download, copy, or share identifiable patient data outside the authorised scope.',
      });

    case 'access_revoked':
      return layoutFor({
        to: email.to_email,
        subject: email.subject || 'Access to a Selorah record has ended',
        preheader: 'Your access to a patient record has been withdrawn.',
        eyebrow: 'Access ended',
        heading: 'Access to the record has ended',
        paragraphs: [
          `Hi ${firstName}, the patient has withdrawn access to their Selorah record.`,
          'You can no longer open this record. If you still need access, ask the patient to share it again.',
        ],
        details: [
          { label: 'Record', value: recordLabel || 'Patient record' },
          { label: 'Status', value: 'Access withdrawn' },
        ],
        action: { label: 'Open dashboard', href: `${BRAND.site}/dashboard` },
        note: 'Any copies you made outside the authorised scope must be deleted.',
      });

    case 'referral_reward':
      return layoutFor({
        to: email.to_email,
        subject: email.subject || 'You earned a Selorah referral reward',
        preheader: 'Your referral reward has been added to your account.',
        eyebrow: 'Referral reward',
        heading: 'You earned a referral reward',
        paragraphs: [
          `Hi ${firstName}, someone joined Selorah with your referral link and your reward is now available.`,
          'You can use your reward on your next withdrawal or keep it for later.',
        ],
        details: [
          { label: 'Reward', value: amount || (rewardPoints ? `${rewardPoints} points` : 'Added to your account') },
          { label: 'Referral code', value: referralCode || 'Your referral link' },
        ],
        action: { label: 'View earnings', href: `${BRAND.site}/dashboard/earnings` },
        note: 'Referral rewards are subject to the Selorah rewards terms.',
      });

    case 'security_alert':
      return layoutFor({
        to: email.to_email,
        subject: email.subject || 'A security change was made to your Selorah account',
        preheader: 'Review this security change.',
        eyebrow: 'Security',
        heading: 'A security change was made',
        paragraphs: [
          `Hi ${firstName}, a security setting on your Selorah account was changed.`,
          'If you made this change, no action is needed.',
        ],
        details: [
          { label: 'Change', value: event || 'Security setting updated' },
          { label: 'Time', value: eventTime || formatDate(new Date().toISOString()) },
          { label: 'Device', value: device || 'Unknown device' },
        ],
        action: { label: 'Review security', href: `${BRAND.site}/dashboard/security` },
        note: `If this was not you, change your password immediately and contact support at ${BRAND.contact}.`,
      });

    case 'hospital_invite':
      return layoutFor({
        to: email.to_email,
        subject: email.subject || `You have been invited to ${organization || 'a hospital'} on Selorah`,
        preheader: 'Accept your hospital workspace invitation.',
        eyebrow: 'Hospital invitation',
        heading: organization ? `Join ${organization} on Selorah` : 'Join your hospital on Selorah',
        paragraphs: [
          `Hi ${firstName}, ${organization || 'a hospital'} has invited you to a Selorah hospital workspace.`,
          'Your role and permissions are set by the hospital administrator. You will only see records that patients have authorised.',
        ],
        details: [
          { label: 'Organisation', value: organization || 'Hospital workspace' },
          { label: 'Role', value: role || 'Care team member' },
        ],
        action: {
          label: 'Accept invitation',
          href: inviteUrl || `${BRAND.site}/login`,
        },
        note: 'If you were not expecting this invitation, you can ignore this email.',
      });

    case 'partner_invite':
      return layoutFor({
        to: email.to_email,
        subject: email.subject || `You have been invited to ${organization || 'a Selorah partner workspace'}`,
        preheader: 'Accept your Selorah partner workspace invitation.',
        eyebrow: 'Partner invitation',
        heading: organization ? `Join ${organization} on Selorah` : 'Join your Selorah partner workspace',
        paragraphs: [
          `Hi ${firstName}, ${organization || 'a Selorah partner'} has invited you to a partner workspace.`,
          'Partner access is limited to the records and data patients or researchers have explicitly authorised.',
        ],
        details: [
          { label: 'Organisation', value: organization || 'Partner workspace' },
          { label: 'Role', value: role || 'Partner team member' },
        ],
        action: {
          label: 'Accept invitation',
          href: inviteUrl || `${BRAND.site}/login`,
        },
        note: 'If you were not expecting this invitation, you can ignore this email.',
      });

    case 'access_granted':
      return layoutFor({
        to: email.to_email,
        subject: email.subject || 'Access granted to a Selorah record',
        preheader: 'A patient has authorised temporary access.',
        eyebrow: 'Access granted',
        heading: 'A patient has granted access',
        paragraphs: [
          `Hi ${firstName}, a patient has authorised access to their Selorah record.`,
          'Only the scope below is available. Access stops automatically when the patient withdraws consent or the access window ends.',
        ],
        details: [
          { label: 'Record', value: recordLabel || 'Patient record' },
          { label: 'Scope', value: accessScope || 'As authorised by the patient' },
          {
            label: 'Access ends',
            value: accessExpiresAt ? formatDate(accessExpiresAt) : 'When consent is withdrawn',
          },
        ],
        action: { label: 'Open authorised records', href: accessUrl || `${BRAND.site}/hospital/access` },
        note: 'Do not download, copy, or share identifiable patient data outside the authorised scope.',
      });

    default:
      return layoutFor({
        to: email.to_email,
        subject: email.subject || `A message from ${BRAND.name}`,
        preheader: 'A new update from Selorah Health.',
        eyebrow: 'Update',
        heading: email.subject || `A message from ${BRAND.name}`,
        paragraphs: ['You have a new update from Selorah Health.'],
        action: { label: 'Open Selorah', href: `${BRAND.site}/dashboard` },
      });
  }
}
