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

export function WinterScene({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLElement>(null);
  const effects = useShoebox(s => s.effects);
  const [paused, setPaused] = useState(false);

  // Pause decorative loops when scene is scrolled out of viewport or tab is hidden.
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
      className="sb-world"
      aria-label="Interactive pixel-art winter world"
      data-paused={paused ? 'true' : undefined}
      data-fx-snowfall={effects.snowfall ? 'on' : 'off'}
      data-fx-lights={effects.lights ? 'on' : 'off'}
      data-fx-santa={effects.santa ? 'on' : 'off'}
      data-fx-starlight={effects.starlight ? 'on' : 'off'}
      data-fx-confetti={effects.confetti ? 'on' : 'off'}
    >
      <div className="sb-world-bg" aria-hidden="true" />
      <div className="sb-moon" aria-hidden="true" />
      <div className="sb-stars" aria-hidden="true">
        <span className="sb-star-px" />
        <span className="sb-star-px" />
        <span className="sb-star-px" />
        <span className="sb-star-px" />
        <span className="sb-star-px" />
      </div>

      {/* Layered snowy lavender mountains */}
      <svg className="sb-mountains" viewBox="0 0 1160 190" preserveAspectRatio="none" aria-hidden="true">
        <polygon points="0,190 0,95 90,45 190,108 320,38 450,112 580,55 720,104 860,34 1010,96 1160,48 1160,190" fill="#E6DAEE" />
        <polygon points="0,190 0,130 140,86 270,132 420,90 590,136 770,84 940,126 1100,82 1160,102 1160,190" fill="#D9CBE1" opacity="0.68" />
      </svg>

      {/* Santa's occasional 8-second sleigh journey */}
      <div className="sb-santa" aria-hidden="true">
        <PixelSprite name="santaSleigh" />
      </div>

      {/* Chimney smoke */}
      <div className="sb-smoke" aria-hidden="true">
        <span /><span /><span />
      </div>

      {/* Handcrafted pixel-art scenery */}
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
      <div className="sb-snow-ground" aria-hidden="true" />

      {/* Borrowed from Direction 2: Framed Paper-Diorama Stage cradling the live Shoebox engine canvas */}
      <div className="sb-diorama-frame">
        <div className="sb-diorama-lights" aria-hidden="true">
          <i /><i /><i /><i /><i /><i />
        </div>
        <div className="sb-diorama-inner">
          {children}
        </div>
      </div>

      {/* Lightweight 8-second CSS snowfall */}
      <div className="sb-snowfall" aria-hidden="true">
        {FLAKES.map(([left, sz, delay, op], i) => (
          <span
            key={i}
            className="sb-flake"
            style={{ left: `${left}%`, width: `${sz}px`, height: `${sz}px`, animationDelay: `${delay}s`, opacity: op }}
          />
        ))}
      </div>

      {/* Celebratory 8-second CSS confetti (when toggled on) */}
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
    </section>
  );
}
