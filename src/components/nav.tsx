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
    <header className="sb-nav">
      <a href="#top" className="sb-brand">
        <PixelSprite name="logoBox" />
        <span>shoebox</span>
      </a>
      <span className="sb-postmark" aria-hidden="true">
        <span className="sb-postmark-ring">PAR AVION</span>
        <span className="sb-postmark-waves" />
        <span className="sb-postmark-meta">ON-DEVICE &middot; 8S LOOP</span>
      </span>
      {onCreateClick && ctaLabel ? (
        <button type="button" className="sb-nav-cta" onClick={onCreateClick}>
          {ctaLabel} <span aria-hidden="true">&rarr;</span>
        </button>
      ) : (
        <span className="sb-nav-spacer" aria-hidden="true" />
      )}
    </header>
  );
}
