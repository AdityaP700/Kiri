'use client';
import { useEffect, useRef, useState, type RefObject } from 'react';
import { hands } from './hands';
import { Loop } from './loop';
import { ScissorsLine } from './scissors-line';
import { StarShape } from './shapes';
import { shoebox } from './shoebox';
import { useShoebox } from './use-shoebox';

/** The box: its star, inline editable ribbon, one canvas, and the line the scissors follow. */
export function PaperBox({ hero }: { hero: RefObject<HTMLElement | null> }) {
  const stage = useRef<HTMLDivElement>(null), frame = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null), seal = useRef<HTMLButtonElement>(null);
  const ribbonInput = useRef<HTMLInputElement>(null);
  const ratio = useShoebox(s => s.ratio), box = useShoebox(s => s.box), mine = useShoebox(s => s.photo === 'mine');
  const working = useShoebox(s => !!s.job), problem = useShoebox(s => s.problem);
  const line = useShoebox(s => s.design.line);
  const [editingRibbon, setEditingRibbon] = useState(false);

  useEffect(() => {
    if (!hero.current || !stage.current || !frame.current || !canvas.current || !seal.current) return;
    const parts = { hero: hero.current, stage: stage.current, frame: frame.current, canvas: canvas.current, seal: seal.current };
    const loop = new Loop(parts, shoebox), rest = loop.start(), letGo = hands(parts, shoebox, loop);
    void shoebox.start();
    return () => { letGo(); rest(); };
  }, [hero]);

  // One small shake when something went wrong.
  useEffect(() => {
    if (!problem || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const swing = [0, -4, 4, -4, 4, -4, 0].map(x => `translateX(${x}px)`);
    frame.current?.animate({ transform: swing }, { duration: 300 });
  }, [problem]);

  useEffect(() => {
    if (editingRibbon) {
      ribbonInput.current?.focus();
      ribbonInput.current?.select();
    }
  }, [editingRibbon]);

  const open = box === 'open';
  return (
    <div className="stage" ref={stage}>
      <div className="frame" ref={frame} style={{ '--ratio': ratio } as React.CSSProperties}>
        <button ref={seal} type="button" className="seal" data-testid="seal" aria-label={open ? 'Close the box' : 'Open the box'} aria-disabled={working}>
          <StarShape />
          <span className="seal-word" aria-hidden="true">Shut</span>
        </button>
        <canvas
          ref={canvas} className="box" data-testid="box" role="img" tabIndex={open ? 0 : -1}
          aria-label={!open ? 'A folded paper box, shut' : `${mine ? 'Your photo' : 'A keepsake postcard'}, standing up in an open paper box. Arrow keys look around.`}
        />
        {!working && (
          editingRibbon ? (
            <input
              ref={ribbonInput}
              type="text"
              className="sb-ribbon-inline-input"
              maxLength={48}
              dir="auto"
              aria-label="Edit ribbon message"
              placeholder="Write your message…"
              value={line}
              onChange={e => void shoebox.change({ line: e.target.value }, false)}
              onBlur={() => setEditingRibbon(false)}
              onKeyDown={e => {
                if (e.key === 'Enter' || e.key === 'Escape') {
                  e.preventDefault();
                  setEditingRibbon(false);
                }
              }}
            />
          ) : (
            <button
              type="button"
              className="sb-ribbon-hit"
              aria-label="Click to edit ribbon message"
              title="Click to edit message"
              onClick={e => {
                e.stopPropagation();
                setEditingRibbon(true);
              }}
            />
          )
        )}
        <ScissorsLine />
      </div>
    </div>
  );
}
