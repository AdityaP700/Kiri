'use client';

export interface SponsorItem {
  id: string;
  name: string;
  tagline: string;
  href: string;
  badgeText?: string;
}

/**
 * Add active sponsors here. Empty slots automatically render as dashed "+"
 * open sponsor cards matching the 3-slot sidebar layout.
 */
const SPONSORS: readonly SponsorItem[] = [];
const TOTAL_SLOTS = 3;
const ADVERTISE_HREF = 'https://github.com/AdityaP700/Kiri';

export function SponsorsRail() {
  const openCount = Math.max(0, TOTAL_SLOTS - SPONSORS.length);

  return (
    <aside className="sb-sponsors" aria-label="Sponsors">
      <p className="sb-sponsors-head">SPONSORS</p>
      <div className="sb-sponsors-list">
        {SPONSORS.map(sp => (
          <a
            key={sp.id}
            href={sp.href}
            target="_blank"
            rel="noopener noreferrer sponsored"
            className="sb-sponsor-card"
          >
            {sp.badgeText && <span className="sb-sponsor-badge" aria-hidden="true">{sp.badgeText}</span>}
            <span className="sb-sponsor-name">
              {sp.name} <span className="sb-sponsor-arrow" aria-hidden="true">&#8599;</span>
            </span>
            <span className="sb-sponsor-tag">{sp.tagline}</span>
          </a>
        ))}
        {Array.from({ length: openCount }, (_, i) => (
          <a
            key={`open-${i}`}
            href={ADVERTISE_HREF}
            target="_blank"
            rel="noopener noreferrer"
            className="sb-sponsor-slot"
            aria-label="Open sponsor slot, advertise here"
            title="Sponsor Kiri"
          >
            <span className="sb-sponsor-plus" aria-hidden="true">+</span>
          </a>
        ))}
      </div>
      <a
        href={ADVERTISE_HREF}
        target="_blank"
        rel="noopener noreferrer"
        className="sb-sponsors-cta"
      >
        Advertise here <span aria-hidden="true">&#8599;</span>
      </a>
    </aside>
  );
}
