'use client';
import { PixelSprite } from './winter-world/pixel-sprites';

export function Nav({
  onCreateClick,
  ctaLabel,
}: {
  onCreateClick?: () => void;
  ctaLabel?: string;
}) {
  return (
    <header className="sb-nav-wrap">
      <div className="sb-nav">
        <a href="#top" className="sb-brand">
          <PixelSprite name="logoBox" />
          <span>shoebox</span>
        </a>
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
    </header>
  );
}
