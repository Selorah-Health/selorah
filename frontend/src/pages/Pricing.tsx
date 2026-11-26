import { useState } from 'react';
import { CheckIcon } from '@heroicons/react/24/solid';
import {
  ArrowRightIcon,
  BeakerIcon,
  BuildingOffice2Icon,
  ShieldCheckIcon,
} from '@heroicons/react/24/outline';
import { Link } from 'react-router-dom';
import Header from '../components/Header';
import Footer from '../components/Footer';
import SEOTitle from '../components/SEOTitle';
import WaitlistModal from '../components/WaitlistModal';
import MotionProvider from '../components/MotionProvider';
import DeferredVideo from '../components/landing/DeferredVideo';
import { contactPathForRole } from '../lib/contact';
import { PRO_PLANS } from '../lib/pro';

const PRO_FEATURES = [
  'Up to 10 emergency contacts',
  'Family sharing',
  'Priority record verification',
  'Ad-free experience',
  'Early access to research rewards',
];

const INSTITUTIONAL_PLANS = [
  {
    id: 'hospital',
    eyebrow: 'Care providers',
    title: 'For Hospitals, Clinics & Care Networks',
    body: 'Faster intake. Better clinical context. Lower operational waste.',
    pricing: 'Custom pricing based on number of locations and volume.',
    ctaLabel: 'Request Hospital Demo',
    href: contactPathForRole('hospital'),
    icon: BuildingOffice2Icon,
    points: [
      'Patient-approved records at intake',
      'Complete context before treatment',
      'Fewer repeated investigations',
      'Audit trail for every access',
    ],
  },
  {
    id: 'insurer',
    eyebrow: 'Payers',
    title: 'For Insurers & HMOs',
    body: 'Cleaner claims. Patient-authorised context. Full audit trail.',
    pricing: 'Custom pricing based on covered lives and claims volume.',
    ctaLabel: 'Talk to our Partnerships team',
    href: contactPathForRole('insurer'),
    icon: ShieldCheckIcon,
    points: [
      'Authorised medical context for claims',
      'Reduced missing documentation',
      'Full access log for every share',
      'Support for claims disputes',
    ],
  },
  {
    id: 'researcher',
    eyebrow: 'Research',
    title: 'For Researchers & Research Organisations',
    body: 'Consent-first access to structured African health data. Patients remain in control.',
    pricing: 'Custom data access agreements.',
    ctaLabel: 'Request Research Partnership',
    href: contactPathForRole('researcher'),
    icon: BeakerIcon,
    points: [
      'Structured, research-ready data',
      'Consent and ethics documentation',
      'Withdrawal stops access automatically',
      'NDPR-aligned access controls',
    ],
  },
];

function PricingContent() {
  const [isModalOpen, setIsModalOpen] = useState(false);

  return (
    <div className="min-h-screen overflow-x-hidden bg-[var(--background)] font-sans text-[var(--foreground)] selection:bg-primary/30 selection:text-primary">
      <SEOTitle
        title="Pricing"
        description="Simple for patients. Serious for organisations. Selorah Pro is ₦2,000 a month or ₦20,000 a year. Institutional plans are scoped with hospitals, insurers, and research teams."
      />
      <Header />

      <section className="relative flex min-h-[42vh] w-full items-center overflow-hidden bg-black pt-20 sm:min-h-[48vh] sm:pt-24">
        <DeferredVideo
          src="/assets/hero-bg-video-1.mp4"
          poster="/assets/hero-bg-image-1.webp"
          className="absolute inset-0 h-full w-full object-cover opacity-40"
        />

        <div className="relative z-10 mx-auto max-w-6xl px-5 py-16 text-center sm:px-8 sm:py-20 lg:px-10">
          <p className="mb-4 text-sm font-bold uppercase tracking-wider text-primary">Pricing</p>
          <h1 className="mb-6 text-4xl font-bold leading-tight text-white sm:text-5xl md:text-6xl">
            Simple for patients. Serious for organisations.
          </h1>
          <p className="mx-auto max-w-2xl text-base leading-relaxed text-white/75 sm:text-lg">
            Patients pay a simple subscription for ownership. Hospitals, insurers, and research
            teams get plans built around their workflow, volume, and compliance needs.
          </p>
          <p className="mt-4 text-xs font-medium uppercase tracking-[0.14em] text-white/45">
            No public B2B pricing. Every institutional rollout is scoped with your team.
          </p>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-5 py-12 sm:px-8 sm:py-16 lg:px-10">
        <div className="grid gap-8 rounded-lg border border-[#E5E7EB] bg-white p-6 sm:p-8 lg:grid-cols-[0.85fr_1.15fr] lg:items-center">
          <div>
            <span className="inline-flex bg-primary px-3 py-1 text-[10px] font-black uppercase tracking-[0.14em] text-white">
              Patient plan
            </span>
            <h2 className="mt-4 text-2xl font-bold text-[#101217]">Selorah Pro</h2>
            <p className="mt-2 text-sm leading-relaxed text-[#6B7280]">
              Full control over your medical history, with the people you trust.
            </p>
            <div className="mt-5 flex flex-wrap items-baseline gap-2">
              <span className="text-4xl font-bold tracking-tight text-[#101217] sm:text-5xl">
                ₦{PRO_PLANS.monthly.priceNaira.toLocaleString('en-NG')}
              </span>
              <span className="text-sm font-medium text-[#6B7280]">/ month</span>
            </div>
            <p className="mt-2 text-sm font-semibold text-[#101217]">
              or ₦{PRO_PLANS.annual.priceNaira.toLocaleString('en-NG')} / year (2 months free)
            </p>
            <div className="mt-6 flex flex-col gap-2 sm:flex-row">
              <Link
                to="/signup"
                className="group inline-flex min-h-[44px] items-center justify-center gap-2 rounded-md bg-primary px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-primary-hover"
              >
                Start with Pro
                <ArrowRightIcon
                  className="h-4 w-4 transition-transform group-hover:translate-x-0.5"
                  strokeWidth={2}
                />
              </Link>
              <button
                type="button"
                onClick={() => setIsModalOpen(true)}
                className="min-h-[44px] rounded-md border border-[#D5DCE8] bg-white px-5 py-2.5 text-sm font-semibold text-[#101217] transition-colors hover:bg-[#F6F8FA]"
              >
                Join the waitlist
              </button>
            </div>
          </div>

          <div className="border-t border-[#E5E7EB] pt-6 lg:border-l lg:border-t-0 lg:pl-8 lg:pt-0">
            <p className="text-[10px] font-black uppercase tracking-[0.16em] text-gray-400">
              Includes
            </p>
            <ul className="mt-4 grid gap-3 sm:grid-cols-2">
              {PRO_FEATURES.map((feature) => (
                <li key={feature} className="flex items-start gap-3">
                  <CheckIcon className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                  <span className="text-sm font-medium leading-relaxed text-[#4B5563]">
                    {feature}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      <section className="border-y border-[#E5E7EB] bg-[#F6F9FC] px-5 py-16 sm:px-8 sm:py-20 lg:px-10">
        <div className="mx-auto max-w-6xl">
          <div className="max-w-2xl">
            <p className="text-sm font-medium text-primary">Institutional plans</p>
            <h2 className="mt-3 text-3xl font-semibold leading-tight tracking-[-0.03em] text-[#101217] sm:text-4xl">
              Built around your workflow. Scoped to your volume.
            </h2>
            <p className="mt-4 text-base leading-relaxed text-[#4B5563]">
              We do not publish B2B rates because every rollout is different. Tell us what you need
              and we will scope a plan with your team.
            </p>
          </div>

          <div className="mt-10 grid gap-5 lg:grid-cols-3">
            {INSTITUTIONAL_PLANS.map((plan) => {
              const Icon = plan.icon;
              return (
                <div
                  key={plan.id}
                  className="flex h-full flex-col rounded-lg border border-[#D5DCE8] bg-white p-6"
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex h-11 w-11 items-center justify-center rounded-md border border-[#D5DCE8] bg-[#F8F9FA] text-primary">
                      <Icon className="h-5 w-5" strokeWidth={1.8} />
                    </div>
                    <span className="text-[9px] font-black uppercase tracking-[0.16em] text-gray-400">
                      {plan.eyebrow}
                    </span>
                  </div>

                  <h3 className="mt-5 text-lg font-bold leading-snug text-[#101217]">
                    {plan.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-[#4B5563]">{plan.body}</p>

                  <ul className="mt-5 flex-1 space-y-2.5">
                    {plan.points.map((point) => (
                      <li key={point} className="flex items-start gap-2.5">
                        <CheckIcon className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
                        <span className="text-xs font-medium leading-relaxed text-[#6B7280]">
                          {point}
                        </span>
                      </li>
                    ))}
                  </ul>

                  <div className="mt-6 border-t border-[#E5E7EB] pt-4">
                    <p className="text-xs font-semibold leading-relaxed text-[#101217]">
                      {plan.pricing}
                    </p>
                    <Link
                      to={plan.href}
                      className="group mt-3 inline-flex items-center gap-1.5 text-sm font-semibold text-primary transition-colors hover:text-primary-hover"
                    >
                      {plan.ctaLabel}
                      <ArrowRightIcon
                        className="h-4 w-4 transition-transform group-hover:translate-x-0.5"
                        strokeWidth={2}
                      />
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>

          <p className="mt-8 max-w-4xl text-sm leading-relaxed text-[#6B7280]">
            All institutional plans include dedicated onboarding, NDPR compliance support, and
            access to the full audit and consent infrastructure.
          </p>
        </div>
      </section>

      <section className="bg-white px-5 py-16 sm:px-8 sm:py-20 lg:px-10">
        <div className="mx-auto flex max-w-3xl flex-col items-center text-center">
          <p className="text-sm font-medium text-primary">Next step</p>
          <h2 className="mt-3 text-3xl font-semibold tracking-tight text-[#101217] sm:text-4xl">
            Ready to stop starting from zero?
          </h2>
          <p className="mt-4 max-w-lg text-base leading-relaxed text-[#6B7280]">
            Join the waitlist as a patient, or book a 20-minute conversation with our institutional
            team.
          </p>
          <div className="mt-7 flex flex-col gap-3 sm:flex-row">
            <button
              type="button"
              onClick={() => setIsModalOpen(true)}
              className="inline-flex min-h-[48px] items-center justify-center rounded-md bg-primary px-5 py-3 text-base font-semibold text-white transition-colors hover:bg-primary-hover"
            >
              Join the waitlist
            </button>
            <Link
              to={contactPathForRole('institution')}
              className="group inline-flex min-h-[48px] items-center justify-center gap-2 rounded-md border border-[#D5DCE8] bg-white px-5 py-3 text-base font-semibold text-[#101217] transition-colors hover:bg-[#F6F8FA]"
            >
              Book a 20-minute conversation
              <ArrowRightIcon
                className="h-4 w-4 transition-transform group-hover:translate-x-0.5"
                strokeWidth={2}
              />
            </Link>
          </div>
        </div>
      </section>

      <Footer />
      <WaitlistModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        initialRole="patient"
        source="pricing-patient"
      />
    </div>
  );
}

export default function Pricing() {
  return (
    <MotionProvider>
      <PricingContent />
    </MotionProvider>
  );
}
