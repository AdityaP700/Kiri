'use client';
import { PixelSprite } from './winter-world/pixel-sprites';

export function Nav({ onCreateClick }: { onCreateClick: () => void }) {
  return (
    <header className="sb-nav">
      <a href="#top" className="sb-brand">
        <PixelSprite name="logoBox" />
        <span>shoebox</span>
      </a>
      <nav aria-label="Primary">
        <ul className="sb-nav-links">
          <li><a href="#how-it-works">How it works</a></li>
          <li><a href="#templates">Templates</a></li>
          <li><a href="#privacy-promise">Our promise</a></li>
        </ul>
      </nav>
      <div className="sb-nav-right">
        <button type="button" className="sb-nav-cta" onClick={onCreateClick}>
          Create yours <span aria-hidden="true">&rarr;</span>
        </button>
      </div>
    </header>
  );
}
