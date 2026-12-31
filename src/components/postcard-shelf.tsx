'use client';
import { useCallback, useMemo, useRef, useState } from 'react';
import type { SampleId } from '@/engine';
import { shoebox } from './shoebox';
import { useShoebox } from './use-shoebox';

type RegionId = 'featured' | 'north-west' | 'south' | 'east-ne' | 'world';

interface PostcardMeta {
  id: SampleId;
  label: string;
  stamp: string;
  greeting: string;
  region: Exclude<RegionId, 'featured'>;
  featured?: boolean;
}

const REGIONS: readonly { id: RegionId; label: string }[] = [
  { id: 'featured', label: 'Featured' },
  { id: 'north-west', label: 'North & West' },
  { id: 'south', label: 'South' },
  { id: 'east-ne', label: 'East & NE' },
  { id: 'world', label: 'World' },
];

const POSTCARDS: readonly PostcardMeta[] = [
  // Featured mix + World
  { id: 'alps', label: 'Alps', stamp: 'CH', greeting: 'Happy New Year', region: 'world', featured: true },
  { id: 'konark', label: 'Konark', stamp: 'OD', greeting: 'Greetings from Konark', region: 'east-ne', featured: true },
  { id: 'agra', label: 'Agra', stamp: 'UP', greeting: 'Taj Mahal, Agra', region: 'north-west', featured: true },
  { id: 'kashmir', label: 'Kashmir', stamp: 'JK', greeting: 'Dal Lake, Kashmir', region: 'north-west', featured: true },
  { id: 'mumbai', label: 'Mumbai', stamp: 'MH', greeting: 'Greetings from Mumbai', region: 'north-west', featured: true },
  { id: 'kerala', label: 'Kerala', stamp: 'KL', greeting: 'Kerala Backwaters', region: 'south', featured: true },
  { id: 'meghalaya', label: 'Meghalaya', stamp: 'ML', greeting: 'Dawki, Meghalaya', region: 'east-ne', featured: true },
  { id: 'jaipur', label: 'Jaipur', stamp: 'RJ', greeting: 'Greetings from Jaipur', region: 'north-west', featured: true },
  { id: 'fuji', label: 'Mt. Fuji', stamp: 'JP', greeting: 'Views of Mount Fuji', region: 'world', featured: true },

  // North & West India
  { id: 'delhi', label: 'Delhi', stamp: 'DL', greeting: 'Red Fort, Delhi', region: 'north-west' },
  { id: 'varanasi', label: 'Varanasi', stamp: 'UP', greeting: 'Evenings in Varanasi', region: 'north-west' },
  { id: 'mp', label: 'Sanchi, MP', stamp: 'MP', greeting: 'Sanchi, Madhya Pradesh', region: 'north-west' },

  // South India
  { id: 'hyderabad', label: 'Hyderabad', stamp: 'TS', greeting: 'Charminar, Hyderabad', region: 'south' },
  { id: 'chennai', label: 'Tamil Nadu', stamp: 'TN', greeting: 'Shore Temple, Tamil Nadu', region: 'south' },
  { id: 'karnataka', label: 'Karnataka', stamp: 'KA', greeting: 'Hampi, Karnataka', region: 'south' },

  // East & Northeast India
  { id: 'kolkata', label: 'Kolkata', stamp: 'WB', greeting: 'Greetings from Kolkata', region: 'east-ne' },
  { id: 'jharkhand', label: 'Jharkhand', stamp: 'JH', greeting: 'Hundru Falls, Jharkhand', region: 'east-ne' },
  { id: 'guwahati', label: 'Guwahati', stamp: 'AS', greeting: 'Greetings from Guwahati', region: 'east-ne' },
  { id: 'arunachal', label: 'Arunachal', stamp: 'AR', greeting: 'Tawang, Arunachal', region: 'east-ne' },
  { id: 'manipur', label: 'Manipur', stamp: 'MN', greeting: 'Loktak Lake, Manipur', region: 'east-ne' },
  { id: 'mizoram', label: 'Mizoram', stamp: 'MZ', greeting: 'Reiek Hills, Mizoram', region: 'east-ne' },

  // World classics
  { id: 'santorini', label: 'Santorini', stamp: 'GR', greeting: 'Sunsets in Santorini', region: 'world' },
  { id: 'venice', label: 'Venice', stamp: 'IT', greeting: 'Greetings from Venice', region: 'world' },
  { id: 'nyc', label: 'New York', stamp: 'US', greeting: 'Greetings from New York', region: 'world' },
  { id: 'singapore', label: 'Singapore', stamp: 'SG', greeting: 'Greetings from Singapore', region: 'world' },
  { id: 'paris', label: 'Paris', stamp: 'FR', greeting: 'Greetings from Paris', region: 'world' },
  { id: 'kyoto', label: 'Kyoto', stamp: 'JP', greeting: 'Evenings in Kyoto', region: 'world' },
];

const INFLUENCE = 155; // px horizontal radius for Magic UI dock wave magnification

export function PostcardShelf({ disabled }: { disabled?: boolean }) {
  const sampleId = useShoebox(s => s.sampleId);
  const photo = useShoebox(s => s.photo);
  const boxOpen = useShoebox(s => s.box === 'open');
  const illustrated = useShoebox(s => s.illustrated);

  const [region, setRegion] = useState<RegionId>('featured');
  const visible = useMemo(
    () => (region === 'featured' ? POSTCARDS.filter(p => p.featured) : POSTCARDS.filter(p => p.region === region)),
    [region],
  );

  const wrapRef = useRef<HTMLDivElement>(null);
  const dockRef = useRef<HTMLDivElement>(null);
  const itemRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const [scales, setScales] = useState<number[]>([]);
  const [popLeft, setPopLeft] = useState<number>(0);

  const switchRegion = (nextRegion: RegionId) => {
    setRegion(nextRegion);
    setHoverIdx(null);
    setScales([]);
    dockRef.current?.scrollTo({ left: 0, behavior: 'smooth' });
  };

  const onDockMove = useCallback((e: React.MouseEvent<HTMLDivElement>) => {
    if (typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const mx = e.clientX;
    let closestIdx = -1;
    let closestDist = Infinity;
    const next = visible.map((_, i) => {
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
        setPopLeft(Math.max(118, Math.min(wr.width - 118, center)));
      }
    }
  }, [visible]);

  const onDockLeave = useCallback(() => {
    setHoverIdx(null);
    setScales([]);
  }, []);

  const hovered = hoverIdx !== null ? visible[hoverIdx] ?? null : null;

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

      {/* Single unified Postcard Tray: quiet region tabs integrated right into the dock surface */}
      <div className="sb-dock-shelf">
        <div className="sb-region-tabs" role="tablist" aria-label="Postcard regions">
          {REGIONS.map(r => (
            <button
              key={r.id}
              type="button"
              role="tab"
              className="sb-region-pill"
              aria-selected={region === r.id}
              onClick={() => switchRegion(r.id)}
            >
              {r.label}
            </button>
          ))}
        </div>

        <div
          ref={dockRef}
          className="sb-dock"
          onMouseMove={onDockMove}
          onMouseLeave={onDockLeave}
        >
          {visible.map((card, i) => {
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
    </div>
  );
}
