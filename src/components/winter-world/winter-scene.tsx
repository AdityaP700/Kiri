'use client';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useShoebox } from '../use-shoebox';
import { WinterCanvas } from './winter-canvas';

export function WinterScene({
  children,
  rail,
  overlay,
  focusTarget,
  dimmed,
}: {
  children: ReactNode;
  rail?: ReactNode;
  overlay?: ReactNode;
  focusTarget?: 'style' | 'effects' | 'frame' | 'text' | 'scene' | null;
  dimmed?: boolean;
}) {
  const ref = useRef<HTMLElement>(null);
  const effects = useShoebox(s => s.effects);
  const [paused, setPaused] = useState(false);
  const [mode, setMode] = useState<'day' | 'night'>('day');

  // Pause canvas loop when plate is off-screen or tab is hidden.
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let visible = true;
    const sync = () => setPaused(!visible || document.visibilityState === 'hidden');
    const io = new IntersectionObserver(entries => {
      visible = entries[0]?.isIntersecting ?? true;
      sync();
    }, { threshold: 0.05 });
    io.observe(el);
    document.addEventListener('visibilitychange', sync);
    return () => {
      io.disconnect();
      document.removeEventListener('visibilitychange', sync);
    };
  }, []);

  return (
    <section
      ref={ref}
      className="sb-plate"
      aria-label="Interactive pixel-art winter plate"
      data-paused={paused ? 'true' : undefined}
      data-mode={mode}
      data-focus={focusTarget ?? undefined}
      data-dimmed={dimmed ? 'true' : undefined}
      data-fx-snowfall={effects.snowfall ? 'on' : 'off'}
      data-fx-lights={effects.lights ? 'on' : 'off'}
      data-fx-santa={effects.santa ? 'on' : 'off'}
      data-fx-starlight={effects.starlight ? 'on' : 'off'}
      data-fx-confetti={effects.confetti ? 'on' : 'off'}
    >
      <div className="sb-world">
        <div className="sb-world-backdrop" aria-hidden="true">
          {/* Matched 1024x576 WebP layers, bottom-anchored cover, zero-jump crossfade */}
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
          {/* 1:1 image-pixel canvas: dithered glows, mountain-clipped aurora, pixel snow & stars */}
          <WinterCanvas effects={effects} mode={mode} paused={paused} />
        </div>

        {/* Crisp Day / Night crossfade toggle in top-left sky corner */}
        <div className="sb-sky-mode-pill" role="group" aria-label="Scene time of day">
          <button
            type="button"
            className="sb-mode-seg"
            aria-pressed={mode === 'day'}
            onClick={() => setMode('day')}
          >
            Day
          </button>
          <button
            type="button"
            className="sb-mode-seg"
            aria-pressed={mode === 'night'}
            onClick={() => setMode('night')}
          >
            Night
          </button>
        </div>

        {/* Framed paper-diorama mat cradling the live Kiri canvas */}
        <div className="sb-diorama-frame">
          <div className="sb-diorama-lights" aria-hidden="true">
            <i /><i /><i /><i /><i /><i />
          </div>
          <div className="sb-diorama-inner">
            {children}
          </div>
        </div>

        {overlay}
      </div>
      {rail}
    </section>
  );
}
