export type FaqItem = {
  question: string;
  answer: string;
};

export type NextStep = {
  title: string;
  body: string;
};

export type SiteContent = {
  announcement: {
    text: string;
    linkLabel: string;
  };
  hero: {
    eyebrow: string;
    title: string;
    subtitle: string;
    ctaLabel: string;
    secondaryCtaLabel: string;
    secondaryCtaHref: string;
  };
  productPreview: {
    enabled: boolean;
    eyebrow: string;
    title: string;
    body: string;
  };
  careTeams: {
    enabled: boolean;
    eyebrow: string;
    title: string;
    body: string;
    doctorTitle: string;
    doctorBody: string;
    hospitalTitle: string;
    hospitalBody: string;
  };
  ownership: {
    enabled: boolean;
    eyebrow: string;
    title: string;
    body: string;
  };
  trust: {
    enabled: boolean;
    eyebrow: string;
    title: string;
    body: string;
  };
  next: {
    enabled: boolean;
    eyebrow: string;
    title: string;
    steps: NextStep[];
  };
  faq: {
    enabled: boolean;
    eyebrow: string;
    title: string;
    body: string;
    items: FaqItem[];
  };
  founder: {
    enabled: boolean;
    eyebrow: string;
    name: string;
    role: string;
    quote: string;
    bio: string[];
    linkedinUrl: string;
    xUrl: string;
    imageUrl: string;
  };
  finalCta: {
    enabled: boolean;
    eyebrow: string;
    title: string;
    body: string;
    ctaLabel: string;
    secondaryCtaLabel: string;
    secondaryCtaHref: string;
  };
  contact: {
    title: string;
    description: string;
    generalEmail: string;
    founderEmail: string;
    privacyEmail: string;
    securityEmail: string;
  };
};

export type AdSlotId = 'partner-band' | 'leaderboard' | 'native';

export type AdSlotContent = {
  id: AdSlotId;
  label: string;
  headline: string;
  body: string;
  ctaLabel: string;
  ctaUrl: string;
  imageUrl: string;
  imageAlt: string;
  aspectRatio: string;
  isActive: boolean;
  sortOrder: number;
};

export type AdSlotRow = {
  id: string;
  label: string;
  headline: string;
  body: string;
  cta_label: string;
  cta_url: string;
  image_url: string | null;
  image_alt: string | null;
  aspect_ratio: string;
  is_active: boolean;
  sort_order: number;
};

export const AD_ASPECT_RATIOS = [
  { value: '16 / 3', label: '16:3 (1600 x 300)' },
  { value: '16 / 9', label: '16:9 (1600 x 900)' },
  { value: '4 / 1', label: '4:1 (1600 x 400)' },
  { value: '3 / 1', label: '3:1 (1500 x 500)' },
  { value: '1 / 1', label: '1:1 (800 x 800)' },
  { value: '4 / 3', label: '4:3 (1200 x 900)' },
  { value: '3 / 2', label: '3:2 (1200 x 800)' },
] as const;

export function aspectRatioLabel(value: string) {
  return AD_ASPECT_RATIOS.find((item) => item.value === value)?.label || value;
}

/**
 * Legal strip shown above the city announcement. It travels as a ticker so the
 * full compliance notice stays readable without pushing the navigation down.
 */
export const ANNOUNCEMENT_DISCLAIMER =
  "Selorah is currently undergoing the necessary legal and regulatory compliance processes to become a certified health records platform. Until the required approvals are secured, we are not collecting real user health records. We'll notify users when the platform is fully cleared to handle personal health data.";

export const DEFAULT_SITE_CONTENT: SiteContent = {
  announcement: {
    text: 'Selorah is opening city by city. Institutions can book a walkthrough now.',
    linkLabel: 'Book a demo',
  },
  hero: {
    eyebrow: 'Health records for Africa',
    title: 'Patient-owned records. Institution-ready infrastructure.',
    subtitle:
      'Patients finally control their medical history. Hospitals get complete context in seconds. Insurers process cleaner claims. Researchers access consented African data.',
    ctaLabel: 'Join as a Patient',
    secondaryCtaLabel: 'Talk to us: Hospitals, Insurers & Research',
    secondaryCtaHref: '/contact?topic=Institutional%20demo&role=institution',
  },
  productPreview: {
    enabled: true,
    eyebrow: 'Product preview',
    title: 'See the record that travels with the patient.',
    body: 'A calm, clear view of the records a patient owns, the access they grant, and the trail every institution can trust.',
  },
  careTeams: {
    enabled: true,
    eyebrow: 'Inside the workflow',
    title: 'Consented context, exactly when care happens.',
    body: 'Selorah fits into the visit instead of adding another portal. Patients share. Clinicians open. Hospitals keep the audit trail.',
    doctorTitle: 'See the full picture before treatment.',
    doctorBody:
      'Open the records a patient approves, in the browser, with a clear access window and an audit trail.',
    hospitalTitle: 'Faster intake. Fewer missing records.',
    hospitalBody:
      'Give the front desk a cleaner handover and reduce the time spent chasing paper files and repeat tests.',
  },
  ownership: {
    enabled: true,
    eyebrow: 'Ownership and trust',
    title: 'Patients own the data. Institutions get the access they need.',
    body: 'Every share is explicit, limited, and visible. That is how institutional access stays trustworthy.',
  },
  trust: {
    enabled: true,
    eyebrow: 'Trust and security',
    title: 'Privacy is the product, not a setting.',
    body: 'Your record is sensitive by nature. Selorah is built so access is explicit, limited, and visible to you.',
  },
  next: {
    enabled: true,
    eyebrow: 'What happens next',
    title: 'From first conversation to first record.',
    steps: [
      {
        title: 'Choose your path',
        body: 'Join the waitlist as a patient, or book a demo for your institution.',
      },
      {
        title: 'Get a clear plan',
        body: 'We confirm your city, workflow, and rollout needs.',
      },
      {
        title: 'Go live',
        body: 'Patients add records. Institutions get consented access with an audit trail.',
      },
    ],
  },
  faq: {
    enabled: true,
    eyebrow: 'Questions',
    title: 'Frequently asked',
    body: 'Still unsure? Tell us what is on your mind when you join the waitlist, or ask us directly during an institutional demo.',
    items: [
      {
        question: 'What exactly is Selorah Health?',
        answer:
          'Selorah is a patient-owned health record and an institutional access layer. Patients keep results, scans, prescriptions, and visit history in one encrypted place. Hospitals, insurers, and researchers can access only the records a patient approves, with a time limit and an audit trail.',
      },
      {
        question: 'Who owns my medical records?',
        answer:
          'You do. Selorah holds the record on your behalf and gives you the controls to share, limit, or revoke access. Institutions can use the record only inside the consent you grant.',
      },
      {
        question: 'Who can see my medical records?',
        answer:
          'Only you, until you choose to share. When you create a share you pick the records and the duration. Every open is logged, and you can revoke access at any moment.',
      },
      {
        question: 'Can I use Selorah if my hospital is not on the platform?',
        answer:
          'Yes. A clinician can open a patient-shared link in any browser and see only the records you allowed. Hospitals that join get faster intake, NIN lookup, and a fuller audit trail.',
      },
      {
        question: 'What happens when I withdraw consent?',
        answer:
          'Access stops immediately. The institution can no longer open the shared record, and the access log keeps the history of what happened while the consent was active.',
      },
      {
        question: 'How is my data protected?',
        answer:
          'Records are encrypted in transit and at rest. Access links are time limited, single purpose, and can be revoked instantly. We never sell patient health information.',
      },
      {
        question: 'What does Selorah Pro cost?',
        answer:
          'Selorah Pro is ₦2,000 a month or ₦20,000 a year. It includes unlimited encrypted storage, QR sharing, an emergency profile, family sharing, and priority record verification.',
      },
      {
        question: 'Is Selorah available across Africa?',
        answer:
          'We are starting in Nigeria and building for the continent. Join the waitlist or book an institutional demo and we will tell you the moment your city or rollout is ready.',
      },
      {
        question: 'For hospitals: How does Selorah fit into our existing workflow?',
        answer:
          'Selorah works alongside your current EMR or paper process. Staff can request or open patient-approved records at intake, during a consultation, or at discharge. Basic record sharing does not require a heavy EMR connection.',
      },
      {
        question: 'For hospitals: What does onboarding and a pilot look like?',
        answer:
          'We start with a demo and workflow mapping, then scope a pilot around one team, clinic, or location. Onboarding covers staff permissions, consent language, training, and an access-log review before wider rollout.',
      },
      {
        question: 'For hospitals: How does the access log support clinical governance?',
        answer:
          'Every open records who viewed what, when, and for which patient consent. Compliance teams can export the trail for audits and see when a patient withdraws access.',
      },
      {
        question: 'For hospitals: Do you support NIN lookup and identity checks?',
        answer:
          'Yes. Joined facilities can use NIN lookup and patient verification to reduce duplicate files and speed up intake. The exact identity workflow is agreed during onboarding.',
      },
      {
        question: 'For hospitals: How is hospital pricing calculated?',
        answer:
          'Hospital pricing is private and based on locations, patient volume, integrations, and support needs. Request a demo and we will scope a plan around your workflow.',
      },
      {
        question: 'For insurers: What records can we see?',
        answer:
          'Only the member records covered by a specific consent and workflow, such as a claim review. Insurers do not get blanket access to a member record or a database of patient data.',
      },
      {
        question: 'For insurers: How does member consent work for claims?',
        answer:
          'The member approves the records, the purpose, and the access window. The insurer can then work from authorised records, and access stops automatically when consent is withdrawn or the window closes.',
      },
      {
        question: 'For insurers: How does Selorah reduce claims friction?',
        answer:
          'Authorised records arrive with clearer context, fewer missing documents, and a visible access history. That supports faster review and cleaner communication with members and providers.',
      },
      {
        question: 'For insurers: Can we use Selorah for underwriting?',
        answer:
          'Selorah is built for consented claims support and authorised records. Any underwriting use would need a separate lawful basis, explicit member consent, and a scoped agreement. It is not a default use of the platform.',
      },
      {
        question: 'For insurers: How is insurer pricing and compliance handled?',
        answer:
          'Pricing is private and based on covered lives, claims volume, integrations, and support. Plans include NDPR-aligned controls, audit exports, a named compliance contact, and data processing terms.',
      },
      {
        question: 'For researchers: What data can we access?',
        answer:
          'Research teams work with consented cohorts, structured records, and clear provenance. The default is de-identified or aggregate data. Names and contact details are not included unless a separate consent explicitly allows it.',
      },
      {
        question: 'For researchers: How do ethics and consent review work?',
        answer:
          'Every request states the research question, the fields needed, and the ethics or IRB reference. We review availability, consent, and ethics before any dataset is released.',
      },
      {
        question: 'For researchers: What happens when a participant withdraws?',
        answer:
          'Access to that participant data stops automatically. New extracts exclude withdrawn participants, and the dataset window and audit trail show when access ended.',
      },
      {
        question: 'For researchers: Can we access identifiable data?',
        answer:
          'Only when a separate consent and ethics approval explicitly allow it, and only for the approved study. Raw identifiable data is not the default, even for large cohorts.',
      },
      {
        question: 'For researchers: How is research access priced?',
        answer:
          'Research pricing is scoped privately around cohort size, fields, duration, and support. Request a research partnership and we will review the study before quoting.',
      },
      {
        question: 'Is institutional pricing public?',
        answer:
          'No. Hospital, insurer, and research pricing depends on volume, integrations, and workflow. Book a demo and we will scope a plan with you.',
      },
    ],
  },
  founder: {
    enabled: true,
    eyebrow: 'The founder',
    name: 'Samuel Amanze',
    role: 'Founder and CEO, Selorah Health',
    quote:
      'No one should have to carry a folder of paper to prove their own medical history.',
    bio: [
      'Samuel is building Selorah Health so patients across Africa can own, carry, and share their health records on their own terms. Not time-bound cards, not duplicated tests, and not paper folders that never move with them.',
      'The vision is simple: the patient owns the record, and every institution that needs it can access it with consent, a time limit, and a clear audit trail.',
    ],
    linkedinUrl: 'https://www.linkedin.com/in/thedesigngm',
    xUrl: 'https://x.com/thedesigngm',
    imageUrl: '/landing/team-samuel.webp',
  },
  finalCta: {
    enabled: true,
    eyebrow: 'Get started',
    title: 'Ready to stop starting from zero?',
    body: 'Join the waitlist as a patient, or book a 20-minute conversation with our institutional team.',
    ctaLabel: 'Join the waitlist',
    secondaryCtaLabel: 'Book a 20-minute conversation',
    secondaryCtaHref: '/contact?topic=Institutional%20demo&role=institution',
  },
  contact: {
    title: 'Talk to a human who cares about your records.',
    description:
      'Questions about your vault, a hospital rollout, insurance claims, research, privacy, or a security report. Pick the path that fits and we will route it to the right person.',
    generalEmail: 'customer@selorah.app',
    founderEmail: 'samuelamanze@selorah.app',
    privacyEmail: 'customer@selorah.app',
    securityEmail: 'customer@selorah.app',
  },
};

export const DEFAULT_AD_SLOTS: AdSlotContent[] = [
  {
    id: 'partner-band',
    label: 'Partnership band',
    headline: 'Built with the people who deliver care.',
    body: 'Clinics, insurers, and research teams working on portable records across Africa.',
    ctaLabel: 'Partner with Selorah',
    ctaUrl: '/contact',
    imageUrl: '',
    imageAlt: '',
    aspectRatio: '16 / 3',
    isActive: true,
    sortOrder: 0,
  },
  {
    id: 'leaderboard',
    label: 'Partner feature',
    headline: 'Put your brand in front of patients and clinicians.',
    body: 'Partner on a guide, a launch note, or a practical health tool. We keep health data out of advertising and review every partner for fit.',
    ctaLabel: 'Partner with Selorah',
    ctaUrl: '/contact',
    imageUrl: '',
    imageAlt: '',
    aspectRatio: '16 / 3',
    isActive: true,
    sortOrder: 1,
  },
  {
    id: 'native',
    label: 'Paid partnership',
    headline: 'Your story belongs here.',
    body: 'Reach waitlist members and patient communities with a partner guide, launch note, or health tool. Every placement is reviewed for fit.',
    ctaLabel: 'Partner with Selorah',
    ctaUrl: '/contact',
    imageUrl: '',
    imageAlt: '',
    aspectRatio: '16 / 9',
    isActive: true,
    sortOrder: 2,
  },
];

const SITE_CACHE_KEY = 'selorah_site_content_v1';
const ADS_CACHE_KEY = 'selorah_ad_slots_v1';

export const SITE_CONTENT_CACHE_KEYS = [SITE_CACHE_KEY, ADS_CACHE_KEY] as const;

function mergeValue<T>(defaults: T, value: unknown): T {
  if (Array.isArray(defaults)) {
    return (Array.isArray(value) ? value : defaults) as T;
  }

  if (defaults && typeof defaults === 'object') {
    if (!value || typeof value !== 'object' || Array.isArray(value)) return defaults;
    const output: Record<string, unknown> = { ...(defaults as Record<string, unknown>) };
    for (const key of Object.keys(defaults as Record<string, unknown>)) {
      output[key] = mergeValue(
        (defaults as Record<string, unknown>)[key],
        (value as Record<string, unknown>)[key]
      );
    }
    return output as T;
  }

  if (typeof defaults === 'string') {
    return (typeof value === 'string' ? value : defaults) as T;
  }
  if (typeof defaults === 'boolean') {
    return (typeof value === 'boolean' ? value : defaults) as T;
  }
  if (typeof defaults === 'number') {
    return (typeof value === 'number' ? value : defaults) as T;
  }

  return (value === undefined || value === null ? defaults : value) as T;
}

export function mergeSiteContent(value: unknown): SiteContent {
  return mergeValue(DEFAULT_SITE_CONTENT, value);
}

export function mergeAdSlots(rows: Partial<AdSlotRow>[] | null | undefined): AdSlotContent[] {
  if (!rows || rows.length === 0) return DEFAULT_AD_SLOTS;

  return DEFAULT_AD_SLOTS.map((fallback) => {
    const row = rows.find((item) => item.id === fallback.id);
    if (!row) return fallback;

    return {
      id: fallback.id,
      label: typeof row.label === 'string' ? row.label : fallback.label,
      headline: typeof row.headline === 'string' ? row.headline : fallback.headline,
      body: typeof row.body === 'string' ? row.body : fallback.body,
      ctaLabel: typeof row.cta_label === 'string' ? row.cta_label : fallback.ctaLabel,
      ctaUrl: typeof row.cta_url === 'string' ? row.cta_url : fallback.ctaUrl,
      imageUrl: typeof row.image_url === 'string' ? row.image_url : fallback.imageUrl,
      imageAlt: typeof row.image_alt === 'string' ? row.image_alt : fallback.imageAlt,
      aspectRatio:
        typeof row.aspect_ratio === 'string' ? row.aspect_ratio : fallback.aspectRatio,
      isActive: typeof row.is_active === 'boolean' ? row.is_active : fallback.isActive,
      sortOrder: typeof row.sort_order === 'number' ? row.sort_order : fallback.sortOrder,
    };
  }).sort((left, right) => left.sortOrder - right.sortOrder);
}

export function adSlotToRow(slot: AdSlotContent, userId?: string | null) {
  return {
    id: slot.id,
    label: slot.label,
    headline: slot.headline,
    body: slot.body,
    cta_label: slot.ctaLabel,
    cta_url: slot.ctaUrl,
    image_url: slot.imageUrl || null,
    image_alt: slot.imageAlt || null,
    aspect_ratio: slot.aspectRatio,
    is_active: slot.isActive,
    sort_order: slot.sortOrder,
    updated_at: new Date().toISOString(),
    updated_by: userId || null,
  };
}

export function readCachedSiteContent(): SiteContent | null {
  try {
    const raw = localStorage.getItem(SITE_CACHE_KEY);
    if (!raw) return null;
    return mergeSiteContent(JSON.parse(raw));
  } catch {
    return null;
  }
}

export function writeCachedSiteContent(content: SiteContent) {
  try {
    localStorage.setItem(SITE_CACHE_KEY, JSON.stringify(content));
  } catch {
    // Caching is optional.
  }
}

export function readCachedAdSlots(): AdSlotContent[] | null {
  try {
    const raw = localStorage.getItem(ADS_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return null;
    return mergeAdSlots(
      parsed.map((item) => ({
        id: item?.id,
        label: item?.label,
        headline: item?.headline,
        body: item?.body,
        cta_label: item?.ctaLabel,
        cta_url: item?.ctaUrl,
        image_url: item?.imageUrl,
        image_alt: item?.imageAlt,
        aspect_ratio: item?.aspectRatio,
        is_active: item?.isActive,
        sort_order: item?.sortOrder,
      }))
    );
  } catch {
    return null;
  }
}

export function writeCachedAdSlots(slots: AdSlotContent[]) {
  try {
    localStorage.setItem(ADS_CACHE_KEY, JSON.stringify(slots));
  } catch {
    // Caching is optional.
  }
}
