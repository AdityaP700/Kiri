'use client';
import { useEffect, useState } from 'react';
import { useAnimate } from 'motion/react-mini';
import {
  engine, looks, PIXEL_PRESETS, PIXEL_PRESET_LIST,
  type DecorationId, type Design, type EdgeId, type FoldId, type HueId, type PaperId, type PixelPresetId,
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

type StudioTab = 'finish' | 'paper' | 'details';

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

export function LayersPanel() {
  const [panelScope, animate] = useAnimate();
  const [tab, setTab] = useState<StudioTab>('finish');
  const [shareHint, setShareHint] = useState<string | null>(null);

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
  const canUndo = useShoebox(s => s.history.length > 0);
  const sheets = useShoebox(s => s.sheets);

  const canRecord = typeof window !== 'undefined' ? engine.canRecord() : 'mp4';
  const isConverted = pixelPreset !== 'original';

  const selectTab = (nextTab: StudioTab) => {
    setTab(nextTab);
    shoebox.setFocus(nextTab === 'finish' ? 'style' : nextTab === 'paper' ? 'frame' : 'text');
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
          <button type="button" className="sb-pill sb-panel-surprise" data-testid="undo" disabled={!canUndo} onClick={() => shoebox.undo()}>
            Undo
          </button>
          <button type="button" className="sb-pill sb-panel-surprise" data-testid="surprise" onClick={() => void shoebox.surpriseMe()}>
            Surprise me
          </button>
        </div>
      </div>

      {/* 3-Tab Studio Dock */}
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
      </div>

      {/* Tab Body */}
      <div className="sb-studio-body">
        {tab === 'finish' && (
          <div className="sb-studio-section">
            <p className="sb-sub-label">Keepsake finish</p>
            <div className="sb-finish-seg" role="group" aria-label="Photo or Pixel Craft">
              <button
                type="button"
                className="sb-finish-btn"
                data-testid="pixel-original"
                aria-pressed={!isConverted}
                onClick={() => void shoebox.setPixelPreset('original')}
              >
                Photo
              </button>
              <button
                type="button"
                className="sb-finish-btn"
                data-testid="pixel-converted"
                aria-pressed={isConverted}
                onClick={() => void shoebox.setPixelPreset(isConverted ? pixelPreset : 'storybook')}
              >
                Pixel Craft
              </button>
            </div>

            {isConverted && (
              <>
                <p className="sb-sub-label">Pixel palette ({PIXEL_PRESETS[pixelPreset].name})</p>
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

            <p className="sb-sub-label">Paper hue &middot; {looks.hues[design.hue].name}</p>
            <div className="sb-inkwell-grid" role="group" aria-label="Paper hues">
              {(Object.entries(looks.hues) as [HueId, { name: string }][]).map(([id, h]) => (
                <button
                  key={id}
                  type="button"
                  className="sb-inkwell"
                  data-testid={`hue-${id}`}
                  aria-pressed={design.hue === id}
                  aria-label={h.name}
                  title={h.name}
                  onClick={() => void shoebox.change({ hue: id })}
                >
                  <span className="sb-inkwell-dot" data-hue={id} aria-hidden="true" />
                  <span className="sb-inkwell-name">{h.name}</span>
                </button>
              ))}
            </div>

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
      </div>

      {/* Studio Footer */}
      <div className="sb-panel-foot">
        {clip.recording ? (
          <div className="sb-clip-working" data-testid="clip-progress">
            <div className="sb-clip-working-top">
              <span>Folding clip… {Math.round(clip.part * 100)}%</span>
              <button type="button" className="sb-clip-stop" onClick={() => shoebox.stopClip()}>Stop</button>
            </div>
            <div className="sb-bar-track" role="progressbar" aria-valuenow={Math.round(clip.part * 100)} aria-valuemin={0} aria-valuemax={100}>
              <div className="sb-bar-fill" style={{ width: `${Math.round(clip.part * 100)}%` }} />
            </div>
          </div>
        ) : (
          <button
            type="button"
            className="sb-btn-record"
            data-testid="send"
            onClick={() => void (canRecord ? shoebox.recordClip() : shoebox.savePicture())}
          >
            {clip.url ? 'Record again (8s clip)' : 'Record 8s keepsake'}
          </button>
        )}

        <div className="sb-foot-row">
          {clip.url ? (
            <a href={clip.url} download={clip.filename.replace(/^shoebox/i, 'kiri')} className="sb-btn-still" data-testid="clip-save">
              Save clip
            </a>
          ) : (
            <button type="button" className="sb-btn-still" data-testid="clip-save" onClick={() => void shoebox.savePicture()}>
              Save still
            </button>
          )}
          <button
            type="button"
            className="sb-btn-still sb-btn-x"
            onClick={async () => {
              const res = await shoebox.shareOnX();
              if (res === 'copied') setShareHint('Copied — press Ctrl+V in X to attach.');
              else if (res === 'saved') setShareHint('Saved kiri.png — attach it in X.');
              else setShareHint(null);
            }}
          >
            <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
              <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
            </svg>
            Share on X
          </button>
        </div>
        {shareHint && <p className="sb-share-hint" role="status">{shareHint}</p>}
      </div>
    </aside>
  );
}
