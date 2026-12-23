import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRightIcon,
  BeakerIcon,
  BuildingOffice2Icon,
  CheckCircleIcon,
  ClockIcon,
  DocumentTextIcon,
  FolderOpenIcon,
  HandRaisedIcon,
  LockClosedIcon,
  MinusIcon,
  NoSymbolIcon,
  PlusIcon,
  QrCodeIcon,
  ShieldCheckIcon,
  UserGroupIcon,
} from '@heroicons/react/24/outline';
import WaitlistModal, { type WaitlistRole } from '../components/WaitlistModal';
import Header from '../components/Header';
import Footer from '../components/Footer';
import SEOTitle from '../components/SEOTitle';
import CTAButton from '../components/CTAButton';
import WaitlistProof from '../components/WaitlistProof';
import SocialIcon from '../components/SocialIcons';
import MotionProvider from '../components/MotionProvider';
import DeferredVideo from '../components/landing/DeferredVideo';
import Reveal from '../components/landing/Reveal';
import RoleSolutionsSection from '../components/landing/RoleSolutionsSection';
import BlogTeaserSection from '../components/landing/BlogTeaserSection';
import ProductPreviewSection from '../components/landing/ProductPreviewSection';
import CareTeamsSection from '../components/landing/CareTeamsSection';
import WhatHappensNext from '../components/landing/WhatHappensNext';
import InstitutionalValueSection from '../components/landing/InstitutionalValueSection';
import LandingPricingSection from '../components/landing/LandingPricingSection';
import ScrollGradientReveal from '../components/ui/scroll-gradient-reveal';
import { AdSlot, PartnerBand } from '../components/landing/AdSections';
import { useSiteContent } from '../contexts/SiteContentContext';
import { ANNOUNCEMENT_DISCLAIMER } from '../lib/siteContent';
import { markWaitlistInteracted, useAutoOpenWaitlist } from '../hooks/useAutoOpenWaitlist';

const PROBLEM_ITEMS = [
  {
    text: 'Patients start from zero at every new hospital',
    icon: FolderOpenIcon,
  },
  {
    text: 'Doctors treat with incomplete information',
    icon: UserGroupIcon,
  },
  {
    text: 'Hospitals waste time and money on repeated tests',
    icon: BuildingOffice2Icon,
  },
  {
    text: 'Insurers face delayed or incomplete claims',
    icon: ShieldCheckIcon,
  },
  {
    text: 'Researchers struggle to get clean, consented African data',
    icon: BeakerIcon,
  },
];

const HOW_STEPS = [
  {
    n: '01',
    title: 'Save your records',
    body: 'Patient saves records in their encrypted vault.',
    icon: DocumentTextIcon,
  },
  {
    n: '02',
    title: 'Share with a code',
    body: 'Patient shares a time-limited QR code or link.',
    icon: QrCodeIcon,
  },
  {
    n: '03',
    title: 'Approve the audience',
    body: 'Hospital, insurer, or researcher sees only what was approved.',
    icon: UserGroupIcon,
  },
  {
    n: '04',
    title: 'Revoke anytime',
    body: 'Patient can revoke access at any time.',
    icon: HandRaisedIcon,
  },
];

const OWNERSHIP_CARDS = [
  {
    title: 'Time-bound, purpose-specific sharing',
    icon: ClockIcon,
  },
  {
    title: 'Instant revoke',
    icon: HandRaisedIcon,
  },
  {
    title: 'Full access log',
    icon: DocumentTextIcon,
  },
  {
    title: 'We never sell patient data',
    icon: NoSymbolIcon,
  },
  {
    title: 'Encrypted in transit and at rest',
    icon: LockClosedIcon,
  },
];

function ProgressBar() {
  const [progress, setProgress] = useState(0);
  useEffect(() => {
    const onScroll = () => {
      const scrollTop = window.scrollY;
      const docHeight = document.documentElement.scrollHeight - window.innerHeight;
      setProgress(docHeight > 0 ? Math.min(100, (scrollTop / docHeight) * 100) : 0);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener('scroll', onScroll);
  }, []);
  return (
    <div className="pointer-events-none fixed left-0 right-0 top-0 z-[60] h-[3px] bg-transparent">
      <div
        className="h-full bg-[#5FFAB0] transition-[width] duration-150 ease-out"
        style={{ width: `${progress}%` }}
      />
    </div>
  );
}

function SectionLabel({ children }: { children: React.ReactNode }) {
  return <p className="text-sm font-medium text-primary">{children}</p>;
}

function Eyebrow({ children }: { children: React.ReactNode }) {
  return (
    <p className="mb-3 text-xs font-bold uppercase tracking-[0.18em] text-primary">{children}</p>
  );
}

function ProblemSection() {
  return (
    <section
      id="product"
      className="scroll-mt-24 bg-white px-5 py-16 sm:px-8 sm:py-20 md:py-24 lg:px-10"
    >
      <div className="mx-auto max-w-6xl">
        <div className="grid gap-10 lg:grid-cols-[0.8fr_1.2fr] lg:gap-16">
          <div>
            <Eyebrow>The current system is broken</Eyebrow>
            <h2 className="text-3xl font-bold leading-tight tracking-tight text-[#101217] sm:text-4xl md:text-[2.75rem]">
              Everyone loses when records don't move.
            </h2>
          </div>

          <ul className="border-t border-[#E5E7EB]">
            {PROBLEM_ITEMS.map((item, index) => {
              const Icon = item.icon;
              return (
                <li
                  key={item.text}
                  className="flex items-start gap-4 border-b border-[#E5E7EB] py-4 sm:py-5"
                >
                  <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center border border-[#E5E7EB] bg-[#F8F9FA] text-primary">
                    <Icon className="h-4 w-4" strokeWidth={1.8} />
                  </span>
                  <div className="flex min-w-0 flex-1 items-start justify-between gap-4">
                    <span className="text-sm font-medium leading-relaxed text-[#101217] sm:text-base">
                      {item.text}
                    </span>
                    <span className="hidden text-[10px] font-black uppercase tracking-[0.16em] text-gray-300 sm:block">
                      0{index + 1}
                    </span>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      </div>
    </section>
  );
}

function HowItWorksSection() {
  return (
    <section
      id="how-it-works"
      className="scroll-mt-24 bg-[var(--background)] px-5 py-16 sm:px-8 sm:py-20 md:py-24 lg:px-10"
    >
      <div className="mx-auto max-w-6xl">
        <div className="max-w-2xl">
          <Eyebrow>How it works</Eyebrow>
          <h2 className="text-3xl font-bold tracking-tight text-[#101217] sm:text-4xl md:text-[2.75rem]">
            The patient stays in control at every step.
          </h2>
          <p className="mt-4 max-w-2xl text-base leading-relaxed text-[#6B7280] sm:text-lg">
            Selorah gives people a simple way to keep their medical records together and share
            them securely with healthcare providers when needed.
          </p>
        </div>

        <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {HOW_STEPS.map((step) => {
            const Icon = step.icon;
            return (
              <div key={step.n} className="border border-[#E5E7EB] bg-white p-5 sm:p-6">
                <div className="flex items-center justify-between">
                  <span className="flex h-10 w-10 items-center justify-center border border-[#E5E7EB] bg-[#F8F9FA] text-primary">
                    <Icon className="h-5 w-5" strokeWidth={1.8} />
                  </span>
                  <span className="text-[10px] font-black uppercase tracking-[0.16em] text-gray-300">
                    {step.n}
                  </span>
                </div>
                <h3 className="mt-5 text-base font-bold text-[#101217]">{step.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-[#6B7280]">{step.body}</p>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

function OwnershipSection() {
  const { content } = useSiteContent();
  const section = content.ownership;

  if (!section.enabled) return null;

  return (
    <>
      <span id="security" className="block scroll-mt-24" aria-hidden />
      <section
        id="ownership"
        className="scroll-mt-24 bg-[var(--primary)] px-5 py-16 text-white sm:px-8 sm:py-20 md:py-24 lg:px-10"
      >
        <div className="mx-auto max-w-6xl">
          <div className="mb-10 max-w-3xl">
            <p className="mb-3 text-xs font-bold uppercase tracking-[0.18em] text-white/80">
              {section.eyebrow}
            </p>
            <h2 className="text-3xl font-bold leading-tight tracking-tight sm:text-4xl md:text-[2.75rem]">
              {section.title}
            </h2>
            <p className="mt-4 max-w-2xl text-base leading-relaxed text-white/80 sm:text-lg">
              {section.body}
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            {OWNERSHIP_CARDS.map((card) => {
              const Icon = card.icon;
              return (
                <div
                  key={card.title}
                  className="border border-white/25 bg-white/10 p-5 transition-colors hover:border-white/50 hover:bg-white/15"
                >
                  <Icon className="h-6 w-6 text-white" strokeWidth={1.6} />
                  <h3 className="mt-4 text-sm font-semibold leading-snug text-white">
                    {card.title}
                  </h3>
                </div>
              );
            })}
          </div>
        </div>
      </section>
    </>
  );
}

function FaqSection() {
  const [openIndex, setOpenIndex] = useState<number | null>(0);
  const { content } = useSiteContent();
  const section = content.faq;

  if (!section.enabled || section.items.length === 0) return null;

  return (
    <section
      id="faq"
      className="scroll-mt-24 border-t border-[#E5E7EB] bg-white px-5 py-20 sm:px-8 sm:py-24 lg:px-10"
    >
      <div className="mx-auto grid max-w-6xl gap-10 lg:grid-cols-[0.85fr_1.15fr] lg:gap-16">
        <Reveal>
          <div>
            <SectionLabel>{section.eyebrow}</SectionLabel>
            <h2 className="mt-3 text-3xl font-semibold tracking-[-0.03em] text-[#101217] sm:text-4xl">
              {section.title}
            </h2>
            <p className="mt-4 max-w-sm text-base leading-relaxed text-[#4B5563]">
              {section.body}
            </p>
          </div>
        </Reveal>

        <Reveal delay={80}>
          <div className="border-y border-[#E5E7EB]">
            {section.items.map((item, index) => {
              const isOpen = openIndex === index;
              return (
                <div key={item.question} className={index > 0 ? 'border-t border-[#E5E7EB]' : ''}>
                  <button
                    type="button"
                    onClick={() => setOpenIndex(isOpen ? null : index)}
                    aria-expanded={isOpen}
                    className="flex w-full items-start justify-between gap-6 py-5 text-left transition-colors sm:py-6"
                  >
                    <span
                      className={`text-base font-medium leading-snug ${
                        isOpen ? 'text-primary' : 'text-[#101217]'
                      }`}
                    >
                      {item.question}
                    </span>
                    {isOpen ? (
                      <MinusIcon className="mt-0.5 h-4 w-4 shrink-0 text-primary" strokeWidth={2} />
                    ) : (
                      <PlusIcon
                        className="mt-0.5 h-4 w-4 shrink-0 text-[#8A94A6]"
                        strokeWidth={2}
                      />
                    )}
                  </button>
                  <div
                    className={`grid transition-all duration-300 ease-out ${
                      isOpen ? 'grid-rows-[1fr] pb-6 opacity-100' : 'grid-rows-[0fr] opacity-0'
                    }`}
                  >
                    <div className="overflow-hidden">
                      <p className="max-w-xl pr-8 text-sm leading-relaxed text-[#6B7280]">
                        {item.answer}
                      </p>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </Reveal>
      </div>
    </section>
  );
}

function FounderSection() {
  const { content } = useSiteContent();
  const section = content.founder;

  if (!section.enabled) return null;

  return (
    <section id="founder" className="scroll-mt-24 bg-[#F6F9FC] px-5 py-20 sm:px-8 sm:py-24 lg:px-10">
      <div className="mx-auto max-w-6xl">
        <div className="grid gap-10 lg:grid-cols-[0.8fr_1.2fr] lg:items-start lg:gap-16">
          <Reveal>
            <div>
              <img
                src={section.imageUrl}
                alt={`${section.name}, Founder of Selorah Health`}
                width={640}
                height={800}
                decoding="async"
                loading="lazy"
                className="aspect-[4/5] w-full rounded-none object-cover"
              />
              <div className="mt-4">
                <p className="text-base font-semibold text-[#101217]">{section.name}</p>
                <p className="text-sm text-[#6B7280]">{section.role}</p>
              </div>
            </div>
          </Reveal>

          <Reveal delay={80}>
            <div>
              <SectionLabel>{section.eyebrow}</SectionLabel>
              <p className="mt-3 max-w-2xl text-2xl font-medium leading-relaxed tracking-[-0.02em] text-[#101217] sm:text-3xl">
                &ldquo;{section.quote}&rdquo;
              </p>
              {section.bio.map((paragraph) => (
                <p key={paragraph} className="mt-4 max-w-xl text-base leading-relaxed text-[#4B5563] first:mt-6">
                  {paragraph}
                </p>
              ))}

              <div className="mt-7 flex flex-wrap items-center gap-5">
                <a
                  href={section.linkedinUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={`${section.name} on LinkedIn`}
                  className="inline-flex items-center gap-2 text-sm font-medium text-[#101217] transition-colors hover:text-primary"
                >
                  <SocialIcon name="LinkedIn" className="h-4 w-4 text-primary" />
                  LinkedIn
                </a>
                <a
                  href={section.xUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={`${section.name} on X`}
                  className="inline-flex items-center gap-2 text-sm font-medium text-[#101217] transition-colors hover:text-primary"
                >
                  <svg
                    className="h-4 w-4 text-primary"
                    viewBox="0 0 24 24"
                    fill="currentColor"
                    aria-hidden="true"
                  >
                    <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-4.714-6.231-5.401 6.231H2.746l7.722-8.829L1.254 2.25H8.08l4.253 5.622L18.244 2.25zm-1.161 17.52h1.833L7.084 4.126H5.117L17.083 19.77z" />
                  </svg>
                  X / Twitter
                </a>
                <span className="inline-flex items-center gap-1.5 text-sm font-medium text-[#6B7280]">
                  <CheckCircleIcon className="h-4 w-4 text-[#0F9F6E]" />
                  Building in public
                </span>
              </div>
            </div>
          </Reveal>
        </div>
      </div>
    </section>
  );
}

function FinalCtaSection({ onJoin }: { onJoin: () => void }) {
  const { content } = useSiteContent();
  const section = content.finalCta;

  if (!section.enabled) return null;

  return (
    <section
      id="waitlist"
      className="scroll-mt-24 bg-[var(--background)] px-5 py-16 sm:px-8 sm:py-20 lg:px-10"
    >
      <div className="mx-auto flex max-w-3xl flex-col items-center text-center">
        <Eyebrow>{section.eyebrow}</Eyebrow>
        <h2 className="mb-4 text-3xl font-bold tracking-tight text-[#101217] sm:text-4xl md:text-5xl">
          {section.title}
        </h2>
        <p className="mb-8 max-w-lg text-base text-muted sm:text-lg">{section.body}</p>
        <div className="flex flex-col items-center justify-center gap-3 sm:flex-row">
          <CTAButton size="lg" onClick={onJoin}>
            {section.ctaLabel}
          </CTAButton>
          <Link
            to={section.secondaryCtaHref}
            className="group inline-flex min-h-[48px] items-center justify-center gap-2 rounded-md border border-[#D5DCE8] bg-white px-5 py-3 text-base font-semibold text-[#101217] transition-colors hover:bg-[#F6F8FA]"
          >
            <span>{section.secondaryCtaLabel}</span>
            <ArrowRightIcon
              className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5"
              strokeWidth={2}
            />
          </Link>
        </div>
        <div className="mt-6">
          <WaitlistProof />
        </div>
      </div>
    </section>
  );
}

export default function LandingPage() {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [modalRole, setModalRole] = useState<WaitlistRole>('patient');
  const [modalSource, setModalSource] = useState('hero');
  const [showStickyCta, setShowStickyCta] = useState(false);
  const heroRef = useRef<HTMLElement | null>(null);
  const footerSentinelRef = useRef<HTMLDivElement | null>(null);
  const { content } = useSiteContent();

  const openWaitlist = (role: WaitlistRole = 'patient', source = 'unknown') => {
    markWaitlistInteracted();
    setModalRole(role);
    setModalSource(source);
    setIsModalOpen(true);
  };

  useAutoOpenWaitlist(() => openWaitlist('patient', 'auto-preloader'));

  useEffect(() => {
    const onScroll = () => {
      const heroBottom = heroRef.current?.getBoundingClientRect().bottom ?? 0;
      const nearFooter =
        (footerSentinelRef.current?.getBoundingClientRect().top ?? 9999) < window.innerHeight + 80;
      setShowStickyCta(heroBottom < 0 && !nearFooter);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <MotionProvider>
      <div className="min-h-screen overflow-x-clip bg-[var(--background)] font-sans text-[var(--foreground)] selection:bg-primary/30 selection:text-primary">
        <SEOTitle
          title="Patient-owned health records for Africa"
          description="Patients control their medical history. Hospitals get complete context. Insurers process cleaner claims. Researchers access consented African data. Built by Selorah Health."
        />
        <ProgressBar />
        <Header
          theme="dark"
          announcementTone="dark"
          announcement={
            <span>
              {content.announcement.text}{' '}
              <Link
                to={content.hero.secondaryCtaHref}
                className="inline-flex items-center gap-1 font-medium text-[#8FA8FF] underline underline-offset-2 transition-colors hover:text-white"
              >
                {content.announcement.linkLabel}
                <ArrowRightIcon className="h-3.5 w-3.5" strokeWidth={2} />
              </Link>
            </span>
          }
          disclaimer={<span>{ANNOUNCEMENT_DISCLAIMER}</span>}
        />

        <section
          ref={heroRef}
          className="relative flex min-h-[100svh] w-full items-center overflow-hidden bg-black pt-32 sm:pt-36"
        >
          <DeferredVideo
            src="/assets/hero-bg-video-1.mp4"
            poster="/assets/hero-bg-image-1.webp"
            className="absolute inset-0 h-full w-full object-cover opacity-40"
          />

          <div className="relative z-10 mx-auto flex max-w-4xl flex-col items-center px-5 pb-20 pt-8 text-center sm:px-8 sm:pb-24 sm:pt-12 lg:px-10">
            <div className="flex w-full max-w-3xl flex-col items-center">
              <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-white/30 px-4 py-1.5 text-xs font-medium text-white sm:mb-8 sm:text-sm">
                <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#5FFAB0]" aria-hidden />
                {content.hero.eyebrow}
              </div>
              <h1 className="mb-5 max-w-3xl text-4xl font-bold leading-[1.08] tracking-tighter text-white sm:mb-6 sm:text-5xl md:text-6xl lg:text-[4rem]">
                {content.hero.title}
              </h1>
              <p className="mx-auto mb-8 max-w-xl text-base leading-relaxed text-white/75 sm:mb-10 sm:text-lg md:text-xl">
                {content.hero.subtitle}
              </p>
              <div className="mb-8 flex w-full flex-col items-center justify-center gap-3 sm:w-auto sm:flex-row">
                <CTAButton size="lg" onClick={() => openWaitlist('patient', 'hero')}>
                  {content.hero.ctaLabel}
                </CTAButton>
                <Link
                  to={content.hero.secondaryCtaHref}
                  className="group inline-flex min-h-[48px] items-center justify-center gap-2 rounded-md border border-white/30 bg-white/5 px-5 py-3 text-center text-base font-semibold text-white transition-colors hover:border-white/60 hover:bg-white/10"
                >
                  <span>{content.hero.secondaryCtaLabel}</span>
                  <ArrowRightIcon
                    className="h-4 w-4 shrink-0 transition-transform duration-200 group-hover:translate-x-0.5"
                    strokeWidth={2}
                  />
                </Link>
              </div>
              <WaitlistProof tone="dark" suffix="Opening city by city" />
              <div className="mt-5 flex flex-wrap items-center justify-center gap-x-4 gap-y-2 text-[11px] font-medium uppercase tracking-[0.12em] text-white/40 sm:text-xs">
                <span>Encrypted</span>
                <span className="h-1 w-1 rounded-full bg-white/25" />
                <span>Time-bound access</span>
                <span className="h-1 w-1 rounded-full bg-white/25" />
                <span>We never sell data</span>
              </div>
            </div>
          </div>
        </section>

        <ProductPreviewSection />
        <Reveal>
          <PartnerBand />
        </Reveal>
        <Reveal>
          <ProblemSection />
        </Reveal>
        <Reveal>
          <HowItWorksSection />
        </Reveal>
        <RoleSolutionsSection onJoin={openWaitlist} />
        <InstitutionalValueSection />
        <CareTeamsSection onJoin={openWaitlist} />
        <Reveal>
          <OwnershipSection />
        </Reveal>
        <LandingPricingSection onJoin={() => openWaitlist('patient', 'landing-pricing')} />
        <BlogTeaserSection />
        <WhatHappensNext />
        <Reveal>
          <AdSlot variant="native" />
        </Reveal>
        <FaqSection />
        <FounderSection />
        <ScrollGradientReveal
          beforeText="Your health history"
          beforeText2="should follow you"
          afterText="Own every record"
          afterText2="Share it on your terms"
          scrollLength={2}
          label="Own your health record"
        />
        <Reveal>
          <FinalCtaSection onJoin={() => openWaitlist('patient', 'final-cta')} />
        </Reveal>

        <div ref={footerSentinelRef} aria-hidden className="h-px" />
        <Footer />

        {showStickyCta && (
          <div className="fixed inset-x-0 bottom-0 z-40 border-t border-gray-100 bg-white/95 p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] shadow-[0_-8px_30px_rgba(0,0,0,0.08)] backdrop-blur-md sm:hidden">
            <CTAButton
              className="w-full justify-center"
              onClick={() => openWaitlist('patient', 'sticky-mobile')}
            >
              Join as a Patient
            </CTAButton>
          </div>
        )}

        <WaitlistModal
          isOpen={isModalOpen}
          onClose={() => setIsModalOpen(false)}
          initialRole={modalRole}
          source={modalSource}
        />
      </div>
    </MotionProvider>
  );
}
