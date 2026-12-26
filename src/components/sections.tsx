'use client';
import { looks } from '@/engine';
import { shoebox } from './shoebox';
import { PixelSprite, type SpriteName } from './winter-world/pixel-sprites';

const THEME_COPY: Readonly<Record<string, { label: string; blurb: string; sprite: SpriteName }>> = {
  xmas: { label: 'Christmas', blurb: 'Pine trees, snow, and warm string lights.', sprite: 'pineTall' },
  newyear: { label: 'New Year', blurb: 'Fireworks, confetti, and marigold paper.', sprite: 'iconConfetti' },
  birthday: { label: 'Birthday', blurb: 'Accordion fold, lanterns, and celebration.', sprite: 'gift' },
  letter: { label: 'Anniversary & Love', blurb: 'Envelope fold with stars and tulips.', sprite: 'iconStar' },
  winter: { label: 'Winter Keepsake', blurb: 'Snowman, pine, and a glowing cottage mood.', sprite: 'snowman' },
  moon: { label: 'Just Because', blurb: 'Quiet lotus fold under moonlight & clouds.', sprite: 'fox' },
};

const FEATURED_IDS = ['xmas', 'newyear', 'birthday', 'letter', 'winter', 'moon'] as const;

export function LandingSections({ onStartCreate }: { onStartCreate: () => void }) {
  const selectTheme = (id: string) => {
    void shoebox.applyReadyBox(id);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="sb-sections">
      {/* Section A — How it works (DROP -> MAKE -> SEND) */}
      <section id="how-it-works" className="sb-sec" data-testid="how" aria-labelledby="how-heading">
        <div className="sb-sec-head">
          <p className="sb-kicker">How it works</p>
          <h2 id="how-heading">Three quiet steps from photo to keepsake.</h2>
        </div>

        <ol className="sb-steps">
          <li className="sb-step">
            <span className="sb-step-num" aria-hidden="true">01</span>
            <div className="sb-step-art"><PixelSprite name="cabin" /></div>
            <p className="sb-step-tag">DROP</p>
            <h3>Bring a favourite photo</h3>
            <p>Drop, paste, or choose any picture from your device. We cut it into paper layers and pixel art locally.</p>
          </li>
          <li className="sb-step">
            <span className="sb-step-num" aria-hidden="true">02</span>
            <div className="sb-step-art"><PixelSprite name="logoBox" /></div>
            <p className="sb-step-tag">MAKE</p>
            <h3>Pick the mood &amp; fold</h3>
            <p>Switch pixel styles, choose the paper fold, toggle gentle snow or warm lights, and write a note on the ribbon.</p>
          </li>
          <li className="sb-step">
            <span className="sb-step-num" aria-hidden="true">03</span>
            <div className="sb-step-art"><PixelSprite name="gift" /></div>
            <p className="sb-step-tag">SEND</p>
            <h3>Share an 8-second loop</h3>
            <p>Export a seamless 8-second keepsake video or crisp still image right from your browser — ready for any chat.</p>
          </li>
        </ol>
      </section>

      {/* Section B — Explore little worlds (real looks.ready presets) */}
      <section id="templates" className="sb-sec" data-testid="shelf" aria-labelledby="templates-heading">
        <div className="sb-sec-head">
          <p className="sb-kicker">Explore little worlds</p>
          <h2 id="templates-heading">Ready-made folds for every moment.</h2>
          <p className="sb-sec-sub">Pick a theme to try it live in the box above. If you already added a photo, it stays.</p>
        </div>

        <div className="sb-themes">
          {FEATURED_IDS.map(id => {
            const ready = looks.ready.find(r => r.id === id);
            const meta = THEME_COPY[id];
            if (!ready || !meta) return null;
            return (
              <button
                key={id}
                type="button"
                className="sb-theme-card"
                onClick={() => selectTheme(id)}
              >
                <span className="sb-theme-swatch" data-hue={ready.style.hue} aria-hidden="true">
                  <PixelSprite name={meta.sprite} />
                </span>
                <span className="sb-theme-body">
                  <span className="sb-theme-name">{meta.label}</span>
                  <span className="sb-theme-blurb">{meta.blurb}</span>
                  <span className="sb-theme-meta">
                    {looks.folds[ready.style.fold]} &middot; {looks.hues[ready.style.hue].name}
                  </span>
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Section C — Privacy promise */}
      <section id="privacy-promise" className="sb-sec sb-privacy-sec" data-testid="privacy" aria-labelledby="privacy-heading">
        <div className="sb-privacy-card">
          <div className="sb-privacy-art" aria-hidden="true">
            <PixelSprite name="snowman" />
          </div>
          <div className="sb-privacy-copy">
            <p className="sb-kicker">Our promise</p>
            <h2 id="privacy-heading">Your photo never leaves this device.</h2>
            <ul className="sb-privacy-list">
              <li><strong>No image upload:</strong> cutting, pixel-art conversion, and video recording all run locally in your browser.</li>
              <li><strong>No remote processing:</strong> strict Content-Security-Policy headers block outbound connections to other sites.</li>
              <li><strong>No stored photos:</strong> reloading clears your photo from memory. Only your fold, colours, and ribbon message are saved locally in <code>localStorage</code>.</li>
            </ul>
          </div>
        </div>
      </section>

      {/* Section D — Final CTA */}
      <section className="sb-sec sb-final-cta" data-testid="last-fold" aria-labelledby="cta-heading">
        <div className="sb-cta-inner">
          <div className="sb-cta-art" aria-hidden="true"><PixelSprite name="fox" /></div>
          <h2 id="cta-heading">Some moments deserve a little more than a photo.</h2>
          <button type="button" className="sb-btn-primary sb-btn-lg" onClick={onStartCreate}>
            Create your keepsake
          </button>
        </div>
      </section>

      {/* Minimal Footer */}
      <footer className="sb-footer">
        <div className="sb-footer-inner">
          <p className="sb-footer-brand">
            <PixelSprite name="logoBox" />
            <span><strong>shoebox</strong> &mdash; A little world, made from your memories.</span>
          </p>
          <p className="sb-footer-meta">
            Static, local-first web app &middot; Sample photos: Getty Open Content &amp; Rachel Michetti (CC0).
          </p>
        </div>
      </footer>
    </div>
  );
}
