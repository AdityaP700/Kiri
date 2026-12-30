'use client';
import { useEffect } from 'react';
import { useAnimate } from 'motion/react-mini';
import {
  engine, looks, PIXEL_PRESETS, PIXEL_PRESET_LIST,
  type DecorationId, type Design, type EdgeId, type FoldId, type HueId, type PaperId, type PixelPresetId,
} from '@/engine';
import { shoebox } from './shoebox';
import type { EffectKey, FocusRow } from './store';
import { useShoebox } from './use-shoebox';

const EFFECT_ITEMS: readonly { key: EffectKey; label: string }[] = [
  { key: 'snowfall', label: 'Snowfall' },
  { key: 'lights', label: 'Lights' },
  { key: 'santa', label: 'Santa' },
  { key: 'starlight', label: 'Starlight' },
  { key: 'confetti', label: 'Confetti' },
];

const COUNTS: readonly Design['count'][] = [0, 2, 3, 4, 5, 6];

export function LayersPanel() {
  const [panelScope, animate] = useAnimate();
  const openRow: FocusRow | null = useShoebox(s => s.focus);

  // Panel entering via Motion mini useAnimate (WAAPI only, 3.3kb) with reduced-motion branch.
  useEffect(() => {
    const el = panelScope.current as HTMLElement | null;
    if (!el) return;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) {
      void animate(el, { opacity: [0, 1] }, { duration: 0.12 });
      return;
    }
    const dropsEase = (getComputedStyle(document.documentElement).getPropertyValue('--spring-drops').trim() || 'ease-out') as 'easeOut';
    void animate(el, { x: [24, 0], opacity: [0, 1] }, { duration: 0.32, ease: dropsEase });
    const rowEls = el.querySelectorAll<HTMLElement>('[data-layer-row]');
    rowEls.forEach((rowEl, idx) => {
      void animate(rowEl, { opacity: [0, 1] }, { duration: 0.2, delay: Math.min(0.15, idx * 0.03) });
    });
  }, [animate, panelScope]);
  const design = useShoebox(s => s.design);
  const effects = useShoebox(s => s.effects);
  const pixelPreset = useShoebox(s => s.pixelPreset);
  const clip = useShoebox(s => s.clip);
  const canUndo = useShoebox(s => s.history.length > 0);
  const sheets = useShoebox(s => s.sheets);

  const canRecord = typeof window !== 'undefined' ? engine.canRecord() : 'mp4';
  const isConverted = pixelPreset !== 'original';

  const selectRow = (row: FocusRow) => {
    shoebox.setFocus(openRow === row ? null : row);
  };

  const toggleDeco = (id: DecorationId) => {
    const has = design.inside.includes(id);
    const next = has ? design.inside.filter(d => d !== id) : [...design.inside, id];
    void shoebox.change({ inside: next });
  };

  const activeEffectsSummary = EFFECT_ITEMS.filter(e => effects[e.key]).map(e => e.label).join(', ') || 'None';
  const styleSummary = pixelPreset === 'original'
    ? `Original · ${looks.hues[design.hue].name}`
    : `${PIXEL_PRESETS[pixelPreset].name} · ${looks.hues[design.hue].name}`;
  const frameSummary = `${looks.folds[design.fold]} · ${looks.papers[design.paper]}`;
  const textSummary = design.line.trim() || 'No ribbon message';
  const matchedReady = looks.ready.find(r => r.style.fold === design.fold && r.style.hue === design.hue);
  const sceneSummary = matchedReady ? matchedReady.name : 'Custom mix';

  const rows: readonly {
    id: FocusRow;
    num: string;
    name: string;
    value: string;
    testId?: string;
    content: React.ReactNode;
  }[] = [
    {
      id: 'style',
      num: '01',
      name: 'Style',
      value: styleSummary,
      testId: 'tab-paper',
      content: (
        <div className="sb-row-controls">
          <div className="sb-chip-row" role="group" aria-label="Original or Pixel Art">
            <button
              type="button"
              className="sb-pill"
              data-testid="pixel-original"
              aria-pressed={!isConverted}
              onClick={() => void shoebox.setPixelPreset('original')}
            >
              Original
            </button>
            <button
              type="button"
              className="sb-pill"
              data-testid="pixel-converted"
              aria-pressed={isConverted}
              onClick={() => void shoebox.setPixelPreset(isConverted ? pixelPreset : 'storybook')}
            >
              Pixel Art
            </button>
          </div>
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
          <p className="sb-sub-label">Paper hue (8)</p>
          <div className="sb-chip-row" role="group" aria-label="Paper hues">
            {(Object.entries(looks.hues) as [HueId, { name: string }][]).map(([id, h]) => (
              <button
                key={id}
                type="button"
                className="sb-pill"
                data-testid={`hue-${id}`}
                aria-pressed={design.hue === id}
                onClick={() => void shoebox.change({ hue: id })}
              >
                <span className="sb-swatch-dot" data-hue={id} aria-hidden="true" />
                {h.name}
              </button>
            ))}
          </div>
        </div>
      ),
    },
    {
      id: 'effects',
      num: '02',
      name: 'Effects',
      value: activeEffectsSummary,
      content: (
        <div className="sb-row-controls">
          <p className="sb-sub-label">World atmosphere (5)</p>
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
          <p className="sb-sub-label">Inside decorations (13)</p>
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
        </div>
      ),
    },
    {
      id: 'frame',
      num: '03',
      name: 'Frame',
      value: frameSummary,
      content: (
        <div className="sb-row-controls">
          <p className="sb-sub-label">Fold (5)</p>
          <div className="sb-chip-row" role="group" aria-label="Box folds">
            {(Object.entries(looks.folds) as [FoldId, string][]).map(([id, label]) => (
              <button
                key={id}
                type="button"
                className="sb-pill"
                data-testid={`fold-${id}`}
                aria-pressed={design.fold === id}
                onClick={() => void shoebox.change({ fold: id })}
              >
                {label}
              </button>
            ))}
          </div>
          <p className="sb-sub-label">Paper pattern (6)</p>
          <div className="sb-chip-row" role="group" aria-label="Paper patterns">
            {(Object.entries(looks.papers) as [PaperId, string][]).map(([id, label]) => (
              <button
                key={id}
                type="button"
                className="sb-pill"
                data-testid={`paper-${id}`}
                aria-pressed={design.paper === id}
                onClick={() => void shoebox.change({ paper: id })}
              >
                {label}
              </button>
            ))}
          </div>
          <p className="sb-sub-label">Cut edges &amp; sheets ({sheets} cut)</p>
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
            Depth ({design.deep})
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
      ),
    },
    {
      id: 'text',
      num: '04',
      name: 'Text',
      value: textSummary,
      testId: 'tab-inside',
      content: (
        <div className="sb-row-controls">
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
        </div>
      ),
    },
    {
      id: 'scene',
      num: '05',
      name: 'Scene',
      value: sceneSummary,
      content: (
        <div className="sb-row-controls">
          <p className="sb-sub-label">Ready-made looks (7)</p>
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
          <div className="sb-chip-row">
            <button type="button" className="sb-pill" data-testid="undo" disabled={!canUndo} onClick={() => shoebox.undo()}>
              Undo
            </button>
            <button type="button" className="sb-pill" data-testid="surprise" onClick={() => void shoebox.surpriseMe()}>
              Surprise me
            </button>
          </div>
        </div>
      ),
    },
  ];

  return (
    <aside ref={panelScope} className="sb-panel" data-testid="tray" aria-label="Layers panel">
      <div className="sb-panel-head">
        <span className="sb-panel-title">Layers</span>
        <div className="sb-panel-head-actions">
          <button
            type="button"
            className="sb-pill sb-panel-surprise"
            onClick={() => void shoebox.surpriseMe()}
          >
            Surprise me
          </button>
          <span className="sb-panel-count">05</span>
        </div>
      </div>

      <div className="sb-panel-rows">
        {rows.map(row => {
          const isOpen = openRow === row.id;
          return (
            <div key={row.id} className={`sb-layer-row ${isOpen ? 'is-open' : ''}`} data-layer-row={row.id}>
              <button
                type="button"
                className="sb-layer-trigger"
                data-testid={row.testId}
                aria-expanded={isOpen}
                onClick={() => selectRow(row.id)}
              >
                <span className="sb-layer-num">{row.num}</span>
                <span className="sb-layer-meta">
                  <span className="sb-layer-name">{row.name}</span>
                  <span className="sb-layer-val">{row.value}</span>
                </span>
                <svg className="sb-layer-chev" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <polyline points="6 9 12 15 18 9" />
                </svg>
              </button>
              {isOpen && <div className="sb-layer-body">{row.content}</div>}
            </div>
          );
        })}
      </div>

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
            {clip.url ? 'Record again (8s clip)' : 'Record 8s clip'}
          </button>
        )}

        {clip.url ? (
          <a href={clip.url} download={clip.filename} className="sb-btn-still" data-testid="clip-save">
            Save clip ({clip.filename})
          </a>
        ) : (
          <button type="button" className="sb-btn-still" data-testid="clip-save" onClick={() => void shoebox.savePicture()}>
            Save still
          </button>
        )}
      </div>
    </aside>
  );
}
