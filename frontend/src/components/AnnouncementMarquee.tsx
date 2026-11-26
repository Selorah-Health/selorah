import type { ReactNode } from 'react';

/**
 * A slim, continuous ticker for the announcement strip. The content is
 * rendered twice so the loop is seamless; the duplicate is hidden from
 * assistive technology and removed from the tab order.
 */
export default function AnnouncementMarquee({ children }: { children: ReactNode }) {
  return (
    <div className="selorah-announcement-marquee w-full overflow-hidden">
      <div className="selorah-announcement-track flex w-max items-center">
        <div className="flex items-center gap-6 pr-6 sm:gap-8 sm:pr-8">{children}</div>
        <div
          className="flex items-center gap-6 pr-6 sm:gap-8 sm:pr-8"
          aria-hidden="true"
          inert
        >
          {children}
        </div>
      </div>
    </div>
  );
}
