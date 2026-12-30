'use client';
import { useEffect, useState } from 'react';
import { useShoebox } from '../use-shoebox';
import { WinterCanvas } from './winter-canvas';

/** Full-viewport edge-to-edge Day/Night pixel-art world behind the entire page. */
export function WorldBackdrop({ mode, dimmed }: { mode: 'day' | 'night'; dimmed?: boolean }) {
  const effects = useShoebox(s => s.effects);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    const sync = () => setPaused(document.visibilityState === 'hidden');
    document.addEventListener('visibilitychange', sync);
    return () => document.removeEventListener('visibilitychange', sync);
  }, []);

  return (
    <div className="sb-full-world" data-mode={mode} data-dimmed={dimmed ? 'true' : undefined} aria-hidden="true">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/world/day.webp"
        alt=""
        width={1024}
        height={576}
        fetchPriority="high"
        className="sb-world-img sb-world-day"
      />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/world/night.webp"
        alt=""
        width={1024}
        height={576}
        decoding="async"
        className={`sb-world-img sb-world-night ${mode === 'night' ? 'is-active' : ''}`}
      />
      <WinterCanvas effects={effects} mode={mode} paused={paused} />
      <div className="sb-full-world-scrim" />
    </div>
  );
}
