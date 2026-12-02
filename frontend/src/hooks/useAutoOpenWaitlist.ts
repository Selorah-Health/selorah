import { useEffect, useRef } from 'react';
import { createClient } from '../lib/supabase/client';

export const WAITLIST_AUTO_OPEN_KEY = 'selorah:waitlist-auto-opened';
const AUTO_OPEN_DELAY_MS = 5000;
const SPLASH_HIDDEN_EVENT = 'selorah:splash-hidden';

/** Remember that the visitor has already seen or opened the waitlist this session. */
export function markWaitlistInteracted(): void {
  try {
    window.sessionStorage.setItem(WAITLIST_AUTO_OPEN_KEY, '1');
  } catch {
    // Private modes can block storage; the modal still works without it.
  }
}

function hasInteracted(): boolean {
  try {
    return window.sessionStorage.getItem(WAITLIST_AUTO_OPEN_KEY) === '1';
  } catch {
    return false;
  }
}

/**
 * Open the waitlist modal five seconds after the splash screen finishes.
 * It runs at most once per browser session, and never for a signed-in visitor
 * or after the visitor has already opened the form themselves.
 */
export function useAutoOpenWaitlist(open: () => void, enabled = true): void {
  const openRef = useRef(open);
  openRef.current = open;

  useEffect(() => {
    if (!enabled || typeof window === 'undefined') return;
    if (hasInteracted()) return;

    let timer: number | undefined;
    let disposed = false;
    let scheduled = false;

    const schedule = () => {
      if (disposed || scheduled || hasInteracted()) return;
      scheduled = true;
      timer = window.setTimeout(async () => {
        if (disposed || hasInteracted()) return;

        // Do not interrupt someone who already has an account.
        try {
          const supabase = createClient();
          const { data } = await supabase.auth.getSession();
          if (data.session) return;
        } catch {
          // If the lookup fails, still offer the waitlist.
        }

        if (disposed || hasInteracted()) return;
        markWaitlistInteracted();
        openRef.current();
      }, AUTO_OPEN_DELAY_MS);
    };

    const splash = document.getElementById('selorah-splash');
    if (!splash || splash.classList.contains('is-hiding')) {
      schedule();
    } else {
      window.addEventListener(SPLASH_HIDDEN_EVENT, schedule, { once: true });
    }

    return () => {
      disposed = true;
      if (timer !== undefined) window.clearTimeout(timer);
      window.removeEventListener(SPLASH_HIDDEN_EVENT, schedule);
    };
  }, [enabled]);
}
