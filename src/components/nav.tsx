'use client';
import { PixelSprite } from './winter-world/pixel-sprites';

export function Nav({
  onCreateClick,
  ctaLabel,
  skyMode,
  onToggleSky,
}: {
  onCreateClick?: () => void;
  ctaLabel?: string;
  skyMode: 'day' | 'night';
  onToggleSky: (next: 'day' | 'night') => void;
}) {
  return (
    <header className="sb-nav-wrap">
      <div className="sb-nav">
        <a href="#top" className="sb-brand">
          <PixelSprite name="logoBox" />
          <span>kiri</span>
        </a>
        <div className="sb-nav-right">
          <div className="sb-nav-sky-pill" role="group" aria-label="Scene time of day">
            <button
              type="button"
              className="sb-mode-seg"
              aria-pressed={skyMode === 'day'}
              onClick={() => onToggleSky('day')}
            >
              Day
            </button>
            <button
              type="button"
              className="sb-mode-seg"
              aria-pressed={skyMode === 'night'}
              onClick={() => onToggleSky('night')}
            >
              Night
            </button>
          </div>
          {onCreateClick && ctaLabel ? (
            <button type="button" className="sb-nav-cta" onClick={onCreateClick}>
              {ctaLabel} <span aria-hidden="true">&rarr;</span>
            </button>
          ) : (
            <span className="sb-nav-trust" aria-label="Runs locally on your device">
              <span className="sb-trust-dot" aria-hidden="true" />
              Stays on your device
            </span>
          )}
        </div>
      </div>
    </header>
  );
}
