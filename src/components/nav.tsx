'use client';
import { PixelSprite } from './winter-world/pixel-sprites';

export function Nav({
  onCreateClick,
  ctaLabel = 'Create yours',
}: {
  onCreateClick: () => void;
  ctaLabel?: string;
}) {
  return (
    <header className="sb-nav">
      <a href="#top" className="sb-brand">
        <PixelSprite name="logoBox" />
        <span>shoebox</span>
      </a>
      <button type="button" className="sb-nav-cta" onClick={onCreateClick}>
        {ctaLabel} <span aria-hidden="true">&rarr;</span>
      </button>
    </header>
  );
}
