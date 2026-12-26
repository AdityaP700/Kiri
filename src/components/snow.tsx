'use client';
import { useEffect, useRef, useState, type RefObject } from 'react';
import { GUST, type Gust } from './loop';

// Snow on the table. All of it is decoration, moved with CSS only, and all of it lies under the box.

/** left, top, size. Places are fixed so nothing jumps when the page wakes up. */
const PHONE = [[300, 24, 20], [352, 128, 14], [22, 462, 18], [28, 690, 20], [200, 700, 14]] as const;
const WIDE = [[380, 70, 18], [620, 40, 26], [1010, 60, 20], [1240, 60, 24], [90, 790, 26], [300, 820, 22], [700, 790, 14], [1060, 790, 18]] as const;
/** left in %, size, seconds from top to bottom, seconds already on its way. */
const FALLING = [[12, 12, 21, 4], [34, 16, 17, 11], [61, 10, 26, 19], [86, 14, 19, 8], [48, 11, 23, 2], [74, 15, 16, 13], [24, 10, 25, 21]] as const;

const Flake = ({ size }: { size: number }) => <svg width={size} height={size} viewBox="-12 -12 24 24"><use href="#flake" /></svg>;

export function Snow({ hero }: { hero: RefObject<HTMLElement | null> }) {
  const lying = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const table = hero.current, flakes = [...lying.current?.children ?? []] as HTMLElement[];
    if (!table) return;
    const moved = flakes.map(() => ({ x: 0, y: 0, at: -1e4, turn: 0 }));
    const blow = ({ x, y, reach, by }: Gust, rest = 0) => {
      const now = performance.now();
      flakes.forEach((el, i) => {
        const r = el.getBoundingClientRect(), dx = r.left + r.width / 2 - x, dy = r.top + r.height / 2 - y, d = Math.hypot(dx, dy) || 1;
        if (!r.width || d > reach || now - moved[i].at < rest) return;
        // Pushed again and again they stay near their place.
        const far = (v: number) => Math.max(-30, Math.min(30, v));
        moved[i] = { ...moved[i], x: far(moved[i].x + dx / d * by), y: far(moved[i].y + dy / d * by), at: now };
        el.style.translate = `${moved[i].x}px ${moved[i].y}px`;
      });
    };
    const quit = new AbortController(), { signal } = quit, calm = matchMedia('(prefers-reduced-motion: reduce)');
    table.addEventListener(GUST, e => blow((e as CustomEvent<Gust>).detail), { signal });
    let waiting = 0;
    table.addEventListener('pointermove', e => {
      if (e.pointerType !== 'mouse' || waiting || calm.matches) return;
      waiting = requestAnimationFrame(() => { waiting = 0; blow({ x: e.clientX, y: e.clientY, reach: 60, by: 14 }, 1000); });
    }, { signal, passive: true });
    flakes.forEach((el, i) => el.addEventListener('click', () => { moved[i].turn += 60; el.style.rotate = `${moved[i].turn}deg`; }, { signal }));
    return () => { quit.abort(); cancelAnimationFrame(waiting); };
  }, [hero]);

  return (
    <div className="snow" aria-hidden="true">
      <svg width="0" height="0"><defs><g id="flake">
        {[0, 60, 120].map(a => <g key={a} transform={`rotate(${a})`}>
          <path d="M-1.3-11.5h2.6v23h-2.6z" /><path d="M0-5.2 4.2-9.4 5.8-7.8 0-2-5.8-7.8-4.2-9.4zM0 5.2 4.2 9.4 5.8 7.8 0 2-5.8 7.8-4.2 9.4z" />
        </g>)}
      </g></defs></svg>
      <div className="falling">
        {FALLING.map(([left, size, time, gone], i) => (
          <span key={i} style={{ left: `${left}%`, animationDuration: `${time}s`, animationDelay: `-${gone}s` }}><Flake size={size} /></span>
        ))}
      </div>
      <div className="lying" ref={lying}>
        {[...PHONE.map(f => ['on-phone', f] as const), ...WIDE.map(f => ['on-wide', f] as const)].map(([where, [left, top, size]], i) => (
          <span key={i} className={where} style={{ left, top }}><i style={{ rotate: `${17 * (i + 1)}deg` }}><Flake size={size} /></i></span>
        ))}
      </div>
    </div>
  );
}

/** Snow along the bottom edge, and someone behind it. */
export function Drift() {
  const [up, setUp] = useState(false), taps = useRef(0), [bare, setBare] = useState(false);
  useEffect(() => {
    if (!up) return;
    const down = setTimeout(() => setUp(false), 2400);
    return () => clearTimeout(down);
  }, [up]);
  return (
    <div className="ground">
      <button type="button" className="snowman" aria-label="Snowman" data-up={up} data-bare={bare} onClick={() => { setUp(true); if (++taps.current >= 3) setBare(true); }}>
        <svg viewBox="0 0 80 112" aria-hidden="true">
          <path className="snow-fill" d="M40 108c-20 0-32-9-32-25 0-11 6-19 14-23-4-4-6-9-6-14 0-13 10-22 24-22s24 9 24 22c0 5-2 10-6 14 8 4 14 12 14 23 0 16-12 25-32 25z" />
          <path className="snow-dark" d="M58 60c8 4 14 12 14 23 0 16-12 25-32 25-6 0-11-1-15-2 22 0 36-9 36-25 0-8-3-14-8-19z" />
          <path className="scarf" d="M18 57c14 7 30 7 44 0l3 8c-5 3-10 4-15 5l4 18-10 2-3-19c-9 0-18-2-26-6z" />
          <g className="coal"><circle cx="33" cy="42" r="3" /><circle cx="49" cy="41" r="3" /><circle cx="40" cy="79" r="3" /><circle cx="40" cy="91" r="3" /></g>
          <path className="carrot" d="M40 46 60 51 40 53z" />
          <path className="coal hat" d="M24 23 22 5l33-3 2 18 9-1 1 6-53 5-1-6z" />
        </svg>
      </button>
      <svg className="drift" viewBox="0 0 1440 120" preserveAspectRatio="none" aria-hidden="true">
        <path className="snow-dark" d="M0 40C180 4 330 22 520 48S900 74 1080 36s280-26 360-6v90H0z" />
        <path className="snow-fill" d="M0 62C200 22 380 44 600 70s420 14 560-10 220-22 280-10v70H0z" />
      </svg>
    </div>
  );
}
