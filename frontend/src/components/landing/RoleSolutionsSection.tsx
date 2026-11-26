import {
  ArrowRightIcon,
  BeakerIcon,
  BuildingOffice2Icon,
  ShieldCheckIcon,
  UserIcon,
} from '@heroicons/react/24/outline';
import { m } from 'framer-motion';
import { Link } from 'react-router-dom';
import { contactPathForRole } from '../../lib/contact';
import type { WaitlistRole } from '../../lib/waitlist';
import Reveal from './Reveal';

const ROLES: {
  id: 'patient' | 'hospital' | 'insurer' | 'researcher';
  label: string;
  body: string;
  icon: typeof UserIcon;
  source?: string;
  href?: string;
  ctaLabel: string;
}[] = [
  {
    id: 'patient',
    label: 'For Patients',
    body: 'Your full history in one place. Share with a time-limited QR code. Revoke access whenever you want. Never start from zero again.',
    icon: UserIcon,
    source: 'solutions-patient',
    ctaLabel: 'Join as a Patient',
  },
  {
    id: 'hospital',
    label: 'For Hospitals & Clinics',
    body: 'Faster intake. Instant patient context. Fewer repeated investigations. Clear audit trail. Works even if the hospital is not fully on Selorah.',
    icon: BuildingOffice2Icon,
    href: contactPathForRole('hospital'),
    ctaLabel: 'Request Hospital Demo',
  },
  {
    id: 'insurer',
    label: 'For Insurers & HMOs',
    body: 'Patient-authorised medical context. Cleaner claims. Reduced missing documentation. Full access log for every share.',
    icon: ShieldCheckIcon,
    href: contactPathForRole('insurer'),
    ctaLabel: 'Talk to our Partnerships team',
  },
  {
    id: 'researcher',
    label: 'For Researchers',
    body: 'Consent-first, structured data from real African patients. Patients stay in control and can be rewarded. NDPR-aligned access.',
    icon: BeakerIcon,
    href: contactPathForRole('researcher'),
    ctaLabel: 'Request Research Partnership',
  },
];

export default function RoleSolutionsSection({
  onJoin,
}: {
  onJoin: (role: WaitlistRole, source: string) => void;
}) {
  return (
    <section
      id="solutions"
      className="scroll-mt-24 bg-white px-5 py-20 sm:px-8 sm:py-24 lg:px-10"
    >
      <div className="mx-auto max-w-6xl">
        <Reveal>
          <div className="max-w-2xl">
            <p className="text-sm font-medium text-primary">Who it's for</p>
            <h2 className="mt-3 text-3xl font-semibold leading-tight tracking-[-0.03em] text-[#101217] sm:text-4xl">
              Built for the people who need it most.
            </h2>
          </div>
        </Reveal>

        <div className="mt-12 grid gap-6 md:grid-cols-2">
          {ROLES.map((role, index) => {
            const Icon = role.icon;
            return (
              <Reveal key={role.id} delay={index * 70} className="h-full">
                <m.div
                  whileHover={{ y: -3 }}
                  transition={{ duration: 0.2, ease: 'easeOut' }}
                  className="flex h-full flex-col rounded-lg border border-[#E5E7EB] bg-white p-6 sm:p-7"
                >
                  <div className="flex items-center gap-2.5">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center bg-primary/10 text-primary">
                      <Icon className="h-4.5 w-4.5" strokeWidth={1.8} />
                    </span>
                    <h3 className="text-base font-semibold text-[#101217]">{role.label}</h3>
                  </div>

                  <p className="mt-4 flex-1 text-sm leading-relaxed text-[#6B7280]">
                    {role.body}
                  </p>

                  <div className="mt-6">
                    {role.href ? (
                      <Link
                        to={role.href}
                        className="group inline-flex items-center gap-1.5 text-sm font-medium text-primary transition-colors hover:text-primary-hover"
                      >
                        {role.ctaLabel}
                        <ArrowRightIcon
                          className="h-4 w-4 transition-transform group-hover:translate-x-0.5"
                          strokeWidth={2}
                        />
                      </Link>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onJoin('patient', role.source || 'solutions-patient')}
                        className="group inline-flex items-center gap-1.5 text-sm font-medium text-primary transition-colors hover:text-primary-hover"
                      >
                        {role.ctaLabel}
                        <ArrowRightIcon
                          className="h-4 w-4 transition-transform group-hover:translate-x-0.5"
                          strokeWidth={2}
                        />
                      </button>
                    )}
                  </div>
                </m.div>
              </Reveal>
            );
          })}
        </div>
      </div>
    </section>
  );
}
