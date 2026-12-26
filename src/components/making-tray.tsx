'use client';
import { useState } from 'react';
import {
  looks,
  type DecorationId, type Design, type EdgeId, type FoldId, type HueId, type PaperId,
} from '@/engine';
import { shoebox } from './shoebox';
import { useShoebox } from './use-shoebox';

type TabId = 'boxes' | 'paper' | 'inside' | 'layers';

const TABS: readonly { id: TabId; label: string }[] = [
  { id: 'boxes', label: 'Boxes' },
  { id: 'paper', label: 'Paper' },
  { id: 'inside', label: 'Inside' },
  { id: 'layers', label: 'Layers' },
];

const COUNTS: readonly Design['count'][] = [0, 2, 3, 4, 5, 6];

export function MakingTray() {
  const [tab, setTab] = useState<TabId>('paper');
  const design = useShoebox(s => s.design);
  const canUndo = useShoebox(s => s.history.length > 0);
  const sheets = useShoebox(s => s.sheets);

  const toggleDeco = (id: DecorationId) => {
    const has = design.inside.includes(id);
    const next = has ? design.inside.filter(d => d !== id) : [...design.inside, id];
    void shoebox.change({ inside: next });
  };

  return (
    <section className="sb-tray" data-testid="tray" aria-label="Customize your keepsake box">
      <div className="sb-tray-head">
        <div className="sb-tabs" role="tablist" aria-label="Customization tabs">
          {TABS.map(t => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={tab === t.id}
              data-testid={`tab-${t.id}`}
              className="sb-tab"
              onClick={() => setTab(t.id)}
            >
              {t.label}
            </button>
          ))}
        </div>
        <div className="sb-tray-actions">
          <button
            type="button"
            className="sb-mini-btn"
            data-testid="undo"
            disabled={!canUndo}
            onClick={() => shoebox.undo()}
          >
            Undo
          </button>
          <button
            type="button"
            className="sb-mini-btn"
            data-testid="surprise"
            onClick={() => void shoebox.surpriseMe()}
          >
            Surprise me
          </button>
        </div>
      </div>

      <div className="sb-tray-body" role="tabpanel">
        {tab === 'boxes' && (
          <div className="sb-group">
            <p className="sb-group-label">Ready-made themes</p>
            <div className="sb-chip-grid">
              {looks.ready.map(r => {
                const active = design.fold === r.style.fold && design.hue === r.style.hue && design.paper === r.style.paper;
                return (
                  <button
                    key={r.id}
                    type="button"
                    data-testid={`box-${r.id}`}
                    aria-pressed={active}
                    className="sb-choice-chip"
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
          <>
            <div className="sb-group">
              <p className="sb-group-label">Fold style</p>
              <div className="sb-chip-grid">
                {(Object.entries(looks.folds) as [FoldId, string][]).map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    data-testid={`fold-${id}`}
                    aria-pressed={design.fold === id}
                    className="sb-choice-chip"
                    onClick={() => void shoebox.change({ fold: id })}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div className="sb-group">
              <p className="sb-group-label">Paper pattern</p>
              <div className="sb-chip-grid">
                {(Object.entries(looks.papers) as [PaperId, string][]).map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    data-testid={`paper-${id}`}
                    aria-pressed={design.paper === id}
                    className="sb-choice-chip"
                    onClick={() => void shoebox.change({ paper: id })}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div className="sb-group">
              <p className="sb-group-label">Box palette</p>
              <div className="sb-chip-grid">
                {(Object.entries(looks.hues) as [HueId, { name: string }][]).map(([id, h]) => (
                  <button
                    key={id}
                    type="button"
                    data-testid={`hue-${id}`}
                    aria-pressed={design.hue === id}
                    className="sb-choice-chip"
                    onClick={() => void shoebox.change({ hue: id })}
                  >
                    <span className="sb-swatch-dot" data-hue={id} aria-hidden="true" />
                    {h.name}
                  </button>
                ))}
              </div>
            </div>
          </>
        )}

        {tab === 'inside' && (
          <>
            <div className="sb-group">
              <label className="sb-group-label" htmlFor="ribbon-message">Message on ribbon</label>
              <input
                id="ribbon-message"
                type="text"
                className="sb-input"
                data-testid="message"
                dir="auto"
                maxLength={48}
                placeholder="Write on the ribbon..."
                value={design.line}
                onChange={e => void shoebox.change({ line: e.target.value }, false)}
              />
            </div>
            <div className="sb-group">
              <p className="sb-group-label">Decorations inside</p>
              <div className="sb-chip-grid">
                {(Object.entries(looks.decorations) as [DecorationId, string][]).map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    data-testid={`inside-${id}`}
                    aria-pressed={design.inside.includes(id)}
                    className="sb-choice-chip"
                    onClick={() => toggleDeco(id)}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
          </>
        )}

        {tab === 'layers' && (
          <>
            <div className="sb-group">
              <p className="sb-group-label">
                Sheets of paper {sheets > 0 ? <span className="sb-muted">({sheets} cut)</span> : null}
              </p>
              <div className="sb-chip-grid">
                {COUNTS.map(n => (
                  <button
                    key={n}
                    type="button"
                    data-testid={`count-${n}`}
                    aria-pressed={design.count === n}
                    className="sb-choice-chip"
                    onClick={() => void shoebox.change({ count: n })}
                  >
                    {n === 0 ? 'Auto' : String(n)}
                  </button>
                ))}
              </div>
            </div>

            <div className="sb-group">
              <p className="sb-group-label">Paper edge</p>
              <div className="sb-chip-grid">
                {(Object.entries(looks.edges) as [EdgeId, string][]).map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    data-testid={`edge-${id}`}
                    aria-pressed={design.edge === id}
                    className="sb-choice-chip"
                    onClick={() => void shoebox.change({ edge: id })}
                  >
                    {label}
                  </button>
                ))}
                <button
                  type="button"
                  data-testid="wonky"
                  aria-pressed={design.wonky}
                  className="sb-choice-chip"
                  onClick={() => void shoebox.change({ wonky: !design.wonky })}
                >
                  Wonky
                </button>
              </div>
            </div>

            <div className="sb-group">
              <label className="sb-group-label" htmlFor="box-depth">
                Box depth <span className="sb-muted">({design.deep})</span>
              </label>
              <input
                id="box-depth"
                type="range"
                min={18}
                max={70}
                value={design.deep}
                data-testid="deep"
                className="sb-range"
                onChange={e => void shoebox.change({ deep: Number(e.target.value) }, false)}
              />
            </div>
          </>
        )}
      </div>
    </section>
  );
}
