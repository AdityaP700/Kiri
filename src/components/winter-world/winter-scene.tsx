'use client';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useShoebox } from '../use-shoebox';
import { PixelSprite } from './pixel-sprites';

const FLAKES: readonly [number, number, number, number][] = [
  [5, 4, -0.5, 0.7], [12, 6, -2.1, 0.88], [19, 4, -4.4, 0.6], [27, 5, -6.2, 0.8],
  [35, 3, -1.2, 0.55], [44, 5, -5.1, 0.75], [53, 4, -3.0, 0.65], [61, 6, -7.0, 0.85],
  [69, 4, -2.8, 0.6], [76, 5, -0.9, 0.8], [83, 3, -4.9, 0.55], [90, 6, -6.6, 0.88],
  [95, 4, -1.8, 0.7], [48, 3, -3.9, 0.5],
];

const CONFETTI_COLORS = ['#B94735', '#E7AD62', '#496A54', '#D9CBE1', '#87372F'];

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

  // Pause decorative loops when plate is off-screen or tab is hidden (never during active cut).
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
          <div className="sb-world-bg" />
          <div className="sb-moon" />
          <div className="sb-stars">
            <span className="sb-star-px" />
            <span className="sb-star-px" />
            <span className="sb-star-px" />
            <span className="sb-star-px" />
            <span className="sb-star-px" />
          </div>

          <svg className="sb-mountains" viewBox="0 0 1208 190" preserveAspectRatio="none">
            <polygon points="0,190 0,95 95,45 198,108 334,38 468,112 604,55 750,104 896,34 1052,96 1208,48 1208,190" fill="#E6DAEE" />
            <polygon points="0,190 0,130 146,86 282,132 438,90 614,136 802,84 978,126 1144,82 1208,102 1208,190" fill="#D9CBE1" opacity="0.68" />
          </svg>

          <div className="sb-santa"><PixelSprite name="santaSleigh" /></div>
          <div className="sb-smoke"><span /><span /><span /></div>

          <div className="sb-prop sb-pine-l1"><PixelSprite name="pineTall" /></div>
          <div className="sb-prop sb-pine-l2"><PixelSprite name="pineSmall" /></div>
          <div className="sb-prop sb-cabin"><PixelSprite name="cabin" /></div>
          <div className="sb-prop sb-lamp"><PixelSprite name="lamp" /></div>
          <div className="sb-prop sb-fox"><PixelSprite name="fox" /></div>
          <div className="sb-prop sb-snowman"><PixelSprite name="snowman" /></div>
          <div className="sb-prop sb-gift"><PixelSprite name="gift" /></div>
          <div className="sb-prop sb-signpost"><PixelSprite name="signpost" /></div>
          <div className="sb-prop sb-pine-r2"><PixelSprite name="pineSmall" /></div>
          <div className="sb-prop sb-pine-r1"><PixelSprite name="pineTall" /></div>
          <div className="sb-snow-ground" />
        </div>

        {/* Framed paper-diorama mat cradling the live Shoebox canvas */}
        <div className="sb-diorama-frame">
          <div className="sb-diorama-lights" aria-hidden="true">
            <i /><i /><i /><i /><i /><i />
          </div>
          <div className="sb-diorama-inner">
            {children}
          </div>
        </div>

        {/* Snowfall stays crisp and active even while the backdrop dims during a cut */}
        <div className="sb-snowfall" aria-hidden="true">
          {FLAKES.map(([left, sz, delay, op], i) => (
            <span
              key={i}
              className="sb-flake"
              style={{ left: `${left}%`, width: `${sz}px`, height: `${sz}px`, animationDelay: `${delay}s`, opacity: op }}
            />
          ))}
        </div>

        <div className="sb-confetti" aria-hidden="true">
          {Array.from({ length: 12 }, (_, i) => (
            <span
              key={i}
              className="sb-conf"
              style={{
                left: `${8 + i * 7.8}%`,
                background: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
                animationDelay: `${-(i * 0.67).toFixed(2)}s`,
              }}
            />
          ))}
        </div>

        {overlay}
      </div>

      {/* 36px mono rail flush inside the plate's bottom edge */}
      {rail ?? (
        <div className="sb-plate-rail" aria-label="Keepsake properties">
          <span className="sb-rail-items">
            <span>ON-DEVICE</span>
            <i className="sb-rail-dot" aria-hidden="true" />
            <span>8S LOOP</span>
            <i className="sb-rail-dot" aria-hidden="true" />
            <span>FREE</span>
          </span>
        </div>
      )}
    </section>
  );
}
