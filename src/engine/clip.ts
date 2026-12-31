import { draw, size, type Stack } from './draw';
import { clamp, smooth } from './folds';
import { mp4, type AudioTrack, type Track } from './mp4';
import { loadMusicTrack, type LoadedMusic } from './music';
import { blankCanvas, free, pen } from './photo';
import { cancelled } from './signal';
import { EngineError, LOOP, type Design, type RecordOptions, type View } from './types';

// The clip: opens, looks around (with optional subtle beat-synced wobble), folds shut, so it loops without a jump.

export function clip(second: number, bpm = 0): View {
  const t = (second % LOOP + LOOP) % LOOP;
  const open = t < 4 ? clamp((t - .25) / 1.9) : 1 - clamp((t - 6.5) / 1.35);
  const look = smooth(clamp((t - 1.4) / .8) * clamp((7.2 - t) / .8));
  const a = (t - 1.4) / 5.4 * Math.PI * 2;
  let wx = 0, wy = 0;
  if (bpm > 0 && look > 0) {
    // Integer beats per 8s loop ensures exact periodicity: clip(0, bpm) === clip(8, bpm).
    const beats = Math.max(4, Math.round((bpm * LOOP) / 60));
    const phase = (t / LOOP) * beats * Math.PI * 2;
    wx = Math.sin(phase * 0.5) * 0.085;
    wy = Math.sin(phase) * 0.07;
  }
  return {
    open,
    x: look ? look * (Math.sin(a) * .92 + wx) : 0,
    y: look ? look * (Math.sin(a * 2) * .32 + wy) : 0,
    t,
    ground: true,
  };
}

const FPS = 30, RATE = 6e6;
const H264 = ['avc1.640028', 'avc1.4D0028', 'avc1.42E028'];
const TYPES = [...H264.map(c => `video/mp4;codecs=${c}`), 'video/webm;codecs=vp9', 'video/webm', 'video/mp4'];

function liveType(): string | null {
  if (typeof MediaRecorder === 'undefined' || typeof HTMLCanvasElement === 'undefined' || !('captureStream' in HTMLCanvasElement.prototype)) return null;
  return TYPES.find(t => MediaRecorder.isTypeSupported(t)) ?? null;
}
const canEncode = () => typeof VideoEncoder !== 'undefined' && typeof VideoFrame !== 'undefined';

export function canRecord(): 'mp4' | 'webm' | null {
  const type = liveType();
  if (type) return type.includes('mp4') ? 'mp4' : 'webm';
  return canEncode() ? 'mp4' : null;
}

interface Film {
  canvas: HTMLCanvasElement;
  frame(t: number): void;
  on(part: number): void;
  failed: AbortSignal;
  audio?: AudioTrack | null;
  rawAudio?: ArrayBuffer | null;
}

const recording = (why: unknown) => why instanceof EngineError ? why : new EngineError('recording', why instanceof Error ? why.message : String(why));
/** Rejects as soon as the clip was cancelled or the page hidden. */
const failure = (signal: AbortSignal) => new Promise<never>((_, no) => {
  if (signal.aborted) no(signal.reason); else signal.addEventListener('abort', () => no(signal.reason), { once: true });
});

async function encoderFor(width: number, height: number, bitrate = RATE): Promise<VideoEncoderConfig | null> {
  if (!canEncode()) return null;
  for (const codec of H264) {
    // Prefer hardware H.264 encoder first for 3-5x faster mobile encoding, then fall back to default.
    for (const hardwareAcceleration of ['prefer-hardware', 'no-preference'] as const) {
      const config: VideoEncoderConfig = { codec, width, height, bitrate, framerate: FPS, hardwareAcceleration, avc: { format: 'avc' } };
      try { if ((await VideoEncoder.isConfigSupported(config)).supported) return config; } catch { /* try the next one */ }
    }
  }
  return null;
}

/** Frame by frame, so a slow phone takes longer instead of dropping frames or losing the end. */
async function encode(config: VideoEncoderConfig, { canvas, frame, on, failed, audio }: Film): Promise<File> {
  // Encoders start out coarse, so they first get a few pictures that are thrown away.
  const total = LOOP * FPS, warm = 10, frames: Track['frames'] = [];
  let description: Uint8Array | null = null, color: VideoColorSpaceInit | null = null, last = -1, seen = 0, broke: (e: unknown) => void = () => {};
  const broken = new Promise<never>((_, no) => { broke = no; });
  broken.catch(() => {});
  const stopped = failure(failed); stopped.catch(() => {});
  const encoder = new VideoEncoder({
    output(chunk, extra) {
      const given = extra?.decoderConfig;
      if (given?.description) {
        const d = given.description;
        description = d instanceof ArrayBuffer || d instanceof SharedArrayBuffer ? new Uint8Array(d.slice(0)) : new Uint8Array(d.buffer, d.byteOffset, d.byteLength).slice();
        color = given.colorSpace ?? null;
      }
      if (chunk.timestamp <= last) broke(new Error('frames out of order'));
      last = chunk.timestamp;
      if (seen++ < warm) return;
      const data = new Uint8Array(chunk.byteLength); chunk.copyTo(data);
      frames.push({ data, key: chunk.type === 'key' });
    },
    error: e => broke(e),
  });
  try {
    encoder.configure(config);
    const pipe = new MessageChannel();   // unlike timers, not slowed down by the browser
    const rest = () => new Promise<void>(ok => { pipe.port1.onmessage = () => ok(); pipe.port2.postMessage(0); });
    for (let i = -warm; i < total; i++) {
      frame(Math.max(0, i / FPS));
      const picture = new VideoFrame(canvas, { timestamp: Math.round((i + warm) * 1e6 / FPS), duration: Math.round(1e6 / FPS), alpha: 'discard' });
      try { encoder.encode(picture, { keyFrame: i === -warm || i >= 0 && i % (FPS * 2) === 0 || i === total - 3 }); } finally { picture.close(); }
      if (i >= 0) on(i / total);
      do await Promise.race([rest(), broken, stopped]); while (encoder.encodeQueueSize > 3 && await Promise.race([new Promise<true>(ok => setTimeout(ok, 4, true)), broken, stopped]));
    }
    pipe.port1.close();
    await Promise.race([encoder.flush(), broken, stopped]);
  } finally { if (encoder.state !== 'closed') encoder.close(); }
  if (!description || frames.length !== total) throw new Error(`got ${frames.length} of ${total} frames`);
  on(1);
  return new File([mp4({ width: canvas.width, height: canvas.height, fps: FPS, description, color, frames, audio })], 'shoebox.mp4', { type: 'video/mp4' });
}

/** For browsers without an encoder of their own to offer: films the canvas while it plays. */
async function film(type: string, { canvas, frame, on, failed, rawAudio }: Film): Promise<File> {
  frame(0);
  const stream = canvas.captureStream(FPS), parts: Blob[] = [];
  let audioCtx: AudioContext | null = null;
  let audioSource: AudioBufferSourceNode | null = null;
  try {
    if (rawAudio && typeof AudioContext !== 'undefined') {
      try {
        audioCtx = new AudioContext();
        const decoded = await audioCtx.decodeAudioData(rawAudio.slice(0));
        const dest = audioCtx.createMediaStreamDestination();
        audioSource = audioCtx.createBufferSource();
        audioSource.buffer = decoded;
        audioSource.connect(dest);
        dest.stream.getAudioTracks().forEach(t => stream.addTrack(t));
      } catch {
        audioCtx?.close().catch(() => {});
        audioCtx = null;
        audioSource = null;
      }
    }
    const recorder = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: RATE });
    recorder.ondataavailable = e => { if (e.data.size) parts.push(e.data); };
    const ended = new Promise<void>(ok => { recorder.onstop = () => ok(); });
    const broken = new Promise<never>((_, no) => { recorder.onerror = () => no(new Error('the recorder stopped')); });
    let handle = 0;
    const played = new Promise<void>((ok, no) => {
      let start = 0;
      const step = (now: number) => {
        start ||= now;
        const t = (now - start) / 1000;
        try { frame(Math.min(t, LOOP)); on(Math.min(1, t / LOOP)); } catch (e) { return no(e); }
        if (t >= LOOP) ok(); else handle = requestAnimationFrame(step);
      };
      handle = requestAnimationFrame(step);
    });
    recorder.start();
    audioSource?.start(0);
    try { await Promise.race([played, broken, failure(failed)]); }
    finally {
      cancelAnimationFrame(handle);
      try { audioSource?.stop(); } catch { /* already stopped */ }
      if (recorder.state !== 'inactive') { recorder.stop(); await ended; }
    }
  } finally {
    stream.getTracks().forEach(track => track.stop());
    audioCtx?.close().catch(() => {});
  }
  if (!parts.length) throw new Error('nothing was recorded');
  return new File(parts, type.includes('mp4') ? 'shoebox.mp4' : 'shoebox.webm', { type: type.split(';')[0] });
}

/** A little to one side, so the depth shows. */
const STILL: View = { open: 1, x: .3, y: -.12, t: 2, ground: true };

export async function picture(stack: Stack, design: Design, { mark }: RecordOptions = {}): Promise<File> {
  const { width, height } = size(stack.aspect), canvas = blankCanvas(width, height);
  try {
    draw(pen(canvas, { alpha: false }), stack, design, STILL, mark);
    const blob = await new Promise<Blob | null>(ok => canvas.toBlob(ok, 'image/png'));
    if (!blob) throw new EngineError('recording', 'no picture came out');
    return new File([blob], 'shoebox.png', { type: 'image/png' });
  } finally { free(canvas); }
}

/** Records on a canvas of its own, so the page can keep showing the box. */
export async function record(stack: Stack, design: Design, on: (part: number) => void, signal?: AbortSignal, { mark, music }: RecordOptions = {}): Promise<File> {
  if (signal?.aborted) throw cancelled();
  if (document.hidden) throw new EngineError('recording', 'the page is hidden');
  const full = size(stack.aspect);
  // On mobile phones, encode at crisp 720p (2.25x fewer pixels per frame = ~3x faster recording & smaller WhatsApp file).
  const isMobile = typeof window !== 'undefined' && (window.matchMedia?.('(pointer: coarse)').matches && window.innerWidth <= 768);
  const width = isMobile ? 720 : full.width;
  const height = isMobile ? Math.max(2, Math.round((full.height / full.width) * 720 / 2) * 2) : full.height;
  const bitrate = isMobile ? 3.5e6 : RATE;
  const type = liveType(), stop = new AbortController(), failed = stop.signal;
  const hidden = () => { if (document.hidden) stop.abort(new EngineError('recording', 'the page was hidden')); }, quit = () => stop.abort(cancelled());
  document.addEventListener('visibilitychange', hidden); signal?.addEventListener('abort', quit, { once: true });
  const canvas = blankCanvas(width, height), g = pen(canvas, { alpha: false });
  let loaded: LoadedMusic | null = null;
  if (music && music !== 'none') {
    try { loaded = await loadMusicTrack(music); } catch { loaded = null; }
  }
  const bpm = loaded?.track.bpm ?? 0;
  let reached = 0;
  const job: Film = {
    canvas, failed,
    frame: t => draw(g, stack, design, clip(t, bpm), mark),
    on(part) { if (part >= reached) on(reached = part); },
    audio: loaded?.audio ?? null,
    rawAudio: loaded?.raw ?? null,
  };
  try {
    const config = await encoderFor(width, height, bitrate);
    failed.throwIfAborted();
    if (config) try { return await encode(config, job); } catch (e) { if (failed.aborted || !type) throw e; }
    if (!type) throw new Error('this browser cannot record');
    return await film(type, job);
  } catch (e) { throw recording(failed.aborted ? failed.reason : e); }
  finally { document.removeEventListener('visibilitychange', hidden); signal?.removeEventListener('abort', quit); free(canvas); }
}
