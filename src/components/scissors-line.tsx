'use client';
import { fetched, steps } from '@/content/words';
import { ScissorsShape } from './shapes';
import { shoebox } from './shoebox';
import { useShoebox } from './use-shoebox';

/** The dotted line where the ribbon was. Its length is the real progress. */
export function ScissorsLine() {
  const job = useShoebox(s => s.job);
  if (!job) return null;
  const words = job.step === 'fetching' ? `${steps.fetching}. ${fetched(job.part)}` : steps[job.step];
  return (
    <div
      className="line" data-testid="scissors" role="progressbar" aria-label="Cutting your photo" aria-valuemin={0} aria-valuemax={100}
      aria-valuenow={Math.round(job.at * 100)} aria-valuetext={words} data-snip={job.step !== 'fetching' && job.at < 1}
      style={{ '--at': job.at } as React.CSSProperties}
    >
      <span className="line-left" />
      <span className="line-scissors"><ScissorsShape /></span>
    </div>
  );
}

/** What is happening, where the print was. */
export function Working() {
  const step = useShoebox(s => s.job?.step), part = useShoebox(s => s.job?.part ?? 0);
  if (!step) return null;
  return (
    <div className="place working">
      <p className="big">{steps[step]}</p>
      {step === 'fetching' && <p>{fetched(part)}</p>}
      <button type="button" className="btn quiet" onClick={shoebox.stop}>Stop</button>
    </div>
  );
}
