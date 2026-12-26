import { cutSheets, type Cut, type CutRequest } from './cut';
import type { CutterAnswer, CutterAsk } from './cut.worker';

// The page's side of the cutting worker: shrinking large photos and working out shapes, away from the page.
// If the worker cannot start, the same work is done here.

interface Waiting { ok(answer: CutterAnswer): void; no(error: unknown): void }

let worker: Worker | null = null, noWorker = false, lastId = 0;
const waiting = new Map<number, Waiting>();
const LOST = Symbol('worker lost');

function start(): Worker {
  const w = new Worker(new URL('./cut.worker.ts', import.meta.url), { type: 'module' });
  w.onmessage = ({ data }: MessageEvent<CutterAnswer>) => { const job = waiting.get(data.id); waiting.delete(data.id); job?.ok(data); };
  w.onerror = event => {
    event.preventDefault(); noWorker = true; worker = null; w.terminate();
    const left = [...waiting.values()]; waiting.clear(); left.forEach(job => job.no(LOST));
  };
  return w;
}

function ask(job: Omit<Extract<CutterAsk, { do: 'cut' }>, 'id'> | Omit<Extract<CutterAsk, { do: 'open' }>, 'id'>): Promise<CutterAnswer> {
  if (noWorker) return Promise.reject(LOST);
  const w = worker ??= start(), id = ++lastId;
  return new Promise((ok, no) => { waiting.set(id, { ok, no }); w.postMessage({ ...job, id }); });
}

export async function shapes(request: CutRequest): Promise<Cut> {
  try {
    const answer = await ask({ do: 'cut', request });
    if ('cut' in answer) return answer.cut;
    throw new Error('error' in answer ? answer.error : 'odd answer');
  } catch (e) { if (e === LOST) return cutSheets(request); throw e; }
}

/** Decodes and shrinks a large photo. Shrinking would hold up the page for a moment if done there. */
export async function decode(file: Blob, options: ImageBitmapOptions): Promise<ImageBitmap> {
  try {
    const answer = await ask({ do: 'open', file, options });
    if ('bitmap' in answer) return answer.bitmap;
    throw new Error('error' in answer ? answer.error : 'odd answer');
  } catch (e) { if (e === LOST) return createImageBitmap(file, options); throw e; }
}
