'use client';
import { useEffect, useState } from 'react';
import { useShoebox } from './use-shoebox';

const FETCH_BEATS = [
  'Warming up the paper studio · first time only',
  'Preparing local depth scissors · stays on your device',
  'Almost ready to cut your keepsake',
] as const;

const CRAFT_BEATS = [
  'Tracing your photo’s depth',
  'Separating foreground & sky',
  'Hand-cutting the paper layers',
  'Scoring the 3D origami folds',
  'Tucking it inside your keepsake',
] as const;

/**
 * Tactile paper-craft progress rail flush inside the plate's bottom edge.
 * Replaces technical millisecond/MB readouts with engaging craft story beats
 * and a smooth progress bar driven by real engine progress.
 */
export function PlateRail() {
  const job = useShoebox(s => s.job);
  const view = useShoebox(s => s.view);
  const problem = useShoebox(s => s.problem);

  const isFetching = !problem && job?.step === 'fetching';
  const isCrafting = !problem && !!job && job.step !== 'fetching';
  const [beatIdx, setBeatIdx] = useState(0);

  useEffect(() => {
    if (!isFetching && !isCrafting) {
      const t = setTimeout(() => setBeatIdx(0), 0);
      return () => clearTimeout(t);
    }
    const interval = isFetching ? 2400 : 1550;
    const id = window.setInterval(() => {
      setBeatIdx(i => i + 1);
    }, interval);
    return () => clearInterval(id);
  }, [isFetching, isCrafting]);

  if (isFetching) {
    const pct = Math.max(8, Math.min(96, (job?.part ?? 0) * 100));
    const line = FETCH_BEATS[beatIdx % FETCH_BEATS.length];
    return (
      <div className="sb-plate-rail sb-plate-rail-craft" role="status" aria-live="polite">
        <span className="sb-rail-items">
          <i className="sb-rail-pulse" aria-hidden="true" />
          <span key={line} className="sb-rail-beat">{line}</span>
        </span>
        <span className="sb-rail-bar" style={{ width: `${pct.toFixed(1)}%` }} aria-hidden="true" />
      </div>
    );
  }

  if (isCrafting) {
    const pct = Math.max(14, Math.min(98, (job?.at ?? 0.35) * 100));
    const stepOffset = job?.step === 'cutting' ? 2 : job?.step === 'looking' ? 1 : 0;
    const line = CRAFT_BEATS[(stepOffset + beatIdx) % CRAFT_BEATS.length];
    return (
      <div className="sb-plate-rail sb-plate-rail-craft" role="status" aria-live="polite">
        <span className="sb-rail-items">
          <i className="sb-rail-pulse" aria-hidden="true" />
          <span key={line} className="sb-rail-beat">{line}</span>
        </span>
        <span className="sb-rail-bar" style={{ width: `${pct.toFixed(1)}%` }} aria-hidden="true" />
      </div>
    );
  }

  return (
    <div className="sb-plate-rail" aria-label="Keepsake properties">
      <span className="sb-rail-items">
        <span>ON-DEVICE</span>
        <i className="sb-rail-dot" aria-hidden="true" />
        <span>8S LOOP</span>
        <i className="sb-rail-dot" aria-hidden="true" />
        <span>{view === 'b' ? 'SAVED LOCALLY' : 'FREE'}</span>
      </span>
    </div>
  );
}
