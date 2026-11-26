export type BlogStatus = 'draft' | 'published';

export interface BlogPost {
  id: string;
  slug: string;
  title: string;
  excerpt: string | null;
  content: string;
  cover_image_url: string | null;
  category: string;
  author_id: string | null;
  author_name: string;
  author_avatar_url: string | null;
  status: BlogStatus;
  seo_title: string | null;
  seo_description: string | null;
  published_at: string | null;
  created_at: string;
  updated_at: string;
}

export const BLOG_CATEGORIES = [
  'Announcement',
  'Product',
  'Health records',
  'Company',
  'Research',
  'FAQ',
];

export function slugify(value: string) {
  return value
    .trim()
    .toLowerCase()
    .replace(/['"]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}

export function formatBlogDate(value?: string | null) {
  if (!value) return 'Not published';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Not published';
  return new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(date);
}

export function readingTime(content: string) {
  const words = content.trim().split(/\s+/).filter(Boolean).length;
  const minutes = Math.max(1, Math.ceil(words / 200));
  return `${minutes} min read`;
}

export function blogPostPath(slug: string) {
  return `/blog/${slug}`;
}

export function isBlogPreview() {
  if (!import.meta.env.DEV || typeof window === 'undefined') return false;
  return new URLSearchParams(window.location.search).has('preview');
}

export function isMissingBlogTable(error: unknown) {
  if (!error || typeof error !== 'object') return false;
  const value = error as { code?: string; message?: string; details?: string };
  const code = value.code || '';
  const message = `${value.message || ''} ${value.details || ''}`.toLowerCase();
  return (
    code === '42P01' ||
    code === 'PGRST205' ||
    (message.includes('relation') && message.includes('does not exist')) ||
    message.includes('could not find the table') ||
    message.includes('schema cache')
  );
}

/**
 * The migration seeds this post. Keeping the same copy in the client means the
 * public blog still has a useful first post while a new environment is waiting
 * for the migration to be applied.
 */
export const BLOG_FALLBACK_POST: BlogPost = {
  id: 'fallback-welcome-to-selorah',
  slug: 'welcome-to-selorah',
  title: 'Welcome to the Selorah blog',
  excerpt: 'Announcements, product updates, and practical notes on portable health records.',
  content: `# Welcome to the Selorah blog

This is where we will share launch news, product changes, and practical notes about health records that finally move with the person who owns them.

## What to expect

- City launches and early access windows
- Product updates and new record features
- Plain language notes on privacy, consent, and sharing
- Stories from the build

## Why a blog

Important updates should not disappear in a chat thread. If you joined the waitlist, this is the place to find the details you need.

Thanks for being here early.

The Selorah Health team`,
  cover_image_url: '/blog/covers/welcome-to-selorah.svg',
  category: 'Announcement',
  author_id: null,
  author_name: 'Selorah Health',
  author_avatar_url: null,
  status: 'published',
  seo_title: null,
  seo_description: null,
  published_at: '2026-11-15T00:00:00.000Z',
  created_at: '2026-11-15T00:00:00.000Z',
  updated_at: '2026-11-15T00:00:00.000Z',
};

export const FAQ_BLOG_POST: BlogPost = {
  ...BLOG_FALLBACK_POST,
  id: 'preview-selorah-faq-all-audiences',
  slug: 'selorah-faq-patients-hospitals-insurers-and-researchers',
  title: 'Selorah FAQ: patients, hospitals, insurers, and researchers',
  excerpt:
    'The questions patients, hospitals, insurers, and researchers ask most about Selorah, consent, access, pricing, and research data.',
  category: 'FAQ',
  cover_image_url: '/blog/covers/selorah-faq-patients-hospitals-insurers-and-researchers.svg',
  published_at: '2026-11-18T00:00:00.000Z',
  created_at: '2026-11-18T00:00:00.000Z',
  updated_at: '2026-11-18T00:00:00.000Z',
  content: `# Selorah FAQ: patients, hospitals, insurers, and researchers

Selorah sits between patients and the institutions that need their health information. The patient owns the record. Hospitals, insurers, and researchers get access only through consent, a defined purpose, and an audit trail.

This guide collects the questions we hear most from each group. Some answers describe features that are scoped during onboarding or are still rolling out. If your question is not here, [contact us](/contact) and we will route it to the right team.

This is general product information, not medical or legal advice. For clinical decisions, speak to a qualified clinician. For legal or regulatory questions, speak to your compliance team.

## For patients and families

### What is Selorah?

Selorah is a patient-owned health record. You can keep results, scans, prescriptions, visit notes, allergies, medicines, and emergency information in one encrypted place. You decide who can see it, what they can see, and for how long.

### Is Selorah a hospital or an insurance company?

No. Selorah is a health record and access layer. We do not provide medical care, diagnose conditions, or pay claims. We give you a way to carry your history and share it with the people who provide care or review a claim.

### Who owns my medical record?

You own the record and the consent around it. Selorah holds the record on your behalf and gives you the controls to share, limit, or revoke access. An institution can use the record only inside the consent you grant.

### What can I store in Selorah?

You can store the information that matters across visits, including test results, scans, prescriptions, discharge notes, allergies, current medicines, major conditions, past surgeries, vaccination records, and emergency contacts. You can also upload photos or PDFs of records you already have.

### Do I need my hospital to be on Selorah?

No. A clinician can open a patient-shared link in any browser and see only the records you allowed. Hospitals that join get faster intake, NIN lookup, staff permissions, and a fuller audit trail.

### How does sharing work?

You create a share for a specific person or institution. You choose the records and the access window. The recipient opens the share through a secure link or QR code. Every open is logged, and you can revoke access when the visit or claim is over.

### Can I choose what to share?

Yes. You can share a summary, a single document, or a set of records. You do not have to share your full history for a routine visit. The recipient sees only what the consent covers.

### Can I set a time limit on access?

Yes. A share can expire after a set window. When the window closes, the link stops working. You can also revoke it earlier.

### What happens when I withdraw consent?

Access stops immediately for future opens. The institution can no longer use the shared link to open the record. The access log keeps the history of what happened while the consent was active.

### Who can see my records?

Only you, until you choose to share. When you share, the recipient sees the records and the access window you approved. Your access log shows who opened the record and when.

### Is my data encrypted?

Records are encrypted in transit and at rest. Access links are time limited, single purpose, and revocable. We do not sell patient health information.

### What happens if I lose my phone?

Contact us so we can help you secure the account and review active sessions. You can revoke shares and change your sign-in details. If your emergency profile is available on the device, treat the device as sensitive until it is secured.

### Can family members access my records?

Family sharing is built for trusted caregivers. You choose what a family member can see and for how long. For a child or dependent, the account holder or guardian manages access, and we can scope a specific guardianship case with you.

### What is the emergency profile?

The emergency profile keeps the facts that matter in the first minutes of an emergency, such as allergies, current medicines, blood type, major conditions, and an emergency contact. It is designed to be available when you need it, even if the network is down.

### Does Selorah work offline?

The emergency parts of your record are designed to be available on your device when you cannot load a website. Full record sharing still needs a connection so the access can be logged and controlled.

### How much does Selorah Pro cost?

Selorah Pro is ₦2,000 a month or ₦20,000 a year. The annual plan includes two months free. Pro includes unlimited encrypted storage, QR sharing, an emergency profile, family sharing, and priority record verification. It does not renew automatically.

### Is there a free plan?

Yes. A free plan keeps your records safe and accessible. Pro adds the full set of sharing, storage, and verification features. You can start free and upgrade when you need more.

### Which cities and countries do you cover?

We are starting in Nigeria and building for the rest of Africa. Join the waitlist or book an institutional demo and we will tell you when your city or rollout is ready. Institutional availability depends on the workflow and support needed for that market.

### Can I move my record to another city or country?

That is one of the reasons Selorah exists. Your record is portable, so a new clinician can see the history you choose to share instead of starting from zero. Cross-border access is still subject to local law and the consent you grant.

### How do I correct an error in my record?

Contact the facility that issued the record and ask for a correction. Selorah can keep your note or correction request alongside the record, but the source record should be corrected by the provider who created it. If you are unsure where to start, contact us and we will help you route it.

### Can I delete my account?

Yes, you can ask us to delete your account. Some records may be retained where law or a legitimate audit obligation requires it. We will explain what is deleted and what is retained before we act.

### Do you sell my data?

No. We do not sell patient health information. Institutions pay for consented access and workflow tools, not for a database of patient records.

### How do I report a privacy concern?

Contact us at customer@selorah.app or through the [contact page](/contact). Include what happened and any relevant dates. You can also read our [privacy policy](/privacy) and [data processing terms](/dpa).

## For hospitals, clinics, and care networks

### Do we have to replace our EMR or EHR?

No. Selorah works alongside your current EMR, paper process, or patient portal. Basic record sharing does not require a heavy EMR connection. Deeper integrations are scoped during onboarding.

### How does intake work?

A patient shares a QR code or link with your front desk or clinician. Your team verifies identity, opens only the approved records, and continues the normal intake process. The access is logged against the patient consent.

### What does a clinician see?

The clinician sees the records the patient approved, such as a summary, recent results, allergies, medicines, conditions, and uploaded documents. They do not get a blanket view of the patient record.

### Do patients need the Selorah app to share with us?

No. A patient can share a secure link that opens in a browser. The app gives patients more control and a persistent record, but it is not a barrier for a one-off visit.

### How do you verify patient identity?

Identity checks can include name, date of birth, phone number, and NIN. The exact workflow is agreed with your facility so it fits your intake process. The goal is to reduce duplicate files and make sure the right record is opened for the right person.

### How does NIN lookup work?

Joined facilities can use NIN lookup and patient verification as part of intake. The workflow is scoped during onboarding, including who can run a lookup and how the result is logged.

### How long does implementation take?

It depends on the number of locations, integrations, and the pilot scope. A focused pilot can start after workflow mapping, staff permissions, consent language, and training are agreed. We do not promise a fixed timeline before we understand your environment.

### What integrations do you support?

We scope integrations during onboarding. That can include EMR connections, identity services, single sign-on, and data exports where available. The browser-based sharing flow works without a deep integration.

### Can we control staff access?

Yes. Roles and permissions can separate what administrators, doctors, nurses, and front desk staff can do. For example, front desk staff can start intake without opening the full clinical record.

### What does the access log show?

The access log records who opened what, when, and for which patient consent. Compliance teams can export the trail for audits and see when a patient withdraws access.

### What happens when a patient withdraws consent?

Access stops for future opens. Your team can no longer use the shared link to open the record. The log keeps the history of what happened while the consent was active.

### Do you support emergency access?

Emergency access is a sensitive workflow. We support break-glass access only where policy and consent rules allow it, with extra logging. The exact rule set is scoped with your clinical governance team.

### How is hospital data protected?

Records are encrypted in transit and at rest. Access is limited by consent, role, and time. The audit trail shows who opened what. Institutional plans include NDPR-aligned controls and compliance support.

### How is hospital pricing calculated?

Hospital pricing is private and based on locations, patient volume, integrations, and support needs. Request a demo and we will scope a plan around your workflow. There is no public B2B price list because the rollouts are not identical.

### Do you support multiple locations?

Yes, multi-location rollouts are scoped with your team. Permissions, access logs, and settings can be organised around the way your facilities actually operate.

### Can we pilot in one department or clinic?

Yes. A focused pilot is often the best way to prove the workflow before a wider rollout. We can scope one team, clinic, or location and review the access log and operational results before expanding.

### How do you measure ROI?

We look at the workflow you want to improve, such as intake time, missing documents, repeat testing, or claim turnaround. We agree on the baseline and the measures before the pilot so the review is honest.

### What support do we get?

Institutional plans include dedicated onboarding, staff training, compliance support, and a named contact. The level of support is scoped with the plan.

### How do we get started?

Use the [contact page](/contact) and choose the hospital path, or select Request Hospital Demo. We will start with a short demo and workflow conversation.

## For insurers and HMOs

### What problem does Selorah solve for claims?

Claims often slow down because records are missing, fragmented, or hard to verify. Selorah gives you access to the member records the member has authorised for the claim, with a clear history of who opened them.

### Are you selling us patient data?

No. We do not sell patient data. Insurers pay for consented access and workflow tools. Access is scoped to the member, the purpose, and the access window.

### How does consent work for claims?

The member approves the records, the purpose, and the duration. Your team can then request or open only the authorised records. Access stops when the member withdraws consent or the window closes.

### What records can we see?

You see the records covered by the specific consent, such as the claim form, discharge summary, test results, or treatment notes the member approved. You do not get a blanket view of the member record.

### Can we request records for a claim?

Yes. The claims workflow can request the records needed for a review, subject to member consent. The request, approval, and access are logged.

### What happens if a member withdraws consent?

Access stops for future opens. The audit trail remains as a record of what happened while the consent was active. Your team should follow your own dispute and retention rules for anything already used in a claim decision.

### How do you prevent overreach?

Access is limited by consent scope, user role, purpose, and time. The access log makes every open visible. Institutional agreements and data processing terms set the rules for retention and use.

### What does the access log show?

It shows who opened which record, when, and under which consent. Compliance and audit teams can use it to review claims activity and respond to member questions.

### Can we use Selorah for underwriting?

Selorah is built for consented claims support and authorised records. Any underwriting use would need a separate lawful basis, explicit member consent, and a scoped agreement. It is not a default use of the platform.

### How do you handle fraud?

Selorah is not a fraud detection product. It gives you authorised, auditable records that can support a review. Fraud decisions remain with the insurer and applicable law.

### What about provider network management?

The insurer workspace includes a provider network view and authorised records workflow. The exact network features are scoped with your team.

### How is insurer pricing calculated?

Pricing is private and based on covered lives, claims volume, integrations, and support. Talk to our partnerships team and we will scope a plan with you.

### How long does onboarding take?

It depends on your claims workflow, compliance review, integrations, and pilot scope. We start with a demo, then agree the pilot, access rules, training, and go-live plan.

### What compliance support do you provide?

Institutional plans include NDPR-aligned controls, audit exports, a named compliance contact, and data processing terms. We support your review, but you remain responsible for your own regulatory obligations.

### Do you integrate with claims systems?

Integrations are scoped during onboarding. Depending on the workflow, that can include exports, APIs, or a claims review flow. The browser-based access flow does not require a full systems integration to start.

### What if a provider is not on Selorah?

A patient can still share a secure link with a provider who is not on the platform. The provider opens it in a browser and sees only the approved records.

### How do you handle data retention?

Retention is set in the institutional agreement and must follow applicable law. Access windows and audit logs help you keep the workflow inside the agreed rules.

### How do we handle member disputes?

The consent record and access log give you a factual trail for member questions. Your team remains responsible for the dispute process and any regulatory communication.

### How do we get started?

Use the [contact page](/contact) and choose the insurer path, or select Talk to our Partnerships team.

## For researchers and research institutions

### What data is available?

Researchers can work with consented cohorts, structured health records, and survey aggregates. The default is de-identified or aggregate data. Names and contact details are not included unless a separate consent explicitly allows it.

### Is the data identifiable?

Not by default. Identifiable data is released only when a separate consent and ethics approval explicitly allow it, and only for the approved study. Raw identifiable data is not the default, even for large cohorts.

### How do you obtain consent?

Patients see plain-language consent before they take part. The consent explains the research use, the data involved, and the right to withdraw. Participation is voluntary.

### Can patients withdraw?

Yes. A patient can withdraw consent at any time. When they do, access to their data stops automatically for future use.

### What happens to datasets after withdrawal?

New extracts exclude withdrawn participants. The dataset window and audit trail show when access ended. Already published aggregate results cannot be reversed, which is why the consent and ethics review explain that limit clearly.

### Do you support IRB and ethics review?

Yes. A request includes the research question, the fields needed, and the ethics or IRB reference. We review availability, consent, and ethics before any dataset is released.

### What does a cohort request include?

A request should state the research question, inclusion and exclusion criteria, the fields needed, the study duration, the intended use, and the ethics basis. Clear requests move faster.

### How long does approval take?

It depends on the ethics review, cohort availability, and the data use agreement. We do not promise a fixed turnaround before we see the study.

### What formats are available?

Approved datasets can be provided as structured exports such as CSV. API access is provisioned after the ethics review and agreement. The exact format is agreed in the data use terms.

### Can we get raw records?

Raw records are not the default. We release the minimum data needed for the approved study. If the study requires identifiable or less-processed data, it needs a separate consent and ethics approval.

### Can we link survey data?

Survey data is available as aggregate counts and summaries. Linking survey responses to records requires a separate consent and a clearly approved method. Respondent identity is not included by default.

### Do you support longitudinal studies?

Yes, longitudinal work can be scoped with consented follow-up. The consent, retention window, and data use agreement must cover the full study period.

### How do you prevent re-identification in small cohorts?

We use aggregation, suppression, and review of small or sensitive cohorts. The goal is to release useful research data without exposing individuals. The exact controls are agreed in the data use terms.

### What about data use agreements?

Approved research access requires a data use agreement. It covers the purpose, the fields, the retention period, the security controls, publication rules, and what happens at the end of the study.

### How much does research access cost?

Research pricing is scoped privately around cohort size, fields, duration, and support. Request a research partnership and we will review the study before quoting.

### Can we publish results?

Yes, publication is expected for many studies. The data use agreement sets the rules, including the requirement not to re-identify participants and to report aggregate findings responsibly.

### Do you require acknowledgement?

Yes, we ask approved studies to acknowledge Selorah Health and the consent framework in publications where appropriate. The exact wording is agreed in the data use terms.

### Can we use data for commercial product development?

Commercial use requires explicit consent and a separate agreement. It is not part of the default research access. Tell us the intended use before we review the request.

### How do you handle data retention and deletion?

The data use agreement sets the retention period. Access windows and audit logs show when access ends. At the end of the study, the data is deleted or returned according to the agreement.

### How do you handle international data transfer?

Cross-border transfer is scoped with the applicable legal safeguards and the data use agreement. We do not assume that a transfer is allowed just because the study is approved in another country.

### How do we get started?

Use the [contact page](/contact) and choose the research path, or select Request Research Partnership. Start with the research question, the fields you need, and the ethics basis.

## For everyone

### Is Selorah a health provider?

No. Selorah is a health record and access platform. We do not provide medical care or emergency services. If someone is in danger, call your local emergency number first.

### Is Selorah available across Africa?

We are starting in Nigeria and building for the continent. Join the waitlist or book an institutional demo and we will tell you when your city or rollout is ready.

### How does Selorah make money?

Patients can subscribe to Selorah Pro. Hospitals, insurers, and research teams pay for institutional access and workflow tools. We do not sell patient health information.

### How do I contact the right team?

Use the [contact page](/contact) and choose the patient, hospital, insurer, research, privacy, or security path. You can also email customer@selorah.app.

### Where can I read the policies?

Read the [privacy policy](/privacy), [terms of use](/terms), [data processing terms](/dpa), and [cookie policy](/cookie-policy). If you need a signed institutional agreement, talk to our partnerships team.`,
};

const PREVIEW_POSTS: BlogPost[] = [
  FAQ_BLOG_POST,
  BLOG_FALLBACK_POST,
  {
    ...BLOG_FALLBACK_POST,
    id: 'preview-know-your-numbers',
    slug: 'know-your-numbers-on-world-diabetes-day',
    title: 'Know your numbers on World Diabetes Day',
    excerpt:
      'Diabetes often develops quietly. Checking your blood sugar and keeping your history close can help you act earlier.',
    category: 'Health records',
    cover_image_url: '/blog/covers/know-your-numbers-on-world-diabetes-day.svg',
    published_at: '2026-11-14T00:00:00.000Z',
    created_at: '2026-11-14T00:00:00.000Z',
    updated_at: '2026-11-14T00:00:00.000Z',
    content: `# Know your numbers on World Diabetes Day

World Diabetes Day is a reminder that many people live with diabetes for years before they know it. The early signs can feel ordinary: thirst, tiredness, blurry vision, slow healing, or weight change.

## Why the numbers matter

A blood sugar test gives you a fact you can act on. So does a record of that test. When your results, medicines, and visit notes live in one place, a new clinician can see the pattern instead of guessing.

## What to keep close

- Recent blood sugar and HbA1c results
- Medicines and doses
- Allergies and other conditions
- Emergency contacts
- Questions you want to ask at your next visit

## A record is part of care

Checking your numbers is the first step. Keeping the story around those numbers is how you make better decisions with your care team. Selorah is being built so that story stays with you, not in a folder you cannot find.

If you have symptoms that worry you, speak to a clinician. Early action is better than a late guess.`,
  },
  {
    ...BLOG_FALLBACK_POST,
    id: 'preview-built-for-people-who-move',
    slug: 'built-for-people-who-move',
    title: 'Built for people who move',
    excerpt:
      'Moving to a new city should not mean leaving your health history behind. A portable record makes the first visit easier.',
    category: 'Product',
    cover_image_url: '/blog/covers/built-for-people-who-move.svg',
    published_at: '2026-11-08T00:00:00.000Z',
    created_at: '2026-11-08T00:00:00.000Z',
    updated_at: '2026-11-08T00:00:00.000Z',
    content: `# Built for people who move

For many people, the first real test of a health record is a move. A new job, a new city, or a new school can put you in front of a clinician who has never seen your history.

## The first visit problem

Most first visits start with the same questions. What are you allergic to? What medicines are you taking? When was your last test? Have you had surgery?

If the answers are spread across old folders, chat messages, and a hospital portal you can no longer open, the first visit becomes a memory test.

## What a portable record changes

A portable record keeps the important parts together and lets you decide who can see them.

- Your allergies and current medicines are easy to find
- Recent results travel with you
- You can share a summary before the appointment
- You can revoke access when it is no longer needed

## Made for real life

Selorah is being built for people who change cities, travel for work, study abroad, or simply want a second opinion without starting from zero. Your health history should move at the same speed as you do.`,
  },
  {
    ...BLOG_FALLBACK_POST,
    id: 'preview-first-60-seconds',
    slug: 'the-first-60-seconds-of-an-emergency',
    title: 'The first 60 seconds of an emergency',
    excerpt:
      'In an emergency, the right information should be available before the paperwork starts. Here is what to keep ready.',
    category: 'Health records',
    cover_image_url: '/blog/covers/the-first-60-seconds-of-an-emergency.svg',
    published_at: '2026-11-01T00:00:00.000Z',
    created_at: '2026-11-01T00:00:00.000Z',
    updated_at: '2026-11-01T00:00:00.000Z',
    content: `# The first 60 seconds of an emergency

In an emergency, the people helping you need a few facts quickly. Blood type, allergies, current medicines, and an emergency contact can change the first decision.

## The information that helps

- Allergies and reactions
- Current medicines and doses
- Blood type, if you know it
- Major conditions and past surgeries
- An emergency contact
- A clinician or hospital you trust

## Keep it available offline

A record is only useful if you can reach it when the network is down. Selorah is designed so the emergency parts of your record can be available on your device, even when you cannot load a website.

## A record is not a replacement for emergency care

If someone is in danger, call your local emergency number first. A health record supports the people treating you. It does not replace them.

The goal is simple. When every second counts, the important facts should not be locked in a folder at home.`,
  },
  {
    ...BLOG_FALLBACK_POST,
    id: 'preview-one-patient-one-record',
    slug: 'one-patient-one-record-more-control',
    title: 'One patient. One record. More control.',
    excerpt:
      'A portable record gives patients a single source of truth and a clear way to share it with the people who provide care.',
    category: 'Company',
    cover_image_url: '/blog/covers/one-patient-one-record-more-control.svg',
    published_at: '2026-10-25T00:00:00.000Z',
    created_at: '2026-10-25T00:00:00.000Z',
    updated_at: '2026-10-25T00:00:00.000Z',
    content: `# One patient. One record. More control.

Health care produces a lot of information. Test results, prescriptions, visit notes, scans, and discharge instructions. Too often, each one lives in a different place.

## One source of truth

A patient owned record brings the important pieces together. It does not replace the hospital system. It gives the patient a copy they can keep and a way to share it when needed.

## Control is more than storage

Keeping a record is not enough. You need to know who can see it, what they can see, and for how long.

- Share only the records a clinician needs
- Set an access window
- Revoke access when the visit is over
- See when your record was opened

## The patient stays at the center

Hospitals, doctors, and insurers all need access to information. The patient should decide how that access works. That is the principle behind Selorah.

One patient. One record. More control.`,
  },
  {
    ...BLOG_FALLBACK_POST,
    id: 'preview-monad-access-control',
    slug: 'progress-report-moving-access-control-to-monad',
    title: 'Progress report: moving access control to Monad',
    excerpt:
      'We moved the access control layer for shared records to Monad for faster, cheaper, verifiable access grants.',
    category: 'Product',
    cover_image_url: '/blog/covers/progress-report-moving-access-control-to-monad.svg',
    published_at: '2026-10-18T00:00:00.000Z',
    created_at: '2026-10-18T00:00:00.000Z',
    updated_at: '2026-10-18T00:00:00.000Z',
    content: `# Progress report: moving access control to Monad

We have moved the access control layer for shared records to Monad. This is a progress report on what changed and why it matters for patients and care teams.

## Why access control belongs onchain

When a patient shares a record, the permission should be easy to verify and hard to quietly change. An onchain access grant gives both sides a shared record of who was allowed to open what, and when.

## Why Monad

Monad gives us an EVM compatible environment with fast finality and low fees. That combination matters for a health record product.

- Access grants can be confirmed in seconds
- The cost of a grant stays low enough for everyday use
- Existing Ethereum tooling works with the contracts
- The audit trail is independent of a single hospital database

## What is live now

The access control contracts are deployed and the hospital portal can request a grant. A patient can approve or revoke access from the app. The record itself stays encrypted. The chain records the permission, not the medical content.

## What comes next

We are testing the flow with a small group of clinicians and adding clearer language around consent. The goal is not to make the technology visible. The goal is to make sharing safer and easier to verify.

We will share more as the pilot expands.`,
  },
  {
    ...BLOG_FALLBACK_POST,
    id: 'preview-why-we-started',
    slug: 'why-we-started-selorah-health',
    title: 'Why we started Selorah Health',
    excerpt:
      'Two experiences showed us what happens when medical records do not move with the patient. Selorah is our answer.',
    category: 'Company',
    cover_image_url: '/blog/covers/why-we-started-selorah-health.svg',
    published_at: '2026-10-11T00:00:00.000Z',
    created_at: '2026-10-11T00:00:00.000Z',
    updated_at: '2026-10-11T00:00:00.000Z',
    content: `# Why we started Selorah Health

Selorah started with a question that would not leave us alone. Why is it still so hard to get your own medical history when you need it?

## A friend in the hospital

A close friend was taken to the hospital after an accident. He was unconscious. His family knew he had a condition and took medicine for it, but nobody could find the details. The first hours were spent calling relatives and searching for a folder instead of treating him with the full picture.

He survived. The experience stayed with us.

## A colleague who was pregnant

A colleague was pregnant and had to travel for work. Her antenatal records were in a hospital in one city. The clinic in the other city wanted the history. She spent days trying to get copies while managing a pregnancy and a job.

The records existed. They just did not move with her.

## The question

If a record can follow a payment across the world, why can it not follow a person across a city?

## What we are building

Selorah is a patient owned health record. It keeps the important parts of your history together, encrypted, and ready to share when you choose. It is built for the way care actually happens in Nigeria and across Africa, where people move, networks fail, and records are often still on paper.

We are starting with the basics. A record you can carry. A way to share it safely. A clear trail of who opened it.

That is the work.`,
  },
  {
    ...BLOG_FALLBACK_POST,
    id: 'preview-what-we-are-building',
    slug: 'what-we-are-building-and-why-it-matters',
    title: 'What we are building and why it matters',
    excerpt:
      'A waitlist update on the product, the city rollout, and the problems we are solving first.',
    category: 'Announcement',
    cover_image_url: '/blog/covers/what-we-are-building-and-why-it-matters.svg',
    published_at: '2026-10-04T00:00:00.000Z',
    created_at: '2026-10-04T00:00:00.000Z',
    updated_at: '2026-10-04T00:00:00.000Z',
    content: `# What we are building and why it matters

We are building and shipping in public. Here is a short update on what the team is working on and what you can expect next.

## The product

Selorah is a patient owned health record with three core jobs.

- Keep your medical history in one place
- Let you share only what a clinician needs
- Show you who opened your record and when

## The rollout

We are starting with a small group of patients, clinicians, and hospitals. The waitlist helps us open each city in a controlled way so support and clinical review can keep up with demand.

## The problems we are solving first

- Emergency information that is available offline
- Records that move when a patient changes city
- Consent and access that are easy to understand
- A clean handover between hospitals and clinics

## Join the waitlist

If you want early access, join the waitlist and tell us your city. We will send launch updates and product notes as they happen. No spam.`,
  },
];

export function previewBlogPosts() {
  return PREVIEW_POSTS;
}

export function findPreviewBlogPost(slug?: string | null) {
  if (!slug) return null;
  return PREVIEW_POSTS.find((post) => post.slug === slug) || null;
}
