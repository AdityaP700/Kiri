'use client';
import { useEffect, useRef, type RefObject } from 'react';
import { hands } from './hands';
import { Loop } from './loop';
import { ScissorsLine } from './scissors-line';
import { StarShape } from './shapes';
import { shoebox } from './shoebox';
import { useShoebox } from './use-shoebox';

/** The box: its star, its tag, one canvas, and the line the scissors follow. */
export function PaperBox({ hero }: { hero: RefObject<HTMLElement | null> }) {
  const stage = useRef<HTMLDivElement>(null), frame = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null), seal = useRef<HTMLButtonElement>(null);
  const ratio = useShoebox(s => s.ratio), box = useShoebox(s => s.box), mine = useShoebox(s => s.photo === 'mine');
  const working = useShoebox(s => !!s.job), problem = useShoebox(s => s.problem);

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

  const open = box === 'open';
  return (
    <div className="stage" ref={stage}>
      <div className="frame" ref={frame} style={{ '--ratio': ratio } as React.CSSProperties}>
        <button ref={seal} type="button" className="seal" data-testid="seal" aria-label={open ? 'Close the box' : 'Pull to open'} aria-disabled={working}>
          <StarShape />
          <span className="seal-word" aria-hidden="true">Shut</span>
        </button>
        <span className="tag-wrap" aria-hidden="true"><span className="tag">Pull to open</span></span>
        <canvas
          ref={canvas} className="box" data-testid="box" role="img" tabIndex={open ? 0 : -1}
          aria-label={!open ? 'A folded paper box, shut' : `${mine ? 'Your photo' : 'A little wooden house'}, standing up in an open paper box. Arrow keys look around.`}
        />
        <ScissorsLine />
      </div>
    </div>
  );
}
