import { useEffect, useRef, useState } from 'react';

type DeferredVideoProps = {
  src: string;
  poster: string;
  className?: string;
  /** How long to let the first screen's images and fonts settle before video starts. */
  startDelayMs?: number;
};

type NetworkInformation = {
  saveData?: boolean;
  effectiveType?: string;
};

/**
 * Decorative background video that never competes with the first paint.
 *
 * The poster is rendered immediately, so the hero looks complete as soon as the
 * splash lifts. The MP4 source is only attached after the critical images have
 * had a chance to load, and is skipped entirely for reduced-motion or
 * data-saver users.
 */
export default function DeferredVideo({
  src,
  poster,
  className,
  startDelayMs = 2200,
}: DeferredVideoProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [enabled, setEnabled] = useState(false);

  useEffect(() => {
    const connection = (navigator as Navigator & { connection?: NetworkInformation }).connection;
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const slowNetwork = /(^|-)2g$|^3g$/.test(connection?.effectiveType || '');

    if (reducedMotion || connection?.saveData || slowNetwork) {
      return;
    }

    const idleWindow = window as Window & {
      requestIdleCallback?: (cb: () => void, options?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };

    let idleId = 0;
    const timer = window.setTimeout(() => {
      const start = () => setEnabled(true);
      if (idleWindow.requestIdleCallback) {
        idleId = idleWindow.requestIdleCallback(start, { timeout: 1000 });
      } else {
        start();
      }
    }, startDelayMs);

    return () => {
      window.clearTimeout(timer);
      if (idleId) idleWindow.cancelIdleCallback?.(idleId);
    };
  }, [startDelayMs]);

  useEffect(() => {
    if (!enabled) return;

    const video = videoRef.current;
    if (!video) return;

    const play = () => {
      void video.play().catch(() => {
        // Autoplay can still be blocked; the poster remains as the fallback.
      });
    };

    if (video.readyState >= 2) play();
    else video.addEventListener('loadeddata', play, { once: true });

    return () => video.removeEventListener('loadeddata', play);
  }, [enabled]);

  return (
    <video
      ref={videoRef}
      autoPlay={enabled}
      muted
      loop
      playsInline
      preload={enabled ? 'auto' : 'none'}
      poster={poster}
      className={className}
      aria-hidden="true"
    >
      {enabled ? <source src={src} type="video/mp4" /> : null}
    </video>
  );
}
