'use client';
import { startTransition, useCallback, useEffect, useRef, useState, ViewTransition, type ReactNode } from 'react';
import { useAnimate } from 'motion/react-mini';
import { COLLAGE_TEMPLATES, composeCollage, isPolaroidPreset, looks, MUSIC_TRACKS, MUSIC_TRACK_LIST, prefetchHelper, type CollageTemplateId, type HueId } from '@/engine';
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
import { WinterScene } from './winter-world/winter-scene';
import { WorldBackdrop } from './winter-world/world-backdrop';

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
  const collageInput = useRef<HTMLInputElement>(null);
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
  const clip = useShoebox(s => s.clip);
  const music = useShoebox(s => s.music);
  const musicPlaying = useShoebox(s => s.musicPlaying);
  const over = useShoebox(s => s.over);
  const news = useShoebox(s => s.news);

  const [from, setFrom] = useState<DOMRect | null>(null);
  const [previewGift, setPreviewGift] = useState(false);
  const [quickSaveOpen, setQuickSaveOpen] = useState(false);
  const [collageOpen, setCollageOpen] = useState(false);
  const collageTemplateRef = useRef<CollageTemplateId>('grid');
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

  // Idle prefetch of the 41 MB cutter after first paint on fast desktop/Wi-Fi only.
  // Skipped on mobile/Save-Data so we never saturate mobile bandwidth or race a real photo drop.
  useEffect(() => {
    const nav = navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } };
    const isCoarse = window.matchMedia?.('(pointer: coarse)').matches ?? false;
    if (nav.connection?.saveData || isCoarse || (nav.connection?.effectiveType && nav.connection.effectiveType !== '4g')) return;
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

  const pickCollageTemplate = useCallback((template: CollageTemplateId) => {
    if (working) return;
    collageTemplateRef.current = template;
    setCollageOpen(false);
    collageInput.current?.click();
  }, [working]);

  usePhotoIn(give);
  useEffect(() => { document.documentElement.dataset.hue = hue; }, [hue]);

  const takeFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const list = e.target.files ? Array.from(e.target.files) : [];
    const fromCollage = e.target === collageInput.current;
    e.target.value = '';
    if (!list.length) return;
    if (list.length === 1) {
      give(list[0]);
      return;
    }
    void composeCollage(list.slice(0, 4), fromCollage ? collageTemplateRef.current : undefined).then(
      blob => give(blob),
      () => give(list[0]),
    );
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

        {/* State B Title Line above the two columns (hidden on mobile studio to maximize live preview, shown in Preview gift mode) */}
        {view === 'b' && (
          <div className={`sb-editor-head ${isPreview ? 'is-preview-head' : ''}`}>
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
                      aria-pressed={isPolaroidPreset(pixelPreset)}
                      onClick={() => void shoebox.setPixelPreset(isPolaroidPreset(pixelPreset) ? pixelPreset : 'polaroid600')}
                    >
                      Polaroid
                    </button>
                    <button
                      type="button"
                      className="sb-mode-seg"
                      aria-pressed={pixelPreset !== 'original' && !isPolaroidPreset(pixelPreset)}
                      onClick={() => void shoebox.setPixelPreset(
                        pixelPreset !== 'original' && !isPolaroidPreset(pixelPreset) ? pixelPreset : 'storybook',
                      )}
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
                        data-testid={`hue-${id}`}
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
              <LayersPanel onTogglePreview={toggleGiftPreview} />
            </ViewTransition>
          )}
        </div>

        {/* State A: Single Unified Command Drop Bar + Sleek Postcard Dock */}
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
                className={`sb-cmd-bar ${over ? 'is-over' : ''}`}
                aria-label={working ? 'Cutting your keepsake' : 'Drop your photo here or press Enter to choose a photo'}
                onClick={e => { if (!(e.target as Element).closest('button, input')) choose(); }}
                onKeyDown={e => { if (!working && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); choose(); } }}
              >
                <div className="sb-cmd-top">
                  <span className="sb-cmd-left">
                    <span className="sb-cmd-ico" aria-hidden="true">
                      <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                        <polyline points="17 8 12 3 7 8" />
                        <line x1="12" y1="3" x2="12" y2="15" />
                      </svg>
                    </span>
                    <span className="sb-cmd-text">
                      {working ? 'Cutting your keepsake\u2026' : over ? 'Let go anywhere' : 'Add a photo'}
                    </span>
                  </span>
                  {!working && (
                    <button
                      type="button"
                      className={`sb-cmd-ghost sb-cmd-collage ${collageOpen ? 'is-active' : ''}`}
                      aria-expanded={collageOpen}
                      title="Choose a 2, 3, or 4 photo collage layout"
                      onClick={() => { setQuickSaveOpen(false); setCollageOpen(v => !v); }}
                    >
                      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <rect x="3" y="3" width="8" height="8" rx="1.5" />
                        <rect x="13" y="3" width="8" height="8" rx="1.5" />
                        <rect x="3" y="13" width="8" height="8" rx="1.5" />
                        <rect x="13" y="13" width="8" height="8" rx="1.5" />
                      </svg>
                      <span>Collage</span>
                    </button>
                  )}
                </div>

                <span className="sb-cmd-actions">
                  <button
                    type="button"
                    className="sb-cmd-dice"
                    aria-label="Surprise me with a random postcard"
                    title="Surprise me"
                    onClick={() => void shoebox.surpriseMe()}
                    disabled={working}
                  >
                    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <rect x="3" y="3" width="18" height="18" rx="4" />
                      <circle cx="8.5" cy="8.5" r="1.2" fill="currentColor" stroke="none" />
                      <circle cx="15.5" cy="8.5" r="1.2" fill="currentColor" stroke="none" />
                      <circle cx="12" cy="12" r="1.2" fill="currentColor" stroke="none" />
                      <circle cx="8.5" cy="15.5" r="1.2" fill="currentColor" stroke="none" />
                      <circle cx="15.5" cy="15.5" r="1.2" fill="currentColor" stroke="none" />
                    </svg>
                  </button>
                  {!working && (
                    <button
                      type="button"
                      className={`sb-cmd-ghost sb-cmd-dl ${quickSaveOpen || clip.recording ? 'is-active' : ''}`}
                      aria-expanded={quickSaveOpen || clip.recording}
                      onClick={() => { setCollageOpen(false); setQuickSaveOpen(v => !v); }}
                    >
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                        <polyline points="7 10 12 15 17 10" />
                        <line x1="12" y1="15" x2="12" y2="3" />
                      </svg>
                      <span>Save</span>
                    </button>
                  )}
                  {!working && (
                    <button
                      type="button"
                      className="sb-cmd-primary"
                      onClick={() => { setQuickSaveOpen(false); setCollageOpen(false); goToView('b'); }}
                    >
                      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <path d="M12 3l1.8 4.8L18.5 9.5l-4.7 1.7L12 16l-1.8-4.8-4.7-1.7 4.7-1.7L12 3z" />
                      </svg>
                      <span>Customize &rarr;</span>
                    </button>
                  )}
                </span>
              </div>

              {/* 3-Template Visual Collage Picker (inline, zero modal clutter) */}
              {collageOpen && !working && (
                <div className="sb-collage-picker" role="region" aria-label="Choose collage layout">
                  {COLLAGE_TEMPLATES.map(tpl => (
                    <button
                      key={tpl.id}
                      type="button"
                      className="sb-collage-tpl"
                      data-testid={`collage-${tpl.id}`}
                      onClick={() => pickCollageTemplate(tpl.id)}
                    >
                      <svg width="26" height="22" viewBox="0 0 26 22" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
                        {tpl.id === 'duo' && (
                          <>
                            <rect x="1.5" y="1.5" width="10.5" height="19" rx="2" />
                            <rect x="14" y="1.5" width="10.5" height="19" rx="2" />
                          </>
                        )}
                        {tpl.id === 'trio' && (
                          <>
                            <rect x="1.5" y="1.5" width="12.5" height="19" rx="2" />
                            <rect x="16" y="1.5" width="8.5" height="8.5" rx="2" />
                            <rect x="16" y="12" width="8.5" height="8.5" rx="2" />
                          </>
                        )}
                        {tpl.id === 'grid' && (
                          <>
                            <rect x="1.5" y="1.5" width="10.5" height="8.5" rx="2" />
                            <rect x="14" y="1.5" width="10.5" height="8.5" rx="2" />
                            <rect x="1.5" y="12" width="10.5" height="8.5" rx="2" />
                            <rect x="14" y="12" width="10.5" height="8.5" rx="2" />
                          </>
                        )}
                      </svg>
                      <span className="sb-collage-tpl-name">{tpl.name}</span>
                      <span className="sb-collage-tpl-hint">{tpl.hint}</span>
                    </button>
                  ))}
                </div>
              )}

              {/* Inline post-upload status highlight (not a pop-up): change photo, download, or customize */}
              {photo === 'mine' && !working && (
                <p className="sb-uploaded-hint" role="status">
                  <mark className="sb-inline-mark">Photo ready</mark>{' '}
                  <button type="button" className="sb-inline-link" onClick={() => setQuickSaveOpen(true)}>Download</button>
                  {' · '}
                  <button type="button" className="sb-inline-link" onClick={() => goToView('b')}>Customize</button>
                  {' · '}
                  <button type="button" className="sb-inline-link" onClick={choose}>Change photo</button>
                </p>
              )}

              {/* Inline Quick-Save card right on the homepage: pick celebration music, save Video/GIF/Image, or jump to Craft Studio */}
              {(quickSaveOpen || clip.recording) && !working && (
                <div className="sb-quick-save" role="region" aria-label="Quick download options">
                  {clip.recording ? (
                    <div className="sb-quick-save-progress">
                      <span>{clip.kind === 'gif' ? 'Folding GIF…' : 'Folding 8s video…'} {Math.round(clip.part * 100)}%</span>
                      <button type="button" className="sb-clip-stop" onClick={() => shoebox.stopClip()}>Stop</button>
                    </div>
                  ) : (
                    <>
                      <div className="sb-qs-music">
                        <div className="sb-music-head">
                          <span className="sb-music-label">
                            {music === 'none' ? 'Video music · Silent' : `Video music · ${MUSIC_TRACKS[music].mood}`}
                          </span>
                          <button
                            type="button"
                            className="sb-music-play"
                            aria-pressed={musicPlaying}
                            onClick={() => shoebox.toggleMusicPreview()}
                          >
                            {musicPlaying ? 'Pause' : 'Preview'}
                          </button>
                        </div>
                        <div className="sb-music-pills" role="group" aria-label="Choose video music">
                          <button
                            type="button"
                            className="sb-music-pill"
                            aria-pressed={music === 'none'}
                            onClick={() => shoebox.setMusic('none')}
                          >
                            Silent
                          </button>
                          {MUSIC_TRACK_LIST.map(t => (
                            <button
                              key={t.id}
                              type="button"
                              className="sb-music-pill"
                              aria-pressed={music === t.id}
                              onClick={() => shoebox.setMusic(t.id, true)}
                            >
                              {t.name}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="sb-qs-actions">
                        <button type="button" className="sb-qs-btn is-primary" onClick={() => void shoebox.recordClip()}>
                          {music === 'none' ? '8s Video (silent)' : `8s Video · ${MUSIC_TRACKS[music].name}`}
                        </button>
                        <button type="button" className="sb-qs-btn" onClick={() => void shoebox.recordGif()}>
                          4.5s GIF
                        </button>
                        <button type="button" className="sb-qs-btn" onClick={() => void shoebox.savePicture()}>
                          Image
                        </button>
                      </div>

                      <div className="sb-qs-hook">
                        <span>Want custom folds, paper colors, or a message?</span>
                        <button
                          type="button"
                          className="sb-qs-hook-btn"
                          onClick={() => { setQuickSaveOpen(false); goToView('b'); }}
                        >
                          Open Craft Studio &rarr;
                        </button>
                      </div>
                    </>
                  )}
                </div>
              )}
            </div>

            <PostcardShelf disabled={working} />
          </>
        )}

        {/* Hidden native file pickers (always mounted for keyboard, mobile & privacy tests) */}
        <input ref={fileInput} hidden type="file" multiple accept="image/*,.heic,.heif" data-testid="photo-input" aria-label="Choose a photo" onChange={takeFile} />
        <input ref={collageInput} hidden type="file" multiple accept="image/*,.heic,.heif" data-testid="collage-input" aria-label="Choose 2 to 4 photos for a collage" onChange={takeFile} />
        <input ref={cameraInput} hidden type="file" accept="image/*" capture="environment" data-testid="camera-input" aria-label="Take a photo" onChange={takeFile} />

        {over && <div className="sb-over-band" aria-hidden="true" />}
        <Flight from={from} hero={hero} />
        {view === 'a' && <SponsorsRail />}
      </section>

      <p className="unseen" role="status" data-testid="news">{news}</p>
      {children}
    </main>
  );
}
