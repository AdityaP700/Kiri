'use client';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { PIXEL_PRESET_LIST, type PixelPresetId } from '@/engine';
import { Flight } from './flight';
import { MakingTray } from './making-tray';
import { Nav } from './nav';
import { Note } from './note';
import { PaperBox } from './paper-box';
import { Working } from './scissors-line';
import { LandingSections } from './sections';
import { SendCard } from './send-card';
import { shoebox } from './shoebox';
import { layoutOf, stateOf, type EffectKey } from './store';
import { usePhotoIn } from './use-photo-in';
import { useShoebox } from './use-shoebox';
import { PixelSprite, type SpriteName } from './winter-world/pixel-sprites';
import { WinterScene } from './winter-world/winter-scene';

const EFFECT_ITEMS: readonly { key: EffectKey; label: string; icon: SpriteName }[] = [
  { key: 'snowfall', label: 'Snowfall', icon: 'iconSnow' },
  { key: 'lights', label: 'Lights', icon: 'iconLights' },
  { key: 'santa', label: 'Santa', icon: 'iconSanta' },
  { key: 'starlight', label: 'Starlight', icon: 'iconStar' },
  { key: 'confetti', label: 'Confetti', icon: 'iconConfetti' },
];

/** The whole page's <main>, because its state is the state of the box. */
export function Shoebox({ children }: { children?: ReactNode }) {
  const hero = useRef<HTMLElement>(null);
  const dropZoneRef = useRef<HTMLDivElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const cameraInput = useRef<HTMLInputElement>(null);

  const state = useShoebox(stateOf);
  const layout = useShoebox(layoutOf);
  const photo = useShoebox(s => s.photo);
  const hue = useShoebox(s => s.design.hue);
  const problem = useShoebox(s => s.problem);
  const working = useShoebox(s => !!s.job);
  const opened = useShoebox(s => s.opened);
  const over = useShoebox(s => s.over);
  const helper = useShoebox(s => s.helper);
  const news = useShoebox(s => s.news);
  const effects = useShoebox(s => s.effects);
  const pixelPreset = useShoebox(s => s.pixelPreset);
  const pixelizing = useShoebox(s => s.pixelizing);
  const illustrated = useShoebox(s => s.illustrated);
  const thumb = useShoebox(s => s.thumb);

  const [from, setFrom] = useState<DOMRect | null>(null);
  const [effectsOpen, setEffectsOpen] = useState(false);
  const [trayForcedOpen, setTrayForcedOpen] = useState(false);

  const remember = useCallback(() => {
    const r = dropZoneRef.current?.getBoundingClientRect();
    setFrom(r && r.width ? r : null);
  }, []);

  const give = useCallback((file: Blob) => {
    remember();
    void shoebox.give(file);
  }, [remember]);

  const retry = useCallback(() => {
    remember();
    shoebox.retry();
  }, [remember]);

  const choose = useCallback(() => fileInput.current?.click(), []);

  const scrollToCreate = useCallback(() => {
    dropZoneRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    dropZoneRef.current?.focus({ preventScroll: true });
  }, []);

  usePhotoIn(give);
  useEffect(() => { document.documentElement.dataset.hue = hue; }, [hue]);

  const takeFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) give(file);
    e.target.value = '';
  };

  const activeEffectNames = EFFECT_ITEMS.filter(item => effects[item.key]).map(item => item.label);
  const showStudio = (photo === 'mine' && opened) || illustrated || trayForcedOpen;
  const isConverted = pixelPreset !== 'original';

  return (
    <main id="top" data-testid="shoebox" data-state={state} data-photo={photo}>
      <Nav onCreateClick={scrollToCreate} />

      <section
        className="sb-hero"
        ref={hero}
        data-layout={layout}
        data-over={over || undefined}
        aria-label="Make your keepsake box"
      >
        {/* Editorial Centered Headline */}
        <div className="sb-hero-head">
          <p className="sb-eyebrow">
            <span className="sb-spark" aria-hidden="true">&#10022;</span>
            A little world of your own
            <span className="sb-spark" aria-hidden="true">&#10022;</span>
          </p>
          <h1>
            Turn a photo into<br />
            a little <em>paper world.</em>
          </h1>
          <p className="sb-subhead">Drop a photo. We&rsquo;ll fold it into a keepsake.</p>
        </div>

        {/* Living 2D Pixel-Art Winter World + Framed Paper-Diorama Photo Stage */}
        <WinterScene>
          <PaperBox hero={hero} />
        </WinterScene>

        {/* Immediate Original vs. Pixel-Art Toggle + 5 Presets (The Magic Moment) */}
        <div className="sb-pixel-bar" role="region" aria-label="Pixel-art photo style">
          <div className="sb-pixel-toggle" role="group" aria-label="Compare original and pixel art">
            <button
              type="button"
              className="sb-seg-btn"
              aria-pressed={!isConverted}
              data-testid="pixel-original"
              onClick={() => void shoebox.setPixelPreset('original')}
            >
              Original
            </button>
            <button
              type="button"
              className="sb-seg-btn"
              aria-pressed={isConverted}
              data-testid="pixel-converted"
              onClick={() => void shoebox.setPixelPreset(isConverted ? pixelPreset : 'storybook')}
            >
              Pixel Art
            </button>
          </div>

          <div className="sb-preset-pills" role="group" aria-label="Pixel-art presets">
            {PIXEL_PRESET_LIST.map(p => (
              <button
                key={p.id}
                type="button"
                className="sb-preset-pill"
                aria-pressed={pixelPreset === p.id}
                data-testid={`pixel-${p.id}`}
                title={p.tagline}
                onClick={() => void shoebox.setPixelPreset(p.id as PixelPresetId)}
              >
                {p.name}
              </button>
            ))}
          </div>
          {pixelizing && <span className="sb-muted sb-pix-busy" aria-live="polite">Converting&hellip;</span>}
        </div>

        {/* Unified Controls Surface (Direction 1 warmth + Direction 2 structured cohesion) */}
        <div className="sb-controls">
          {working ? (
            <div className="sb-status-card">
              <Working />
            </div>
          ) : problem ? (
            <div className="sb-status-card">
              <Note kind={problem} onChoose={choose} onRetry={retry} />
            </div>
          ) : (
            <>
              <div
                ref={dropZoneRef}
                id="dropzone"
                role="button"
                tabIndex={0}
                className={`sb-dropzone ${over ? 'is-over' : ''}`}
                aria-label="Drop your photo here or press Enter to choose a photo"
                onClick={e => { if (!(e.target as Element).closest('button, input')) choose(); }}
                onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); choose(); } }}
              >
                {thumb ? (
                  <div className="sb-drop-thumb">
                    {/* Local in-memory preview thumbnail only */}
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={thumb} alt="Your selected photo" />
                  </div>
                ) : (
                  <span className="sb-drop-icon" aria-hidden="true">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                      <polyline points="17 8 12 3 7 8" />
                      <line x1="12" y1="3" x2="12" y2="15" />
                    </svg>
                  </span>
                )}
                <span className="sb-drop-title">
                  {over ? 'Let go anywhere' : photo === 'mine' ? 'Drop another photo here' : 'Drop your photo here'}
                </span>
                <span className="sb-drop-sub">or choose a photo</span>
                {photo === 'mine' && !opened && (
                  <span className="sb-ready-pill">It is ready &mdash; pull the star seal above to open!</span>
                )}
                <button
                  type="button"
                  className="sb-camera-link"
                  onClick={e => { e.stopPropagation(); cameraInput.current?.click(); }}
                >
                  Use camera
                </button>
              </div>

              <div className="sb-or" aria-hidden="true">Or try something different</div>

              <div className="sb-paths">
                <button type="button" className="sb-path-btn sb-path-surprise" onClick={() => void shoebox.surpriseMe()}>
                  <span className="sb-path-ico" aria-hidden="true"><PixelSprite name="gift" /></span>
                  <span>
                    <span className="sb-path-title">Surprise me!</span>
                    <span className="sb-path-desc">Try a bundled sample photo &amp; atmosphere.</span>
                  </span>
                </button>
                <button type="button" className="sb-path-btn sb-path-nophoto" onClick={() => shoebox.startWithoutPhoto()}>
                  <span className="sb-path-ico" aria-hidden="true">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <rect x="3" y="3" width="18" height="18" rx="2" />
                      <circle cx="8.5" cy="8.5" r="1.5" />
                      <path d="m21 15-5-5L5 21" />
                    </svg>
                  </span>
                  <span>
                    <span className="sb-path-title">Start without a photo</span>
                    <span className="sb-path-desc">Create an illustrated keepsake &amp; message.</span>
                  </span>
                </button>
              </div>
            </>
          )}

          {/* Hidden native file pickers (always mounted for tests & keyboard/mobile access) */}
          <input ref={fileInput} hidden type="file" accept="image/*,.heic,.heif" data-testid="photo-input" aria-label="Choose a photo" onChange={takeFile} />
          <input ref={cameraInput} hidden type="file" accept="image/*" capture="environment" data-testid="camera-input" aria-label="Take a photo" onChange={takeFile} />

          {/* Collapsible Effect Presets Bar */}
          <div className="sb-effects-box">
            <button
              type="button"
              className="sb-effects-head"
              aria-expanded={effectsOpen}
              aria-controls="sb-effects-panel"
              onClick={() => setEffectsOpen(v => !v)}
            >
              <span className="sb-effects-head-l">
                <span className="sb-effects-label">Effects</span>
                <span className="sb-effects-summary">
                  {activeEffectNames.length ? activeEffectNames.join(' · ') : 'None active'}
                </span>
              </span>
              <svg className="sb-effects-chev" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <polyline points="6 9 12 15 18 9" />
              </svg>
            </button>
            <div className="sb-effects-panel" id="sb-effects-panel" hidden={!effectsOpen}>
              {EFFECT_ITEMS.map(item => (
                <button
                  key={item.key}
                  type="button"
                  className="sb-fx-chip"
                  aria-pressed={effects[item.key]}
                  onClick={() => shoebox.toggleEffect(item.key)}
                >
                  <PixelSprite name={item.icon} />
                  <span>{item.label}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Privacy Reassurance + Optional Customize Studio Toggle */}
          <div className="sb-promise-row">
            <p className="sb-privacy-line">
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <rect x="3" y="11" width="18" height="11" rx="2" />
                <path d="M7 11V7a5 5 0 0 1 10 0v4" />
              </svg>
              Your photo stays on this device.
              {!helper && <span className="sb-helper-note"> First photo fetches local cutter (41 MB).</span>}
            </p>
            {!showStudio && (
              <button type="button" className="sb-customize-link" onClick={() => setTrayForcedOpen(true)}>
                Customize box &amp; record clip &darr;
              </button>
            )}
          </div>
        </div>

        {/* In-Place Making Tray & Send 8s Clip Studio */}
        {showStudio && (
          <div className="sb-studio">
            <MakingTray />
            <SendCard />
          </div>
        )}

        {over && <div className="sb-over-band" aria-hidden="true" />}
        <Flight from={from} hero={hero} />

        {/* Subtle Botanical Winter Berry Corner Twigs */}
        <div className="sb-twig-l" aria-hidden="true"><PixelSprite name="twigLeft" /></div>
        <div className="sb-twig-r" aria-hidden="true"><PixelSprite name="twigRight" /></div>
      </section>

      <LandingSections onStartCreate={scrollToCreate} />

      <p className="unseen" role="status" data-testid="news">{news}</p>
      {children}
    </main>
  );
}
