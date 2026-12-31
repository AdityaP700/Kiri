import { applyPalette, GIFEncoder, quantize } from 'gifenc';
import { clip } from './clip';
import { draw, size, type Stack } from './draw';
import { MUSIC_TRACKS, type PlayableMusicId } from './music';
import { blankCanvas, free, pen } from './photo';
import { cancelled } from './signal';
import { EngineError, LOOP, type Design, type RecordOptions } from './types';

// Condensed 4.5-second looping GIF (480px wide, 14 fps) that unwraps, gently wobbles, and folds shut.
// Designed to stay under WhatsApp and X mobile GIF limits (~1.5-4.5 MB) with zero WASM and zero backend.

const GIF_WIDTH = 480;
const GIF_FPS = 14;
const GIF_SECONDS = 4.5;
const GIF_FRAMES = Math.round(GIF_SECONDS * GIF_FPS); // 63 frames
const GIF_DELAY_MS = Math.round(1000 / GIF_FPS);      // ~71ms -> 7 centiseconds
const GIF_COLORS = 192;

export async function recordGif(
  stack: Stack,
  design: Design,
  on: (part: number) => void,
  signal?: AbortSignal,
  { mark, music }: RecordOptions = {},
): Promise<File> {
  if (signal?.aborted) throw cancelled();
  if (typeof document !== 'undefined' && document.hidden) {
    throw new EngineError('recording', 'the page is hidden');
  }

  const full = size(stack.aspect);
  const width = GIF_WIDTH;
  const height = Math.max(2, Math.round((full.height / full.width) * width / 2) * 2);

  const stop = new AbortController();
  const failed = stop.signal;
  const hidden = () => { if (document.hidden) stop.abort(new EngineError('recording', 'the page was hidden')); };
  const quit = () => stop.abort(cancelled());
  document.addEventListener('visibilitychange', hidden);
  signal?.addEventListener('abort', quit, { once: true });

  const canvas = blankCanvas(width, height);
  const g = pen(canvas, { alpha: false });
  const bpm = music && music !== 'none' ? MUSIC_TRACKS[music as PlayableMusicId]?.bpm ?? 96 : 96;

  const pipe = new MessageChannel();
  const rest = () => new Promise<void>(ok => { pipe.port1.onmessage = () => ok(); pipe.port2.postMessage(0); });

  try {
    on(0);
    // 1. Build a single shared global palette from 3 representative frames (shut, open, sway)
    //    so LZW compresses tightly and colors never flicker across frames.
    const keyTimes = [0.05, 2.8, 4.8];
    const stride = 4; // sample every 4th pixel for fast palette construction
    const perFrame = Math.ceil((width * height) / stride);
    const sample = new Uint8Array(perFrame * keyTimes.length * 4);
    let out = 0;
    for (const t of keyTimes) {
      failed.throwIfAborted();
      draw(g, stack, design, clip(t, bpm), mark);
      const rgba = g.getImageData(0, 0, width, height).data;
      for (let p = 0; p < rgba.length && out + 3 < sample.length; p += stride * 4) {
        sample[out++] = rgba[p];
        sample[out++] = rgba[p + 1];
        sample[out++] = rgba[p + 2];
        sample[out++] = 255;
      }
      await rest();
    }
    const palette = quantize(sample.subarray(0, out), GIF_COLORS, { format: 'rgb565' });

    // 2. Render and encode each frame cleanly on the global palette.
    const gif = GIFEncoder();
    for (let i = 0; i < GIF_FRAMES; i++) {
      failed.throwIfAborted();
      const t = (i / GIF_FRAMES) * LOOP;
      draw(g, stack, design, clip(t, bpm), mark);
      const rgba = g.getImageData(0, 0, width, height).data;
      const index = applyPalette(rgba, palette, 'rgb565');
      gif.writeFrame(index, width, height, {
        palette: i === 0 ? palette : null,
        delay: GIF_DELAY_MS,
        repeat: 0,
      });
      on((i + 1) / GIF_FRAMES);
      await rest();
    }
    gif.finish();
    const bytes = gif.bytes();
    return new File([bytes], 'shoebox.gif', { type: 'image/gif' });
  } catch (e) {
    if (failed.aborted) {
      throw failed.reason instanceof EngineError ? failed.reason : new EngineError('recording', String(failed.reason));
    }
    throw e instanceof EngineError ? e : new EngineError('recording', e instanceof Error ? e.message : String(e));
  } finally {
    pipe.port1.close();
    document.removeEventListener('visibilitychange', hidden);
    signal?.removeEventListener('abort', quit);
    free(canvas);
  }
}
