import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRightIcon } from '@heroicons/react/24/outline';
import WaitlistModal from './WaitlistModal';
import SocialIcon, { type SocialIconName } from './SocialIcons';
import { contactPathForRole } from '../lib/contact';
import { markWaitlistInteracted } from '../hooks/useAutoOpenWaitlist';

type SocialLink = {
  name: SocialIconName;
  href: string;
};

export default function Footer() {
  const [isModalOpen, setIsModalOpen] = useState(false);

  const socials: SocialLink[] = [
    { name: 'Facebook', href: '#' },
    { name: 'Instagram', href: 'https://instagram.com/selorahealth' },
    { name: 'X', href: 'https://x.com/selorahealth' },
    { name: 'LinkedIn', href: 'https://www.linkedin.com/company/selorahealth' },
    { name: 'TikTok', href: 'https://tiktok.com/@selorahealth' },
    { name: 'WhatsApp', href: 'https://chat.whatsapp.com/JI2LK41IF8yHiJjEuWKk2M?mode=gi_t' },
  ];

  return (
    <>
      <WaitlistModal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} />

      {/* ── Watermark band: landing page background ── */}
      <div className="bg-[var(--background)] w-full overflow-hidden select-none pointer-events-none leading-none">
        <img
          src="/landing/selorah-object-for-footer.webp"
          alt=""
          aria-hidden
          width={3845}
          height={1200}
          loading="lazy"
          decoding="async"
          className="w-full h-auto object-contain object-left-top block"
        />
      </div>

      {/* ── Blue footer content ── */}
      <footer className="bg-[#4269F5] text-white relative overflow-hidden font-sora">
        <div className="max-w-6xl mx-auto px-5 sm:px-8 lg:px-10 pt-10 sm:pt-12 pb-10 relative z-10">
          {/* Social icons */}
          <div className="flex flex-wrap items-center gap-1 sm:gap-3 mb-10 sm:mb-12">
            {socials.map((s) => (
              <a
                key={s.name}
                href={s.href}
                target={s.href === '#' ? undefined : '_blank'}
                rel={s.href === '#' ? undefined : 'noopener noreferrer'}
                aria-label={s.name}
                className="flex h-11 w-11 items-center justify-center rounded-md text-white opacity-90 transition-opacity hover:opacity-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
              >
                <SocialIcon name={s.name} className="h-5 w-5" />
              </a>
            ))}
          </div>

          {/* Main: heading+CTA left, columns right */}
          <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-10 lg:gap-14 mb-12 sm:mb-14">
            <div className="max-w-xs shrink-0">
              <h3 className="text-2xl sm:text-[1.75rem] font-bold leading-[1.15] tracking-tight mb-5 uppercase">
                Ready to take
                <br />
                control of your
                <br />
                medical records?
              </h3>

              <button
                type="button"
                onClick={() => {
                  markWaitlistInteracted();
                  setIsModalOpen(true);
                }}
                className="inline-flex min-h-11 items-center gap-2.5 rounded-md bg-white text-[#020924] font-semibold pl-5 pr-1.5 py-1.5 text-base transition-all duration-300 hover:bg-gray-50 active:scale-[0.98] group"
              >
                <span>Join The Waitlist</span>
                <span className="w-8 h-8 rounded-md bg-[#ffffff] text-primary flex items-center justify-center transition-transform duration-300 group-hover:scale-110">
                  <ArrowUpRightIcon className="w-4 h-4" strokeWidth={3} />
                </span>
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-8 sm:gap-12 flex-1">
              <div>
                <h4 className="font-bold text-white text-xs uppercase tracking-widest mb-4">Product</h4>
                <ul className="space-y-2.5 text-base font-medium">
                  <li><Link to="/#solutions" className="hover:underline">For patients</Link></li>
                  <li><Link to="/#solutions" className="hover:underline">For doctors</Link></li>
                  <li><Link to={contactPathForRole('hospital')} className="hover:underline">For hospitals</Link></li>
                  <li><Link to={contactPathForRole('researcher')} className="hover:underline">For researchers</Link></li>
                  <li><Link to={contactPathForRole('insurer')} className="hover:underline">For insurers</Link></li>
                  <li><Link to="/#security" className="hover:underline">Security</Link></li>
                  <li><Link to="/pricing" className="hover:underline">Pricing</Link></li>
                </ul>
              </div>

              <div>
                <h4 className="font-bold text-white text-xs uppercase tracking-widest mb-4">Company</h4>
                <ul className="space-y-2.5 text-base font-medium">
                  <li><Link to="/about" className="hover:underline">About</Link></li>
                  <li><Link to="/blog" className="hover:underline">Blog</Link></li>
                  <li><Link to="/contact" className="hover:underline">Schedule a Meeting</Link></li>
                  <li><Link to="/careers" className="hover:underline">Careers</Link></li>
                </ul>
              </div>

              <div>
                <h4 className="font-bold text-white text-xs uppercase tracking-widest mb-4">Legal</h4>
                <ul className="space-y-2.5 text-base font-medium">
                  <li><Link to="/privacy" className="hover:underline">Privacy Policy</Link></li>
                  <li><Link to="/terms" className="hover:underline">Terms of use</Link></li>
                  <li><Link to="/cookie-policy" className="hover:underline">Cookie Policy</Link></li>
                  <li><Link to="/dpa" className="hover:underline">DPA</Link></li>
                </ul>
              </div>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-6 border-t border-white/20 text-base text-white">
            <span>Copyright (c) 2026 Selorah Health</span>
            <span className="sm:inline">All Rights Reserved.</span>
            <div className="flex flex-wrap items-center justify-center gap-x-4">
              <Link to="/blog" className="inline-flex min-h-11 items-center hover:underline">Blog</Link>
              <Link to="/about" className="inline-flex min-h-11 items-center hover:underline">Help Center</Link>
              <Link to="/contact" className="inline-flex min-h-11 items-center hover:underline">Contact</Link>
            </div>
          </div>
        </div>
      </footer>
    </>
  );
}
