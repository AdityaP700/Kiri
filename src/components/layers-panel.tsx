'use client';
import { useEffect, useState } from 'react';
import { useAnimate } from 'motion/react-mini';
import {
  engine, isPolaroidPreset, looks, MUSIC_TRACKS, MUSIC_TRACK_LIST, PIXEL_PRESETS, PIXEL_PRESET_LIST, POLAROID_PRESETS, POLAROID_PRESET_LIST,
  type DecorationId, type Design, type EdgeId, type FoldId, type PaperId, type PixelArtPresetId, type PixelPresetId,
} from '@/engine';
import { shoebox } from './shoebox';
import type { EffectKey } from './store';
import { useShoebox } from './use-shoebox';

const EFFECT_ITEMS: readonly { key: EffectKey; label: string }[] = [
  { key: 'snowfall', label: 'Snowfall' },
  { key: 'lights', label: 'Lights' },
  { key: 'santa', label: 'Santa' },
  { key: 'starlight', label: 'Starlight' },
  { key: 'confetti', label: 'Confetti' },
];

const COUNTS: readonly Design['count'][] = [0, 2, 3, 4, 5, 6];

type StudioTab = 'finish' | 'paper' | 'details' | 'music';

/** Crisp miniature origami fold geometry icons so users see the fold shape before clicking. */
function FoldIcon({ id }: { id: FoldId }) {
  switch (id) {
    case 'envelope':
      return (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" aria-hidden="true">
          <rect x="3" y="5" width="18" height="14" rx="2" />
          <path d="M3 6l9 7 9-7" />
        </svg>
      );
    case 'lotus':
      return (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" aria-hidden="true">
          <rect x="4" y="4" width="16" height="16" rx="2" />
          <path d="M12 4l8 8-8 8-8-8 8-8Z" />
        </svg>
      );
    case 'pinwheel':
      return (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" aria-hidden="true">
          <rect x="4" y="4" width="16" height="16" rx="2" />
          <path d="M12 4v8h8M12 20v-8H4" />
        </svg>
      );
    case 'fortune':
      return (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" aria-hidden="true">
          <rect x="4" y="4" width="16" height="16" rx="2" />
          <path d="M4 4l16 16M20 4L4 20" />
        </svg>
      );
    case 'fan':
      return (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" aria-hidden="true">
          <rect x="3" y="5" width="18" height="14" rx="2" />
          <path d="M7.5 5v14M12 5v14M16.5 5v14" />
        </svg>
      );
  }
}

export function LayersPanel({ onTogglePreview }: { onTogglePreview?: () => void }) {
  const [panelScope, animate] = useAnimate();
  const [tab, setTab] = useState<StudioTab>('finish');

  useEffect(() => {
    const el = panelScope.current as HTMLElement | null;
    if (!el) return;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) {
      void animate(el, { opacity: [0, 1] }, { duration: 0.12 });
      return;
    }
    const dropsEase = (getComputedStyle(document.documentElement).getPropertyValue('--spring-drops').trim() || 'ease-out') as 'easeOut';
    void animate(el, { x: [20, 0], opacity: [0, 1] }, { duration: 0.3, ease: dropsEase });
  }, [animate, panelScope]);

  const design = useShoebox(s => s.design);
  const effects = useShoebox(s => s.effects);
  const pixelPreset = useShoebox(s => s.pixelPreset);
  const clip = useShoebox(s => s.clip);
  const music = useShoebox(s => s.music);
  const musicPlaying = useShoebox(s => s.musicPlaying);
  const canUndo = useShoebox(s => s.history.length > 0);
  const sheets = useShoebox(s => s.sheets);

  const canRecord = typeof window !== 'undefined' ? engine.canRecord() : 'mp4';
  const isPolaroid = isPolaroidPreset(pixelPreset);
  const isPixelArt = pixelPreset !== 'original' && !isPolaroid;

  const selectTab = (nextTab: StudioTab) => {
    setTab(nextTab);
    shoebox.setFocus(nextTab === 'finish' ? 'style' : nextTab === 'paper' ? 'frame' : nextTab === 'details' ? 'text' : null);
  };

  const toggleDeco = (id: DecorationId) => {
    const has = design.inside.includes(id);
    const next = has ? design.inside.filter(d => d !== id) : [...design.inside, id];
    void shoebox.change({ inside: next });
  };

  return (
    <aside ref={panelScope} className="sb-panel sb-studio" data-testid="tray" aria-label="Craft Studio">
      {/* Studio Header */}
      <div className="sb-panel-head">
        <span className="sb-panel-title">Craft Studio</span>
        <div className="sb-panel-head-actions">
          {onTogglePreview && (
            <button type="button" className="sb-pill sb-panel-surprise sb-mobile-preview-btn" onClick={onTogglePreview}>
              Preview
            </button>
          )}
          <button type="button" className="sb-pill sb-panel-surprise" data-testid="undo" disabled={!canUndo} onClick={() => shoebox.undo()}>
            Undo
          </button>
          <button
            type="button"
            className="sb-pill sb-panel-dice"
            data-testid="surprise"
            aria-label="Surprise me"
            title="Surprise me"
            onClick={() => void shoebox.surpriseMe()}
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <rect x="3" y="3" width="18" height="18" rx="4" />
              <circle cx="8.5" cy="8.5" r="1.2" fill="currentColor" stroke="none" />
              <circle cx="15.5" cy="8.5" r="1.2" fill="currentColor" stroke="none" />
              <circle cx="12" cy="12" r="1.2" fill="currentColor" stroke="none" />
              <circle cx="8.5" cy="15.5" r="1.2" fill="currentColor" stroke="none" />
              <circle cx="15.5" cy="15.5" r="1.2" fill="currentColor" stroke="none" />
            </svg>
          </button>
        </div>
      </div>

      {/* 4-Tab Studio Dock */}
      <div className="sb-studio-tabs" role="tablist" aria-label="Customization sections">
        <button
          type="button"
          role="tab"
          data-testid="tab-paper"
          className="sb-studio-tab"
          aria-selected={tab === 'finish'}
          onClick={() => selectTab('finish')}
        >
          Finish
        </button>
        <button
          type="button"
          role="tab"
          className="sb-studio-tab"
          aria-selected={tab === 'paper'}
          onClick={() => selectTab('paper')}
        >
          Paper
        </button>
        <button
          type="button"
          role="tab"
          data-testid="tab-inside"
          className="sb-studio-tab"
          aria-selected={tab === 'details'}
          onClick={() => selectTab('details')}
        >
          Details
        </button>
        <button
          type="button"
          role="tab"
          data-testid="tab-music"
          className="sb-studio-tab"
          aria-selected={tab === 'music'}
          onClick={() => selectTab('music')}
        >
          Music
        </button>
      </div>

      {/* Tab Body */}
      <div className="sb-studio-body">
        {tab === 'finish' && (
          <div className="sb-studio-section">
            <p className="sb-sub-label">Keepsake finish</p>
            <div className="sb-finish-seg" role="group" aria-label="Photo, Polaroid, or Pixel Craft">
              <button
                type="button"
                className="sb-finish-btn"
                data-testid="pixel-original"
                aria-pressed={pixelPreset === 'original'}
                onClick={() => void shoebox.setPixelPreset('original')}
              >
                Photo
              </button>
              <button
                type="button"
                className="sb-finish-btn"
                data-testid="pixel-polaroid"
                aria-pressed={isPolaroid}
                onClick={() => void shoebox.setPixelPreset(isPolaroid ? pixelPreset : 'polaroid600')}
              >
                Polaroid
              </button>
              <button
                type="button"
                className="sb-finish-btn"
                data-testid="pixel-converted"
                aria-pressed={isPixelArt}
                onClick={() => void shoebox.setPixelPreset(isPixelArt ? pixelPreset : 'storybook')}
              >
                Pixel Craft
              </button>
            </div>

            {isPolaroid && (
              <>
                <p className="sb-sub-label">Film stock &middot; {POLAROID_PRESETS[pixelPreset].name}</p>
                <div className="sb-chip-row" role="group" aria-label="Polaroid film stocks">
                  {POLAROID_PRESET_LIST.map(p => (
                    <button
                      key={p.id}
                      type="button"
                      className="sb-pill"
                      data-testid={`polaroid-${p.id}`}
                      aria-pressed={pixelPreset === p.id}
                      onClick={() => void shoebox.setPixelPreset(p.id)}
                    >
                      {p.name}
                    </button>
                  ))}
                </div>
                <p className="sb-stock-note">{POLAROID_PRESETS[pixelPreset].tagline}</p>
              </>
            )}

            {isPixelArt && (
              <>
                <p className="sb-sub-label">Pixel palette ({PIXEL_PRESETS[pixelPreset as PixelArtPresetId].name})</p>
                <div className="sb-chip-row" role="group" aria-label="Pixel-art presets">
                  {PIXEL_PRESET_LIST.map(p => (
                    <button
                      key={p.id}
                      type="button"
                      className="sb-pill"
                      data-testid={`pixel-${p.id}`}
                      aria-pressed={pixelPreset === p.id}
                      onClick={() => void shoebox.setPixelPreset(p.id as PixelPresetId)}
                    >
                      {p.name}
                    </button>
                  ))}
                </div>
              </>
            )}

            <p className="sb-sub-label">Origami fold &middot; {looks.folds[design.fold]}</p>
            <div className="sb-fold-grid" role="group" aria-label="Box folds">
              {(Object.entries(looks.folds) as [FoldId, string][]).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  className="sb-fold-card"
                  data-testid={`fold-${id}`}
                  aria-pressed={design.fold === id}
                  onClick={() => void shoebox.change({ fold: id })}
                >
                  <FoldIcon id={id} />
                  <span>{label}</span>
                </button>
              ))}
            </div>

            <label className="sb-sub-label" htmlFor="finish-ribbon-message">Ribbon message</label>
            <input
              id="finish-ribbon-message"
              type="text"
              className="sb-input"
              data-testid="message"
              dir="auto"
              maxLength={48}
              placeholder="Write on the ribbon…"
              value={design.line}
              onChange={e => void shoebox.change({ line: e.target.value }, false)}
            />

            <p className="sb-sub-label">Curated looks</p>
            <div className="sb-chip-row" role="group" aria-label="Ready-made looks">
              {looks.ready.map(r => {
                const active = design.fold === r.style.fold && design.hue === r.style.hue && design.paper === r.style.paper;
                return (
                  <button
                    key={r.id}
                    type="button"
                    className="sb-pill"
                    data-testid={`box-${r.id}`}
                    aria-pressed={active}
                    onClick={() => void shoebox.applyReadyBox(r.id)}
                  >
                    <span className="sb-swatch-dot" data-hue={r.style.hue} aria-hidden="true" />
                    {r.name}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {tab === 'paper' && (
          <div className="sb-studio-section">
            <p className="sb-sub-label">Paper pattern &middot; {looks.papers[design.paper]}</p>
            <div className="sb-pattern-grid" role="group" aria-label="Paper patterns">
              {(Object.entries(looks.papers) as [PaperId, string][]).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  className="sb-pattern-card"
                  data-testid={`paper-${id}`}
                  aria-pressed={design.paper === id}
                  onClick={() => void shoebox.change({ paper: id })}
                >
                  <span className={`sb-pattern-swatch sb-pat-${id}`} data-hue={design.hue} aria-hidden="true" />
                  <span>{label}</span>
                </button>
              ))}
            </div>

            <p className="sb-sub-label">Cut edges</p>
            <div className="sb-chip-row">
              {(Object.entries(looks.edges) as [EdgeId, string][]).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  className="sb-pill"
                  data-testid={`edge-${id}`}
                  aria-pressed={design.edge === id}
                  onClick={() => void shoebox.change({ edge: id })}
                >
                  {label}
                </button>
              ))}
              <button
                type="button"
                className="sb-pill"
                data-testid="wonky"
                aria-pressed={design.wonky}
                onClick={() => void shoebox.change({ wonky: !design.wonky })}
              >
                Wonky
              </button>
            </div>

            <p className="sb-sub-label">Paper sheets ({sheets} cut)</p>
            <div className="sb-chip-row">
              {COUNTS.map(n => (
                <button
                  key={n}
                  type="button"
                  className="sb-pill"
                  data-testid={`count-${n}`}
                  aria-pressed={design.count === n}
                  onClick={() => void shoebox.change({ count: n })}
                >
                  {n === 0 ? 'Auto' : String(n)}
                </button>
              ))}
            </div>

            <label className="sb-sub-label" htmlFor="panel-depth">
              Box depth ({design.deep}mm)
            </label>
            <input
              id="panel-depth"
              type="range"
              min={18}
              max={70}
              value={design.deep}
              data-testid="deep"
              className="sb-range"
              onChange={e => void shoebox.change({ deep: Number(e.target.value) }, false)}
            />
          </div>
        )}

        {tab === 'details' && (
          <div className="sb-studio-section">
            <label className="sb-sub-label" htmlFor="ribbon-message">Ribbon message</label>
            <input
              id="ribbon-message"
              type="text"
              className="sb-input"
              data-testid="message"
              dir="auto"
              maxLength={48}
              placeholder="Write on the ribbon…"
              value={design.line}
              onChange={e => void shoebox.change({ line: e.target.value }, false)}
            />

            <p className="sb-sub-label">World atmosphere</p>
            <div className="sb-chip-row" role="group" aria-label="World effect toggles">
              {EFFECT_ITEMS.map(item => (
                <button
                  key={item.key}
                  type="button"
                  className="sb-pill"
                  aria-pressed={effects[item.key]}
                  onClick={() => shoebox.toggleEffect(item.key)}
                >
                  {item.label}
                </button>
              ))}
            </div>

            <p className="sb-sub-label">Inside decorations</p>
            <div className="sb-chip-row" role="group" aria-label="Box decorations">
              {(Object.entries(looks.decorations) as [DecorationId, string][]).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  className="sb-pill"
                  data-testid={`inside-${id}`}
                  aria-pressed={design.inside.includes(id)}
                  onClick={() => toggleDeco(id)}
                >
                  {label}
                </button>
              ))}
            </div>

            <p className="sb-sub-label">Curated looks</p>
            <div className="sb-chip-row" role="group" aria-label="Ready-made looks">
              {looks.ready.map(r => {
                const active = design.fold === r.style.fold && design.hue === r.style.hue && design.paper === r.style.paper;
                return (
                  <button
                    key={r.id}
                    type="button"
                    className="sb-pill"
                    data-testid={`box-${r.id}`}
                    aria-pressed={active}
                    onClick={() => void shoebox.applyReadyBox(r.id)}
                  >
                    <span className="sb-swatch-dot" data-hue={r.style.hue} aria-hidden="true" />
                    {r.name}
                  </button>
                );
              })}
            </div>
          </div>
        )}
        {tab === 'music' && (
          <div className="sb-studio-section">
            <div className="sb-music-head">
              <p className="sb-sub-label" style={{ margin: 0 }}>
                {music === 'none' ? 'Video soundtrack · Silent' : `Video soundtrack · ${MUSIC_TRACKS[music].mood}`}
              </p>
              <button
                type="button"
                className="sb-music-play"
                data-testid="music-preview"
                aria-pressed={musicPlaying}
                onClick={() => shoebox.toggleMusicPreview()}
              >
                {musicPlaying ? 'Pause' : 'Preview'}
              </button>
            </div>
            <div className="sb-music-grid" role="group" aria-label="Celebration soundtracks">
              <button
                type="button"
                className="sb-music-card"
                data-testid="music-none"
                aria-pressed={music === 'none'}
                onClick={() => shoebox.setMusic('none')}
              >
                <span className="sb-music-card-name">Silent</span>
                <span className="sb-music-card-mood">No audio track</span>
              </button>
              {MUSIC_TRACK_LIST.map(t => (
                <button
                  key={t.id}
                  type="button"
                  className="sb-music-card"
                  data-testid={`music-${t.id}`}
                  aria-pressed={music === t.id}
                  onClick={() => shoebox.setMusic(t.id, true)}
                >
                  <span className="sb-music-card-name">{t.name}</span>
                  <span className="sb-music-card-mood">{t.mood}</span>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Slim 1-Row Studio Export Footer (zero overlap, always visible) */}
      <div className="sb-panel-foot">
        {clip.recording ? (
          <div className="sb-clip-working" data-testid="clip-progress">
            <div className="sb-clip-working-top">
              <span>{clip.kind === 'gif' ? 'Folding GIF…' : 'Folding clip…'} {Math.round(clip.part * 100)}%</span>
              <button type="button" className="sb-clip-stop" onClick={() => shoebox.stopClip()}>Stop</button>
            </div>
            <div className="sb-bar-track" role="progressbar" aria-valuenow={Math.round(clip.part * 100)} aria-valuemin={0} aria-valuemax={100}>
              <div className="sb-bar-fill" style={{ width: `${Math.round(clip.part * 100)}%` }} />
            </div>
          </div>
        ) : (
          <div className="sb-foot-compact">
            <button
              type="button"
              className="sb-btn-record"
              data-testid="send"
              onClick={() => void (canRecord ? shoebox.recordClip() : shoebox.savePicture())}
            >
              {music === 'none' ? 'Save 8s MP4' : `Save 8s · ${MUSIC_TRACKS[music].name}`}
            </button>
            <button
              type="button"
              className="sb-btn-still"
              data-testid="gif-save"
              onClick={() => void shoebox.recordGif()}
            >
              GIF
            </button>
            {clip.url ? (
              <a href={clip.url} download={clip.filename.replace(/^shoebox/i, 'kiri')} className="sb-btn-still" data-testid="clip-save">
                Again
              </a>
            ) : (
              <button type="button" className="sb-btn-still" data-testid="clip-save" onClick={() => void shoebox.savePicture()}>
                Image
              </button>
            )}
          </div>
        )}
        {clip.problem && (
          <p className="sb-share-hint" role="alert">
            Recording interrupted. Keep this tab open and try again.
          </p>
        )}
      </div>
    </aside>
  );
}
