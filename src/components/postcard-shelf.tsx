'use client';
import type { SampleId } from '@/engine';
import { shoebox } from './shoebox';
import { useShoebox } from './use-shoebox';

const POSTCARDS: readonly { id: SampleId; label: string; stamp: string }[] = [
  { id: 'alps', label: 'Alps', stamp: 'CH' },
  { id: 'fuji', label: 'Mt. Fuji', stamp: 'JP' },
  { id: 'santorini', label: 'Santorini', stamp: 'GR' },
  { id: 'venice', label: 'Venice', stamp: 'IT' },
  { id: 'jaipur', label: 'Jaipur', stamp: 'IN' },
  { id: 'nyc', label: 'New York', stamp: 'US' },
  { id: 'singapore', label: 'Singapore', stamp: 'SG' },
  { id: 'paris', label: 'Paris', stamp: 'FR' },
  { id: 'kyoto', label: 'Kyoto', stamp: 'JP' },
];

export function PostcardShelf({ disabled }: { disabled?: boolean }) {
  const sampleId = useShoebox(s => s.sampleId);
  const photo = useShoebox(s => s.photo);
  const boxOpen = useShoebox(s => s.box === 'open');
  const illustrated = useShoebox(s => s.illustrated);

  return (
    <div className="sb-stamp-shelf" role="region" aria-label="Try a travel postcard">
      <span className="sb-stamp-kicker">Try a postcard</span>
      <div className="sb-stamp-row">
        {POSTCARDS.map((card, idx) => {
          const active = photo === 'sample' && !illustrated && boxOpen && sampleId === card.id;
          return (
            <button
              key={card.id}
              type="button"
              className={`sb-stamp sb-stamp-t${idx % 5}`}
              aria-pressed={active}
              disabled={disabled}
              onClick={() => void shoebox.openSample(card.id)}
            >
              <span className="sb-stamp-photo">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={`/samples/${card.id}.jpg`} alt="" loading="lazy" decoding="async" />
                <span className="sb-stamp-code" aria-hidden="true">{card.stamp}</span>
              </span>
              <span className="sb-stamp-label">{card.label}</span>
            </button>
          );
        })}
        <button
          type="button"
          className="sb-stamp sb-stamp-surprise"
          disabled={disabled}
          onClick={() => void shoebox.surpriseMe()}
        >
          <span className="sb-stamp-photo sb-stamp-surprise-face" aria-hidden="true">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9L12 3z" />
              <path d="M19 17l.9 2.1L22 20l-2.1.9L19 23l-.9-2.1L16 20l2.1-.9L19 17z" />
            </svg>
          </span>
          <span className="sb-stamp-label">Surprise me</span>
        </button>
      </div>
    </div>
  );
}
