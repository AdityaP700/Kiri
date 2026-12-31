import type { Depth } from './cut';
import { canRecord, clip, picture, record } from './clip';
import { COLLAGE_TEMPLATES, composeCollage, type CollageTemplate, type CollageTemplateId } from './collage';
import { depthOf, helperReady, NEWER } from './depth';
import { draw, seal, size } from './draw';
import { fonts } from './fonts';
import { recordGif } from './gif';
import { helperTotalBytes, prefetchHelper } from './helper';
import { looks } from './looks';
import { MUSIC_TRACKS, MUSIC_TRACK_LIST, loadMusicTrack, type MusicTrack, type MusicTrackId, type PlayableMusicId } from './music';
import { blankCanvas, free, loadImage, openPhoto, pen, print } from './photo';
import { PIXEL_PRESETS, PIXEL_PRESET_LIST, type PixelArtPresetId, type PixelPresetId } from './pixelize';
import { isPolaroidPreset, POLAROID_PRESETS, POLAROID_PRESET_LIST, type PolaroidPresetId } from './polaroid';
import { cutScene, ours, PaperScene, Source } from './scene';
import { asEngineError, check } from './signal';
import type { Design, Engine, Progress, SampleId, Scene } from './types';

export * from './types';
export {
  looks, helperTotalBytes, prefetchHelper,
  COLLAGE_TEMPLATES, composeCollage, type CollageTemplate, type CollageTemplateId,
  PIXEL_PRESETS, PIXEL_PRESET_LIST, type PixelArtPresetId, type PixelPresetId,
  isPolaroidPreset, POLAROID_PRESETS, POLAROID_PRESET_LIST, type PolaroidPresetId,
  MUSIC_TRACKS, MUSIC_TRACK_LIST, loadMusicTrack, type MusicTrack, type MusicTrackId, type PlayableMusicId,
};

let running: AbortController | null = null;

/** Zero-memory geometric depth fallback if ONNX WASM hits a mobile OOM; MediaPipe still cuts humans cleanly on top. */
function fallbackDepth(canvas: HTMLCanvasElement): Depth {
  const w = 96, h = Math.max(48, Math.round(96 * canvas.height / Math.max(1, canvas.width)));
  const d = new Float32Array(w * h);
  for (let y = 0; y < h; y++) {
    const v = y / Math.max(1, h - 1);
    for (let x = 0; x < w; x++) {
      const u = (x / Math.max(1, w - 1)) - 0.5;
      // Gentle ground-to-sky depth + subtle center focus
      d[y * w + x] = Math.min(0.75, 0.14 + v * 0.42 + Math.max(0, 0.18 - u * u * 0.45));
    }
  }
  return { d, w, h };
}

async function cutPhoto(file: Blob, design: Design, on: (p: Progress) => void, signal?: AbortSignal): Promise<Scene> {
  running?.abort(NEWER);
  const job = running = new AbortController(), quit = () => job.abort('asked');
  if (signal?.aborted) quit(); else signal?.addEventListener('abort', quit, { once: true });
  const tell = (p: Progress) => { if (!job.signal.aborted) on(p); };
  let kept: (HTMLCanvasElement | null)[] = [];
  try {
    check(job.signal);
    tell({ step: 'opening' });
    const opened = await openPhoto(file, job.signal);
    kept = [opened.canvas, opened.whole];
    let depth: Depth;
    try {
      depth = await depthOf(opened.canvas, tell, job.signal);
    } catch (e) {
      // Preserve explicit cancellation and offline helper-download errors; gracefully rescue WASM OOM / runtime errors.
      const err = asEngineError(e);
      if (err.code === 'cancelled' || err.code === 'helper-download') throw err;
      depth = fallbackDepth(opened.canvas);
    }
    tell({ step: 'cutting' });
    const scene = await cutScene(new Source(opened.canvas, depth, opened.whole), opened.aspect, design, job.signal);
    kept = [];
    return scene;
  } catch (e) {
    throw asEngineError(e);
  } finally {
    kept.forEach(c => c && free(c));
    signal?.removeEventListener('abort', quit);
    if (running === job) running = null;
  }
}

const samples = new Map<SampleId, Promise<[HTMLImageElement, HTMLImageElement]>>();

async function cutSample(id: SampleId, design: Design, preset: PixelPresetId = 'original'): Promise<Scene> {
  try {
    let files = samples.get(id);
    if (!files) {
      samples.set(id, files = Promise.all([loadImage(`/samples/${id}.jpg`), loadImage(`/samples/${id}-depth.png`)]));
      files.catch(() => samples.delete(id));
    }
    const [img, map] = await files;
    const { canvas, aspect, crop } = print(img, img.width, img.height), k = map.width / img.width;
    const t = blankCanvas(Math.round(crop.w * k), Math.round(crop.h * k)), x = pen(t);
    x.drawImage(map, crop.x * k, crop.y * k, crop.w * k, crop.h * k, 0, 0, t.width, t.height);
    const { data } = x.getImageData(0, 0, t.width, t.height), depth: Depth = { d: new Float32Array(data.length / 4), w: t.width, h: t.height };
    for (let i = 0; i < depth.d.length; i++) depth.d[i] = data[i * 4] / 255;
    free(t);
    return await cutScene(new Source(canvas, depth), aspect, design, undefined, preset);
  } catch (e) { throw asEngineError(e); }
}

function blank(aspect = 1): Scene {
  const image = blankCanvas(2, 2), x = pen(image);
  x.fillStyle = '#fffaf0'; x.fillRect(0, 0, 2, 2);
  return new PaperScene(aspect, [{ image, shadow: null }]);
}

async function recut(scene: Scene, design: Design, preset: PixelPresetId = 'original'): Promise<Scene> {
  try {
    const old = ours(scene);
    if (old.disposed) throw new Error('this scene was disposed');
    return old.source ? await cutScene(old.source, old.aspect, design, undefined, preset) : blank(old.aspect);
  } catch (e) { throw asEngineError(e); }
}

/** Non-destructively re-cuts an existing scene with a chosen pixel-art preset (always from the original in-memory source). */
export async function pixelizeScene(scene: Scene, design: Design, preset: PixelPresetId): Promise<Scene> {
  return recut(scene, design, preset);
}

export const engine: Engine = {
  cutPhoto, cutSample, recut, blank, helperReady, size,
  draw: (ctx, scene, design, view) => draw(ctx, ours(scene), design, view),
  seal, fonts, clip, canRecord,
  async record(scene, design, on, signal, options) {
    let release = () => {};
    try { release = ours(scene).hold(); return await record(ours(scene), design, on, signal, options); }
    catch (e) { throw asEngineError(e); }
    finally { release(); }
  },
  async gif(scene, design, on, signal, options) {
    let release = () => {};
    try { release = ours(scene).hold(); await fonts(); return await recordGif(ours(scene), design, on, signal, options); }
    catch (e) { throw asEngineError(e); }
    finally { release(); }
  },
  async picture(scene, design, options) {
    let release = () => {};
    try { release = ours(scene).hold(); await fonts(); return await picture(ours(scene), design, options); }
    catch (e) { throw asEngineError(e); }
    finally { release(); }
  },
};
