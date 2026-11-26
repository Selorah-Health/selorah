import { useEffect, useState } from 'react';
import { createClient } from '../lib/supabase/client';
import { WAITLIST_UPDATED_EVENT, waitlistProofLabel } from '../lib/waitlist';

const REFRESH_INTERVAL_MS = 30000;

let cachedTotal: number | null = null;
let pending: Promise<number | null> | null = null;
let requestId = 0;

async function fetchWaitlistTotal(): Promise<number | null> {
  try {
    const supabase = createClient();
    const { data, error } = await supabase.rpc('waitlist_stats');

    if (!error && data) {
      const payload = data as { total?: number };
      if (typeof payload.total === 'number' && payload.total > 0) {
        return payload.total;
      }
    }

    const { count, error: countError } = await supabase
      .from('waitlist')
      .select('*', { count: 'exact', head: true });

    if (!countError && typeof count === 'number' && count > 0) {
      return count;
    }
  } catch {
    // The proof is decorative. Keep the last known value or the conservative
    // default instead of showing an error on the page.
  }

  return null;
}

/**
 * Load the public waitlist total. A cached value keeps the first paint instant,
 * but every refresh bypasses the cache so a new signup is reflected immediately.
 */
export function loadWaitlistTotal(force = false): Promise<number | null> {
  if (!force && cachedTotal !== null) return Promise.resolve(cachedTotal);
  if (pending && !force) return pending;

  const id = ++requestId;
  const request = fetchWaitlistTotal()
    .then((total) => {
      if (id === requestId && total !== null) cachedTotal = total;
      return total;
    })
    .finally(() => {
      if (id === requestId) pending = null;
    });

  pending = request;
  return request;
}

export default function WaitlistProof({
  className = '',
  showAvatars = true,
  tone = 'light',
  suffix,
}: {
  className?: string;
  showAvatars?: boolean;
  tone?: 'light' | 'dark' | 'inherit';
  suffix?: string;
}) {
  const [label, setLabel] = useState(() =>
    cachedTotal === null ? '100+' : waitlistProofLabel(cachedTotal)
  );

  useEffect(() => {
    let active = true;

    const refresh = (force = false) => {
      void loadWaitlistTotal(force).then((total) => {
        if (!active || total === null) return;
        setLabel(waitlistProofLabel(total));
      });
    };

    refresh();
    const interval = window.setInterval(() => refresh(true), REFRESH_INTERVAL_MS);
    const onWaitlistUpdated = () => refresh(true);
    window.addEventListener(WAITLIST_UPDATED_EVENT, onWaitlistUpdated);

    return () => {
      active = false;
      window.clearInterval(interval);
      window.removeEventListener(WAITLIST_UPDATED_EVENT, onWaitlistUpdated);
    };
  }, []);

  const textTone =
    tone === 'dark'
      ? 'text-white/60'
      : tone === 'inherit'
        ? 'text-current opacity-70'
        : 'text-[#4B5563]';
  const strongTone =
    tone === 'dark'
      ? 'text-white'
      : tone === 'inherit'
        ? 'font-semibold text-current'
        : 'text-[#101217]';

  return (
    <div className={`flex items-center gap-3 ${className}`} aria-live="polite">
      {showAvatars && (
        <img
          src="/landing/hero-avatar.webp"
          alt=""
          width={280}
          height={40}
          decoding="async"
          loading="eager"
          fetchPriority="high"
          className="h-8 w-auto max-w-[160px] object-contain sm:h-9 sm:max-w-none"
        />
      )}
      <span className={`text-xs font-medium sm:text-sm ${textTone}`}>
        <span className={`font-semibold ${strongTone}`}>{label}</span> people already on the waitlist
        {suffix ? <span className="opacity-70"> · {suffix}</span> : null}
      </span>
    </div>
  );
}
