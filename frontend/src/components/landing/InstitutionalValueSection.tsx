import {
  ArrowRightIcon,
  BeakerIcon,
  BuildingOffice2Icon,
  ChartBarSquareIcon,
  ClockIcon,
  DocumentCheckIcon,
  ShieldCheckIcon,
} from '@heroicons/react/24/outline';
import { Link } from 'react-router-dom';
import { contactPathForRole } from '../../lib/contact';
import Reveal from './Reveal';

const OUTCOMES = [
  {
    title: 'Reduce average patient intake time',
    icon: ClockIcon,
  },
  {
    title: 'Cut unnecessary repeat tests',
    icon: DocumentCheckIcon,
  },
  {
    title: 'Speed up claims processing',
    icon: ChartBarSquareIcon,
  },
  {
    title: 'Access high-quality, consented African health data',
    icon: BeakerIcon,
  },
  {
    title: 'Full audit trail for every data access',
    icon: ShieldCheckIcon,
  },
  {
    title: 'No heavy new EMR required for basic sharing',
    icon: BuildingOffice2Icon,
  },
];

export default function InstitutionalValueSection() {
  return (
    <section
      id="institutional-outcomes"
      className="scroll-mt-24 bg-[#F6F9FC] px-5 py-20 sm:px-8 sm:py-24 lg:px-10"
    >
      <div className="mx-auto max-w-6xl">
        <div className="grid gap-10 lg:grid-cols-[0.9fr_1.1fr] lg:items-end lg:gap-16">
          <Reveal>
            <div>
              <p className="text-sm font-medium text-primary">For institutions</p>
              <h2 className="mt-3 text-3xl font-semibold leading-tight tracking-[-0.03em] text-[#101217] sm:text-4xl">
                Real outcomes for organisations.
              </h2>
              <p className="mt-4 max-w-md text-base leading-relaxed text-[#4B5563]">
                Portable, patient-approved records improve the work that happens before, during, and
                after care.
              </p>
              <Link
                to={contactPathForRole('institution')}
                className="group mt-6 inline-flex min-h-[48px] items-center justify-center gap-2 rounded-md border border-[#101217] bg-[#101217] px-5 py-3 text-base font-semibold text-white transition-colors hover:bg-[#020924]"
              >
                Book a 20-minute conversation
                <ArrowRightIcon
                  className="h-4 w-4 transition-transform group-hover:translate-x-0.5"
                  strokeWidth={2}
                />
              </Link>
            </div>
          </Reveal>

          <div className="grid gap-x-8 gap-y-0 sm:grid-cols-2">
            {OUTCOMES.map((item, index) => {
              const Icon = item.icon;
              return (
                <Reveal key={item.title} delay={index * 50} className="h-full">
                  <div className="h-full border-t border-[#D5DCE8] py-5">
                    <Icon className="h-5 w-5 text-primary" strokeWidth={1.8} />
                    <h3 className="mt-4 text-sm font-semibold leading-relaxed text-[#101217]">
                      {item.title}
                    </h3>
                  </div>
                </Reveal>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
