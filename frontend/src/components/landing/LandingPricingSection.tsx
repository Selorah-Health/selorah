import { CheckIcon } from '@heroicons/react/24/solid';
import {
  ArrowRightIcon,
  BeakerIcon,
  BuildingOffice2Icon,
  ShieldCheckIcon,
} from '@heroicons/react/24/outline';
import { Link } from 'react-router-dom';
import { contactPathForRole } from '../../lib/contact';
import CTAButton from '../CTAButton';
import Reveal from './Reveal';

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
    label: 'For Hospitals, Clinics & Care Networks',
    body: 'Faster intake. Better clinical context. Lower operational waste.',
    pricing: 'Custom pricing based on number of locations and volume.',
    ctaLabel: 'Request Hospital Demo',
    href: contactPathForRole('hospital'),
    icon: BuildingOffice2Icon,
  },
  {
    id: 'insurer',
    label: 'For Insurers & HMOs',
    body: 'Cleaner claims. Patient-authorised context. Full audit trail.',
    pricing: 'Custom pricing based on covered lives and claims volume.',
    ctaLabel: 'Talk to our Partnerships team',
    href: contactPathForRole('insurer'),
    icon: ShieldCheckIcon,
  },
  {
    id: 'researcher',
    label: 'For Researchers & Research Organisations',
    body: 'Consent-first access to structured African health data. Patients remain in control.',
    pricing: 'Custom data access agreements.',
    ctaLabel: 'Request Research Partnership',
    href: contactPathForRole('researcher'),
    icon: BeakerIcon,
  },
];

export default function LandingPricingSection({ onJoin }: { onJoin: () => void }) {
  return (
    <section
      id="pricing"
      className="scroll-mt-24 bg-white px-5 py-20 sm:px-8 sm:py-24 lg:px-10"
    >
      <div className="mx-auto max-w-6xl">
        <Reveal>
          <div className="max-w-2xl">
            <p className="text-sm font-medium text-primary">Pricing</p>
            <h2 className="mt-3 text-3xl font-semibold leading-tight tracking-[-0.03em] text-[#101217] sm:text-4xl">
              Simple for patients. Serious for organisations.
            </h2>
            <p className="mt-4 max-w-xl text-base leading-relaxed text-[#4B5563]">
              Patients pay a simple subscription for ownership. Institutions get a plan scoped to
              their workflow, volume, and compliance needs.
            </p>
          </div>
        </Reveal>

        <div className="mt-12 grid gap-6 lg:grid-cols-[0.85fr_1.15fr]">
          <Reveal className="h-full">
            <div className="flex h-full flex-col rounded-lg border-2 border-primary bg-white p-6 sm:p-7">
              <span className="w-fit bg-primary px-3 py-1 text-[10px] font-black uppercase tracking-[0.14em] text-white">
                Patient plan
              </span>
              <h3 className="mt-4 text-2xl font-bold text-[#101217]">Selorah Pro</h3>
              <div className="mt-4 flex flex-wrap items-baseline gap-2">
                <span className="text-4xl font-bold tracking-tight text-[#101217]">₦2,000</span>
                <span className="text-sm font-medium text-[#6B7280]">/ month</span>
              </div>
              <p className="mt-2 text-sm font-semibold text-[#101217]">
                or ₦20,000 / year (2 months free)
              </p>

              <ul className="mt-6 flex-1 space-y-3">
                {PRO_FEATURES.map((feature) => (
                  <li key={feature} className="flex items-start gap-3">
                    <CheckIcon className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                    <span className="text-sm font-medium leading-relaxed text-[#4B5563]">
                      {feature}
                    </span>
                  </li>
                ))}
              </ul>

              <div className="mt-7 space-y-2">
                <CTAButton href="/signup" className="w-full justify-center" size="md">
                  Start with Pro
                </CTAButton>
                <button
                  type="button"
                  onClick={onJoin}
                  className="min-h-[44px] w-full rounded-md border border-[#D5DCE8] bg-white px-4 py-2.5 text-sm font-semibold text-[#101217] transition-colors hover:bg-[#F6F8FA]"
                >
                  Join the waitlist
                </button>
              </div>
            </div>
          </Reveal>

          <div className="grid gap-4">
            {INSTITUTIONAL_PLANS.map((plan, index) => {
              const Icon = plan.icon;
              return (
                <Reveal key={plan.id} delay={index * 60} className="h-full">
                  <div className="flex h-full flex-col rounded-lg border border-[#E5E7EB] bg-[#FCFDFF] p-6 sm:flex-row sm:items-start sm:gap-6">
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-md border border-[#D5DCE8] bg-white text-primary">
                      <Icon className="h-5 w-5" strokeWidth={1.8} />
                    </div>
                    <div className="mt-4 flex-1 sm:mt-0">
                      <h3 className="text-base font-bold text-[#101217]">{plan.label}</h3>
                      <p className="mt-2 text-sm leading-relaxed text-[#4B5563]">{plan.body}</p>
                      <p className="mt-3 text-xs font-semibold text-[#6B7280]">{plan.pricing}</p>
                      <Link
                        to={plan.href}
                        className="group mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-primary transition-colors hover:text-primary-hover"
                      >
                        {plan.ctaLabel}
                        <ArrowRightIcon
                          className="h-4 w-4 transition-transform group-hover:translate-x-0.5"
                          strokeWidth={2}
                        />
                      </Link>
                    </div>
                  </div>
                </Reveal>
              );
            })}
          </div>
        </div>

        <Reveal>
          <div className="mt-8 border-t border-[#E5E7EB] pt-6">
            <p className="max-w-3xl text-sm leading-relaxed text-[#6B7280]">
              All institutional plans include dedicated onboarding, NDPR compliance support, and
              access to the full audit and consent infrastructure.
            </p>
            <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2">
              <Link
                to="/pricing"
                className="group inline-flex items-center gap-1.5 text-sm font-semibold text-[#101217] transition-colors hover:text-primary"
              >
                See full pricing
                <ArrowRightIcon
                  className="h-4 w-4 transition-transform group-hover:translate-x-0.5"
                  strokeWidth={2}
                />
              </Link>
              <span className="text-xs font-medium text-gray-400">
                No public B2B pricing. Every institutional plan is scoped with your team.
              </span>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
