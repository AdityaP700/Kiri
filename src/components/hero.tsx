'use client';
import { startTransition, useCallback, useEffect, useRef, useState, ViewTransition, type ReactNode } from 'react';
import { useAnimate } from 'motion/react-mini';
import { looks, prefetchHelper, type HueId } from '@/engine';
import { Flight } from './flight';
import { LayersPanel } from './layers-panel';
import { Nav } from './nav';
import { Note } from './note';
import { PaperBox } from './paper-box';
import { PlateRail } from './plate-rail';
import { PostcardShelf } from './postcard-shelf';
import { shoebox } from './shoebox';
import { SponsorsRail } from './sponsors-rail';
import { layoutOf, stateOf } from './store';
import { usePhotoIn } from './use-photo-in';
import { useShoebox } from './use-shoebox';
import { PixelSprite } from './winter-world/pixel-sprites';
import { WinterScene } from './winter-world/winter-scene';
import { WorldBackdrop } from './winter-world/world-backdrop';

/** Pencil SVG hooked on the top-right corner of the drop bar at rotate(-6deg). */
function PencilMark() {
  return (
    <svg className="sb-pencil" width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M16.8 3.6a2.1 2.1 0 0 1 3 3L8.2 18.2l-4.2 1.1 1.1-4.2L16.8 3.6Z" fill="#FFFBF4" stroke="#42251D" strokeWidth="1.8" strokeLinejoin="round" />
      <path d="M14.6 5.8l3 3" stroke="#B94735" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M4 19.3l1.8-.5-1.3-1.3-.5 1.8Z" fill="#42251D" />
    </svg>
  );
}

// Muted editorial highlighter palette (calm, low-glow)
const HL_COLORS = ['#F4B896', '#E8B4D4', '#B4C8EE', '#EDD194', '#B6D4BE'] as const;

const RECURRING_PHRASES = [
  'paper world.',
  'keepsake box.',
  'winter memory.',
  'pixel postcard.',
  'folded gift.',
] as const;

/** Editorial headline with recurring phrase rotation and calm color-cycling highlight. */
function HeroHeadline({
  hlColor,
  onCycleColor,
}: {
  hlColor: string;
  onCycleColor: () => void;
}) {
  const [phraseIdx, setPhraseIdx] = useState(0);
  const [activePart, setActivePart] = useState<string | null>(null);

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const id = window.setInterval(() => {
      setPhraseIdx(i => (i + 1) % RECURRING_PHRASES.length);
    }, 2600);
    return () => window.clearInterval(id);
  }, []);

  const enter = (part: string) => {
    onCycleColor();
    setActivePart(part);
  };
  const leave = () => setActivePart(null);
  const phrase = RECURRING_PHRASES[phraseIdx];

  return (
    <div className="sb-hero-head">
      <h1>
        <span
          className={`sb-hl-word ${activePart === 'turn' ? 'is-hl' : ''}`}
          style={activePart === 'turn' ? { backgroundColor: hlColor } : undefined}
          onMouseEnter={() => enter('turn')}
          onMouseLeave={leave}
        >
          Turn a photo
        </span>{' '}
        <span
          className={`sb-hl-word ${activePart === 'into' ? 'is-hl' : ''}`}
          style={activePart === 'into' ? { backgroundColor: hlColor } : undefined}
          onMouseEnter={() => enter('into')}
          onMouseLeave={leave}
        >
          into
        </span>
        <br />
        <span
          className={`sb-hl-word ${activePart === 'little' ? 'is-hl' : ''}`}
          style={activePart === 'little' ? { backgroundColor: hlColor } : undefined}
          onMouseEnter={() => enter('little')}
          onMouseLeave={leave}
        >
          a little
        </span>{' '}
        <em
          key={phrase}
          className={`sb-hero-accent sb-hl-word sb-phrase-swap ${activePart === 'paper' ? 'is-hl is-hl-accent' : ''}`}
          style={activePart === 'paper' ? { backgroundColor: hlColor } : undefined}
          onMouseEnter={() => enter('paper')}
          onMouseLeave={leave}
        >
          {phrase}
          <svg className="sb-accent-curve" viewBox="0 0 240 14" fill="none" aria-hidden="true">
            <path d="M3 10.5C64 3.5 162 2.5 237 9" stroke="currentColor" strokeWidth="3" strokeLinecap="round" opacity="0.45" />
          </svg>
        </em>
      </h1>
      <p className="sb-subhead">Happy New Year. Fold a photo into a keepsake made for someone you love.</p>
    </div>
  );
}

/** The whole page's <main>, because its state is the state of the box. */
export function Shoebox({ children }: { children?: ReactNode }) {
  const hero = useRef<HTMLElement>(null);
  const [dropBarScope, animateDropBar] = useAnimate();
  const fileInput = useRef<HTMLInputElement>(null);
  const cameraInput = useRef<HTMLInputElement>(null);

  const view = useShoebox(s => s.view);
  const focus = useShoebox(s => s.focus);
  const state = useShoebox(stateOf);
  const layout = useShoebox(layoutOf);
  const photo = useShoebox(s => s.photo);
  const hue = useShoebox(s => s.design.hue);
  const designLine = useShoebox(s => s.design.line);
  const problem = useShoebox(s => s.problem);
  const working = useShoebox(s => !!s.job);
  const opened = useShoebox(s => s.opened);
  const boxPhase = useShoebox(s => s.box);
  const illustrated = useShoebox(s => s.illustrated);
  const pixelPreset = useShoebox(s => s.pixelPreset);
  const over = useShoebox(s => s.over);
  const news = useShoebox(s => s.news);

  const [from, setFrom] = useState<DOMRect | null>(null);
  const [previewGift, setPreviewGift] = useState(false);
  const [skyMode, setSkyMode] = useState<'day' | 'night'>('day');
  const [hlIdx, setHlIdx] = useState(0);
  const isPreview = view === 'b' && previewGift;
  const hlColor = HL_COLORS[hlIdx];
  const cycleHlColor = useCallback(() => { setHlIdx(i => (i + 1) % HL_COLORS.length); }, []);

  const toggleGiftPreview = useCallback(() => {
    setPreviewGift(prev => {
      const next = !prev;
      if (next) {
        shoebox.pull.shut();
        shoebox.wake();
        window.setTimeout(() => {
          if (!shoebox.pull.rest) shoebox.pull.toggle();
          shoebox.wake();
        }, 260);
      }
      return next;
    });
  }, []);

  // Idle prefetch of the 41 MB cutter after first paint (no UI change).
  useEffect(() => {
    const ric = (window as unknown as { requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number }).requestIdleCallback;
    const cancelRic = (window as unknown as { cancelIdleCallback?: (id: number) => void }).cancelIdleCallback;
    if (ric) {
      const id = ric(() => { void prefetchHelper(); }, { timeout: 4000 });
      return () => cancelRic?.(id);
    }
    const id = window.setTimeout(() => { void prefetchHelper(); }, 2000);
    return () => window.clearTimeout(id);
  }, []);

  // Fixed sequence: 600ms after the reveal settles, view becomes 'b'.
  // Guard View Transition: only when canvas is still (no job, box shut) and not reduced motion.
  const goToView = useCallback((nextView: 'a' | 'b') => {
    const reduced = typeof window !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
    const canTransition = nextView === 'b' && !reduced && !shoebox.store.get().job && shoebox.pull.phase === 'shut';
    if (canTransition) {
      startTransition(() => shoebox.setView(nextView));
    } else {
      shoebox.setView(nextView);
    }
  }, []);

  useEffect(() => {
    if (view !== 'a' || working || boxPhase !== 'open') return;
    if (!opened && !illustrated) return;
    const id = window.setTimeout(() => { goToView('b'); }, 600);
    return () => window.clearTimeout(id);
  }, [view, working, boxPhase, opened, illustrated, goToView]);

  // Motion mini useAnimate on drop bar reacting to dragged photo (reverses cleanly mid-flight).
  const wasOver = useRef(false);
  useEffect(() => {
    const bar = dropBarScope.current;
    if (!bar || over === wasOver.current) return;
    wasOver.current = over;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const lidEase = (getComputedStyle(document.documentElement).getPropertyValue('--spring-lid').trim() || 'ease-out') as 'easeOut';
    if (over) {
      void animateDropBar(bar, { y: [0, -2], scale: [1, 1.01] }, { duration: 0.18, ease: lidEase });
    } else {
      void animateDropBar(bar, { y: [-2, 0], scale: [1.01, 1] }, { duration: 0.18, ease: lidEase });
    }
  }, [over, animateDropBar, dropBarScope]);

  const remember = useCallback(() => {
    const r = dropBarScope.current?.getBoundingClientRect();
    setFrom(r && r.width ? r : null);
  }, [dropBarScope]);

  const give = useCallback((file: Blob) => {
    remember();
    void shoebox.give(file);
  }, [remember]);

  const retry = useCallback(() => {
    remember();
    shoebox.retry();
  }, [remember]);

  const choose = useCallback(() => {
    if (working) return;
    fileInput.current?.click();
  }, [working]);

  usePhotoIn(give);
  useEffect(() => { document.documentElement.dataset.hue = hue; }, [hue]);

  const takeFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) give(file);
    e.target.value = '';
  };

  return (
    <main
      id="top"
      className="sb-page"
      data-testid="shoebox"
      data-sky={skyMode}
      data-view={view}
      data-state={state}
      data-photo={photo}
      style={{ '--sb-sel-bg': hlColor } as React.CSSProperties}
      onPointerDown={cycleHlColor}
    >
      <WorldBackdrop mode={skyMode} dimmed={working} />
      <Nav
        skyMode={skyMode}
        onToggleSky={setSkyMode}
        onCreateClick={view === 'b' ? () => { setPreviewGift(false); shoebox.startOver(); } : undefined}
        ctaLabel={view === 'b' ? 'Start over' : undefined}
      />

      <section
        className="sb-stage-shell"
        ref={hero}
        data-layout={layout}
        data-over={over || undefined}
        aria-label="Make your keepsake box"
      >
        {/* State A Centered Headline */}
        {view === 'a' && <HeroHeadline hlColor={hlColor} onCycleColor={cycleHlColor} />}

        {/* State B Title Line above the two columns */}
        {view === 'b' && (
          <div className="sb-editor-head">
            <h2 className="sb-editor-title">{designLine.trim() || 'Happy New Year'}</h2>
            <div className="sb-editor-actions">
              <button
                type="button"
                className={`sb-preview-btn ${isPreview ? 'is-active' : ''}`}
                onClick={toggleGiftPreview}
              >
                {isPreview ? '← Back to studio' : 'Preview gift'}
              </button>
            </div>
          </div>
        )}

        {/* Workspace Grid (1 col in State A or Gift Preview, 2 cols [plate | 360px studio] in State B — Plate NEVER unmounts) */}
        <div className={`sb-workspace ${isPreview ? 'is-preview' : ''}`}>
          <ViewTransition name="plate">
            <div className="sb-plate-wrap">
              <WinterScene
                focusTarget={view === 'b' && !isPreview ? focus : null}
                dimmed={working}
                rail={working ? (
                  <PlateRail />
                ) : !illustrated && !isPreview ? (
                  <div className="sb-stage-mode-pill" role="group" aria-label="Keepsake finish">
                    <button
                      type="button"
                      className="sb-mode-seg"
                      aria-pressed={pixelPreset === 'original'}
                      onClick={() => void shoebox.setPixelPreset('original')}
                    >
                      Photo
                    </button>
                    <button
                      type="button"
                      className="sb-mode-seg"
                      aria-pressed={pixelPreset !== 'original'}
                      onClick={() => void shoebox.setPixelPreset(pixelPreset === 'original' ? 'storybook' : pixelPreset)}
                    >
                      Pixel Craft
                    </button>
                  </div>
                ) : undefined}
                overlay={problem ? (
                  <div className="sb-plate-note">
                    <Note kind={problem} onChoose={choose} onRetry={retry} />
                  </div>
                ) : undefined}
              >
                <PaperBox hero={hero} />
              </WinterScene>

              {/* Quick tactile color inkwell strip right below the card in State B */}
              {view === 'b' && !isPreview && (
                <div className="sb-quick-inkwells" role="group" aria-label="Quick paper colors">
                  <span className="sb-quick-ink-label">Paper color</span>
                  <div className="sb-quick-ink-dots">
                    {(Object.entries(looks.hues) as [HueId, { name: string }][]).map(([id, h]) => (
                      <button
                        key={id}
                        type="button"
                        className="sb-quick-ink-btn"
                        aria-pressed={hue === id}
                        aria-label={h.name}
                        title={h.name}
                        onClick={() => void shoebox.change({ hue: id })}
                      >
                        <span className="sb-inkwell-dot" data-hue={id} aria-hidden="true" />
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </ViewTransition>

          {view === 'b' && !isPreview && (
            <ViewTransition name="panel">
              <LayersPanel />
            </ViewTransition>
          )}
        </div>

        {/* State A Single Loud Action: Doubled-Outline Drop Bar + Two Quiet Fallbacks + Postcard Shelf */}
        {view === 'a' && (
          <>
            <div className="sb-drop-area">
              <div
                ref={dropBarScope}
                id="dropzone"
                role="button"
                tabIndex={working ? -1 : 0}
                aria-busy={working || undefined}
                aria-disabled={working || undefined}
                className={`sb-drop-bar ${over ? 'is-over' : ''}`}
                aria-label={working ? 'Cutting your keepsake' : 'Drop your photo here or press Enter to choose a photo'}
                onClick={e => { if (!(e.target as Element).closest('button, input')) choose(); }}
                onKeyDown={e => { if (!working && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); choose(); } }}
              >
                <span className="sb-drop-bar-ico" aria-hidden="true">
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                    <polyline points="17 8 12 3 7 8" />
                    <line x1="12" y1="3" x2="12" y2="15" />
                  </svg>
                </span>
                <span className="sb-drop-bar-label">
                  {working ? 'Cutting your keepsake\u2026' : over ? 'Let go anywhere' : 'Drop your photo here'}
                </span>
                <PencilMark />
              </div>

              <div className="sb-fallbacks">
                <button
                  type="button"
                  className="sb-fallback-coarse"
                  onClick={() => cameraInput.current?.click()}
                  disabled={working}
                >
                  Use the camera
                </button>
                <span className="sb-fallback-fine">or paste it, or click to choose</span>
                <span className="sb-fallback-sep" aria-hidden="true">&middot;</span>
                <button type="button" className="sb-fallback-link" onClick={() => void shoebox.surpriseMe()} disabled={working}>
                  Surprise me
                </button>
                {boxPhase === 'open' && !working && (
                  <>
                    <span className="sb-fallback-sep" aria-hidden="true">&middot;</span>
                    <button type="button" className="sb-fallback-link" onClick={() => goToView('b')}>
                      Customize &rarr;
                    </button>
                  </>
                )}
              </div>
            </div>

            <PostcardShelf disabled={working} />
          </>
        )}

        {/* Hidden native file pickers (always mounted for keyboard, mobile & privacy tests) */}
        <input ref={fileInput} hidden type="file" accept="image/*,.heic,.heif" data-testid="photo-input" aria-label="Choose a photo" onChange={takeFile} />
        <input ref={cameraInput} hidden type="file" accept="image/*" capture="environment" data-testid="camera-input" aria-label="Take a photo" onChange={takeFile} />

        {over && <div className="sb-over-band" aria-hidden="true" />}
        <Flight from={from} hero={hero} />
        {view === 'a' && <SponsorsRail />}
      </section>

      <footer className="sb-footer">
        <p className="sb-footer-brand">
          <PixelSprite name="logoBox" />
          <span>kiri</span>
        </p>
        <a
          href="https://x.com/AdityaPat_"
          target="_blank"
          rel="noopener noreferrer"
          className="sb-footer-x"
        >
          <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
          </svg>
          <span>Follow on X</span>
        </a>
      </footer>

      <p className="unseen" role="status" data-testid="news">{news}</p>
      {children}
    </main>
  );
}
