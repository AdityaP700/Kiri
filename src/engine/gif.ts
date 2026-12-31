import { applyPalette, GIFEncoder, quantize } from 'gifenc';
import { clip } from './clip';
import { draw, size, type Stack } from './draw';
import { MUSIC_TRACKS, type PlayableMusicId } from './music';
import { blankCanvas, free, pen } from './photo';
import { cancelled } from './signal';
import { EngineError, LOOP, type Design, type RecordOptions } from './types';

// Condensed looping GIF that unwraps, gently wobbles, and folds shut.
// Tuned for fast, zero-freeze encoding on Android/iOS phones and in-app browsers
// using software-backed readback (willReadFrequently) and rgb444 LUT quantization.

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

  const isMobile = typeof window !== 'undefined'
    && (window.matchMedia?.('(pointer: coarse)').matches && window.innerWidth <= 768);

  const width = isMobile ? 360 : 480;
  const fps = isMobile ? 10 : 12;
  const seconds = isMobile ? 4.0 : 4.5;
  const totalFrames = Math.round(seconds * fps);
  const delayMs = Math.round(1000 / fps);
  const colors = isMobile ? 128 : 160;

  const full = size(stack.aspect);
  const height = Math.max(2, Math.round((full.height / full.width) * width / 2) * 2);

  const stop = new AbortController();
  const failed = stop.signal;
  const hidden = () => { if (document.hidden) stop.abort(new EngineError('recording', 'the page was hidden')); };
  const quit = () => stop.abort(cancelled());
  document.addEventListener('visibilitychange', hidden);
  signal?.addEventListener('abort', quit, { once: true });

  const canvas = blankCanvas(width, height);
  // willReadFrequently keeps the 2D buffer in CPU RAM so getImageData never stalls the mobile GPU pipeline.
  const g = pen(canvas, { alpha: false, willReadFrequently: true });
  const bpm = music && music !== 'none' ? MUSIC_TRACKS[music as PlayableMusicId]?.bpm ?? 96 : 96;

  // Yield to the browser event loop so progress bars repaint smoothly and mobile WebView GC never stalls.
  const rest = () => new Promise<void>(ok => { setTimeout(ok, 0); });

  try {
    on(0.02);
    // 1. Build a single shared global palette from 3 representative frames (shut, open, sway)
    //    using rgb444 so LZW compresses tightly, colors never flicker, and quantization is ~5x faster.
    const keyTimes = [0.05, 2.8, 4.8];
    const stride = isMobile ? 6 : 4;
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
    const palette = quantize(sample.subarray(0, out), colors, { format: 'rgb444' });

    // 2. Render and encode each frame cleanly on the global palette.
    const gif = GIFEncoder();
    for (let i = 0; i < totalFrames; i++) {
      failed.throwIfAborted();
      const t = (i / totalFrames) * LOOP;
      draw(g, stack, design, clip(t, bpm), mark);
      const rgba = g.getImageData(0, 0, width, height).data;
      const index = applyPalette(rgba, palette, 'rgb444');
      gif.writeFrame(index, width, height, {
        palette: i === 0 ? palette : null,
        delay: delayMs,
        repeat: 0,
      });
      on((i + 1) / totalFrames);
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
    document.removeEventListener('visibilitychange', hidden);
    signal?.removeEventListener('abort', quit);
    free(canvas);
  }
}
