'use client';
import { useCallback, useRef, useState } from 'react';
import type { SampleId } from '@/engine';
import { shoebox } from './shoebox';
import { useShoebox } from './use-shoebox';

interface PostcardMeta {
  id: SampleId;
  label: string;
  stamp: string;
  greeting: string;
}

const POSTCARDS: readonly PostcardMeta[] = [
  { id: 'alps', label: 'Alps', stamp: 'CH', greeting: 'Happy New Year' },
  { id: 'fuji', label: 'Mt. Fuji', stamp: 'JP', greeting: 'Views of Mount Fuji' },
  { id: 'santorini', label: 'Santorini', stamp: 'GR', greeting: 'Sunsets in Santorini' },
  { id: 'venice', label: 'Venice', stamp: 'IT', greeting: 'Greetings from Venice' },
  { id: 'jaipur', label: 'Jaipur', stamp: 'IN', greeting: 'Greetings from Jaipur' },
  { id: 'nyc', label: 'New York', stamp: 'US', greeting: 'Greetings from New York' },
  { id: 'singapore', label: 'Singapore', stamp: 'SG', greeting: 'Greetings from Singapore' },
  { id: 'paris', label: 'Paris', stamp: 'FR', greeting: 'Greetings from Paris' },
  { id: 'kyoto', label: 'Kyoto', stamp: 'JP', greeting: 'Evenings in Kyoto' },
];

const INFLUENCE = 155; // px horizontal radius for Magic UI dock wave magnification

export function PostcardShelf({ disabled }: { disabled?: boolean }) {
  const sampleId = useShoebox(s => s.sampleId);
  const photo = useShoebox(s => s.photo);
  const boxOpen = useShoebox(s => s.box === 'open');
  const illustrated = useShoebox(s => s.illustrated);

  const wrapRef = useRef<HTMLDivElement>(null);
  const itemRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const [scales, setScales] = useState<number[]>(() => POSTCARDS.map(() => 1));
  const [popLeft, setPopLeft] = useState<number>(0);

  const onDockMove = useCallback((e: React.MouseEvent<HTMLDivElement>) => {
    if (typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const mx = e.clientX;
    let closestIdx = -1;
    let closestDist = Infinity;
    const next = POSTCARDS.map((_, i) => {
      const el = itemRefs.current[i];
      if (!el) return 1;
      const r = el.getBoundingClientRect();
      const cx = r.left + r.width / 2;
      const d = Math.abs(mx - cx);
      if (d < closestDist) { closestDist = d; closestIdx = i; }
      if (d >= INFLUENCE) return 1;
      const t = Math.cos((d / INFLUENCE) * (Math.PI / 2));
      return 1 + t * t * 0.22;
    });
    setScales(next);
    if (closestIdx >= 0 && closestDist < 72) {
      setHoverIdx(closestIdx);
      const wrap = wrapRef.current;
      const el = itemRefs.current[closestIdx];
      if (wrap && el) {
        const wr = wrap.getBoundingClientRect();
        const er = el.getBoundingClientRect();
        const center = er.left + er.width / 2 - wr.left;
        // Clamp popup cleanly inside dock wrapper bounds
        setPopLeft(Math.max(118, Math.min(wr.width - 118, center)));
      }
    }
  }, []);

  const onDockLeave = useCallback(() => {
    setHoverIdx(null);
    setScales(POSTCARDS.map(() => 1));
  }, []);

  const hovered = hoverIdx !== null ? POSTCARDS[hoverIdx] : null;

  return (
    <div ref={wrapRef} className="sb-dock-wrap" role="region" aria-label="Try a travel postcard">
      {/* Floating Pop-Up Postcard Preview above hovered dock item (desktop pointer: fine) */}
      <div
        className={`sb-dock-popover ${hovered ? 'is-open' : ''}`}
        style={{ left: `${popLeft}px` }}
        aria-hidden="true"
      >
        {hovered && (
          <>
            <div className="sb-dock-pop-img">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={`/samples/${hovered.id}.jpg`} alt="" decoding="async" />
              <span className="sb-dock-code">{hovered.stamp}</span>
            </div>
            <div className="sb-dock-pop-meta">
              <p className="sb-dock-pop-title">{hovered.greeting}</p>
              <span className="sb-dock-pop-hint">Click to fold keepsake</span>
            </div>
          </>
        )}
      </div>

      <div
        className="sb-dock"
        onMouseMove={onDockMove}
        onMouseLeave={onDockLeave}
      >
        {POSTCARDS.map((card, i) => {
          const active = photo === 'sample' && !illustrated && boxOpen && sampleId === card.id;
          const sc = scales[i] ?? 1;
          const lift = -Math.round((sc - 1) * 44);
          return (
            <button
              key={card.id}
              ref={el => { itemRefs.current[i] = el; }}
              type="button"
              className="sb-dock-card"
              aria-pressed={active}
              disabled={disabled}
              style={{
                transform: sc > 1.001 ? `translateY(${lift}px) scale(${sc.toFixed(3)})` : undefined,
                zIndex: hoverIdx === i ? 6 : sc > 1.04 ? 4 : undefined,
              }}
              onClick={() => void shoebox.openSample(card.id)}
            >
              <span className="sb-dock-thumb">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={`/samples/${card.id}.jpg`} alt="" loading="lazy" decoding="async" />
                <span className="sb-dock-code" aria-hidden="true">{card.stamp}</span>
              </span>
              <span className="sb-dock-label">{card.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
