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
          <a
            href="https://x.com/AdityaPat_"
            target="_blank"
            rel="noopener noreferrer"
            className="sb-nav-x"
            aria-label="Follow Aditya on X"
          >
            <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
              <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
            </svg>
            <span>Follow</span>
          </a>
          {onCreateClick && ctaLabel && (
            <button type="button" className="sb-nav-cta" onClick={onCreateClick}>
              {ctaLabel} <span aria-hidden="true">&rarr;</span>
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
