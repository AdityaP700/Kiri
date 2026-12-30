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
    <div className="sb-dock-wrap" role="region" aria-label="Try a travel postcard">
      <div className="sb-dock">
        {POSTCARDS.map(card => {
          const active = photo === 'sample' && !illustrated && boxOpen && sampleId === card.id;
          return (
            <button
              key={card.id}
              type="button"
              className="sb-dock-card"
              aria-pressed={active}
              disabled={disabled}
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
