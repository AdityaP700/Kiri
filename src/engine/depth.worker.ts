import * as ort from 'onnxruntime-web/wasm';
import { getHelper, type HelperFile } from './helper';
import { EngineError, type EngineErrorCode } from './types';

// Reads one small copy of a photo and answers with near and far. Everything happens on this device.

export interface DepthAsk { id: number; rgba: Uint8ClampedArray; w: number; h: number; files: HelperFile[] }
export type DepthAnswer =
  | { step: 'fetching'; part: number }
  | { step: 'ready' }
  | { step: 'looking'; id: number }
  | { step: 'done'; id: number; depth: Float32Array; w: number; h: number }
  | { step: 'failed'; code: EngineErrorCode; message: string };

const say = (answer: DepthAnswer, transfer: Transferable[] = []) => self.postMessage(answer, { transfer });

let session: Promise<ort.InferenceSession> | null = null, latest = 0, queue: Promise<void> = Promise.resolve();

async function load(files: HelperFile[]): Promise<ort.InferenceSession> {
  let told = -1;
  const [model, wasm] = await getHelper(files, part => { if (part === 1 || part - told >= .004) { told = part; say({ step: 'fetching', part }); } });
  ort.env.logLevel = 'error';
  ort.env.wasm.wasmBinary = wasm;
  // Multi-threaded WASM multiplies arena RAM on 4-6 GB Android phones & iOS Safari (which omits deviceMemory).
  // Use 1 thread on touch/<=6 GB devices so inference stays well within mobile browser RAM limits.
  const mem = (navigator as Navigator & { deviceMemory?: number }).deviceMemory;
  const isTouch = typeof navigator !== 'undefined' && (navigator.maxTouchPoints ?? 0) > 1;
  const lowRam = isTouch || (typeof mem === 'number' && mem <= 6);
  ort.env.wasm.numThreads = self.crossOriginIsolated && !lowRam ? Math.min(4, navigator.hardwareConcurrency || 1) : 1;
  const made = await ort.InferenceSession.create(model, { executionProviders: ['wasm'] });
  ort.env.wasm.wasmBinary = undefined;
  say({ step: 'ready' });
  return made;
}

const MEAN = [.485, .456, .406], STD = [.229, .224, .225];

async function answer({ id, rgba, w, h, files }: DepthAsk): Promise<void> {
  const s = await (session ??= load(files));
  if (id !== latest) return;   // a newer photo is waiting
  say({ step: 'looking', id });
  const n = w * h, x = new Float32Array(3 * n);
  for (let i = 0; i < n; i++) for (let c = 0; c < 3; c++) x[c * n + i] = (rgba[i * 4 + c] / 255 - MEAN[c]) / STD[c];
  const out = await s.run({ pixel_values: new ort.Tensor('float32', x, [1, 3, h, w]) }), { data } = out.predicted_depth;
  if (!(data instanceof Float32Array)) throw new Error('unexpected answer');
  const depth = Float32Array.from(data);
  say({ step: 'done', id, depth, w, h }, [depth.buffer]);
}

self.onmessage = ({ data }: MessageEvent<DepthAsk>) => {
  latest = data.id;
  queue = queue.then(() => answer(data)).catch((e: unknown) => {
    // The page throws this worker away after a failure and starts a fresh one next time.
    say({ step: 'failed', code: e instanceof EngineError ? e.code : 'unknown', message: e instanceof Error ? e.message : String(e) });
  });
};
