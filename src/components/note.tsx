'use client';
import { problems, type ProblemKind } from '@/content/words';
import { shoebox } from './shoebox';
import { useShoebox } from './use-shoebox';

/** A kind note when something went wrong. Always one thing to do next. */
export function Note({ kind, onChoose, onRetry }: { kind: ProblemKind; onChoose: () => void; onRetry: () => void }) {
  const mine = useShoebox(s => s.photo === 'mine'), { title, line, again, button } = problems[kind];
  return (
    <div className="note-wrap">
      <div className="note on-paper">
        <div role="alert" data-testid="photo-problem">
          <p className="big trouble">{title}</p>
          <p>{line}</p>
        </div>
        <button type="button" className="btn loud on-sheet" onClick={again ? onRetry : onChoose}>{button}</button>
        <button type="button" className="btn link" onClick={shoebox.dismiss}>{mine ? 'Keep the one I have' : 'Never mind'}</button>
      </div>
    </div>
  );
}
