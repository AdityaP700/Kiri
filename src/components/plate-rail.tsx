'use client';
import { useEffect, useRef, useState } from 'react';
import { helperTotalBytes } from '@/engine';
import { useShoebox } from './use-shoebox';

const MB_FMT = new Intl.NumberFormat('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const MS_FMT = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });

/**
 * Byte-accurate, tabular-figure mono rail flush inside the plate's bottom edge.
 * Uses Number Ticker easing with an explicit prefers-reduced-motion branch.
 * Never shows a spinner, never fakes a timer, never guesses a total.
 */
export function PlateRail() {
  const job = useShoebox(s => s.job);
  const view = useShoebox(s => s.view);
  const problem = useShoebox(s => s.problem);
  const totalBytes = typeof window !== 'undefined' ? helperTotalBytes() : 0;
  const totalMB = totalBytes > 0 ? Math.ceil(totalBytes / 1e6) : 0;

  // Monotonic byte counter eased toward real part (direct set under reduced motion).
  const targetMB = job?.step === 'fetching' && totalBytes > 0 ? (job.part * totalBytes) / 1e6 : 0;
  const [shownMB, setShownMB] = useState(0);
  const maxSeenRef = useRef(0);

  useEffect(() => {
    if (job?.step !== 'fetching') {
      maxSeenRef.current = 0;
      const t = setTimeout(() => setShownMB(0), 0);
      return () => clearTimeout(t);
    }
    const nextTarget = Math.max(maxSeenRef.current, targetMB);
    maxSeenRef.current = nextTarget;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
      const t = setTimeout(() => setShownMB(nextTarget), 0);
      return () => clearTimeout(t);
    }
    let raf = 0;
    const step = () => {
      setShownMB(prev => {
        const diff = nextTarget - prev;
        if (Math.abs(diff) < 0.05) return nextTarget;
        raf = requestAnimationFrame(step);
        return prev + diff * 0.25;
      });
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [job?.step, targetMB]);

  // Real elapsed cut milliseconds for cached visits (skip display if < 120ms).
  const cutStartRef = useRef<number | null>(null);
  const [elapsedMs, setElapsedMs] = useState(0);

  useEffect(() => {
    if (!job || job.step === 'fetching') {
      cutStartRef.current = null;
      const t = setTimeout(() => setElapsedMs(0), 0);
      return () => clearTimeout(t);
    }
    if (cutStartRef.current === null) cutStartRef.current = performance.now();
    const id = window.setInterval(() => {
      if (cutStartRef.current !== null) {
        setElapsedMs(Math.round(performance.now() - cutStartRef.current));
      }
    }, 60);
    return () => clearInterval(id);
  }, [job]);

  const isFetching = !problem && job?.step === 'fetching';
  const isCutting = !problem && !!job && job.step !== 'fetching' && elapsedMs >= 120;

  if (isFetching) {
    const pct = Math.max(0, Math.min(100, (job?.part ?? 0) * 100));
    return (
      <div className="sb-plate-rail sb-plate-rail-progress" role="status" aria-live="polite">
        <span>FETCHING CUTTER</span>
        {totalMB > 0 && (
          <span>{MB_FMT.format(shownMB)} / {totalMB} MB</span>
        )}
        <span className="sb-rail-bar" style={{ width: `${pct.toFixed(1)}%` }} aria-hidden="true" />
      </div>
    );
  }

  if (isCutting) {
    return (
      <div className="sb-plate-rail" role="status" aria-live="polite">
        <span className="sb-rail-items">
          <span>CUTTING</span>
          <i className="sb-rail-dot" aria-hidden="true" />
          <span>{MS_FMT.format(elapsedMs)} MS</span>
        </span>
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
