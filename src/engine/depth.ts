import type { Depth } from './cut';
import type { DepthAnswer, DepthAsk } from './depth.worker';
import { helperCached, helperFiles } from './helper';
import { blankCanvas, free, pen } from './photo';
import { cancelled } from './signal';
import { EngineError, type Progress } from './types';

// The page's side of the depth worker. One worker, kept for the next photo, so that works without a network.

interface Job { ok(d: Depth): void; no(e: EngineError): void; on(p: Progress): void }

let worker: Worker | null = null, alive = false, ready = false, lastId = 0;
const jobs = new Map<number, Job>();

function stop(error: EngineError): void {
  worker?.terminate(); worker = null; alive = ready = false;
  const left = [...jobs.values()]; jobs.clear(); left.forEach(j => j.no(error));
}

function start(): Worker {
  const w = new Worker(new URL('./depth.worker.ts', import.meta.url), { type: 'module' });
  w.onmessage = ({ data: m }: MessageEvent<DepthAnswer>) => {
    if (w !== worker) return;
    alive = true;
    if (m.step === 'fetching') jobs.forEach(j => j.on({ step: 'fetching', part: m.part }));
    else if (m.step === 'ready') ready = true;
    else if (m.step === 'looking') jobs.get(m.id)?.on({ step: 'looking' });
    else if (m.step === 'failed') stop(new EngineError(m.code, m.message));
    else { const job = jobs.get(m.id); jobs.delete(m.id); job?.ok({ d: m.depth, w: m.w, h: m.h }); }
  };
  w.onerror = event => {
    event.preventDefault();
    // Silent until now means its own file could not be fetched.
    if (w === worker) stop(new EngineError(alive ? 'unknown' : 'helper-download', event.message || 'worker did not start'));
  };
  return w;
}

/** Whether the signal was aborted because a newer photo came, in which case a download keeps going for it. */
export const NEWER = 'newer';

export function depthOf(photo: HTMLCanvasElement, on: (p: Progress) => void, signal: AbortSignal): Promise<Depth> {
  if (signal.aborted) return Promise.reject(cancelled());
  // ViT self-attention scales quadratically with patches: 224px on mobile is ~5x faster than 350px while keeping clean paper-cut layers.
  const isMobile = typeof window !== 'undefined' && (window.matchMedia?.('(pointer: coarse)').matches || window.innerWidth <= 768);
  const maxDim = isMobile ? 224 : 350;
  const k = maxDim / Math.max(photo.width, photo.height), w = Math.max(56, Math.round(photo.width * k / 14) * 14), h = Math.max(56, Math.round(photo.height * k / 14) * 14);
  const small = blankCanvas(w, h), x = pen(small, { willReadFrequently: true });
  x.imageSmoothingQuality = 'high'; x.drawImage(photo, 0, 0, w, h);
  const { data: rgba } = x.getImageData(0, 0, w, h); free(small);
  const asked = worker ??= start(), id = ++lastId;
  return new Promise<Depth>((ok, no) => {
    const quit = () => {
      jobs.delete(id); no(cancelled());
      if (signal.reason !== NEWER && !ready && !jobs.size && asked === worker) stop(cancelled());   // nobody wants the download any more
    };
    const done = () => signal.removeEventListener('abort', quit);
    signal.addEventListener('abort', quit, { once: true });
    jobs.set(id, { ok: d => { done(); ok(d); }, no: e => { done(); no(e); }, on });
    asked.postMessage({ id, rgba, w, h, files: helperFiles() } satisfies DepthAsk, [rgba.buffer]);
  });
}

export const helperReady = async (): Promise<boolean> => ready || helperCached(helperFiles());
