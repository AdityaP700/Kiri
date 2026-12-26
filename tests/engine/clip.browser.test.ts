import { beforeAll, expect, it, vi } from 'vitest';
import { commands } from 'vitest/browser';
import { engine, looks, type Design, type Scene } from '@/engine';
import { canvasOf, difference, penOf } from './help';

vi.setConfig({ testTimeout: 90_000 });
const design: Design = { ...looks.ready[0].style, line: 'Happy New Year' };
let scene: Scene;
beforeAll(async () => { await engine.fonts(); scene = await engine.cutSample('boats', design); });

it('records an 8 second clip of the right size that starts and ends the same', async () => {
  const kind = engine.canRecord(); expect(kind).not.toBeNull();
  const parts: number[] = [], file = await engine.record(scene, design, p => parts.push(p), undefined, { mark: 'shoebox.example' });
  expect(file.name).toBe(`shoebox.${kind}`); expect(file.type).toBe(`video/${kind}`); expect(file.size).toBeGreaterThan(50_000);
  expect(parts[0]).toBe(0); expect(parts.at(-1)).toBe(1); expect(parts).toEqual([...parts].sort((a, b) => a - b));
  const bytes = new Uint8Array(await file.arrayBuffer()); let text = ''; for (let i = 0; i < bytes.length; i += 8190) text += btoa(String.fromCharCode(...bytes.subarray(i, i + 8190)));
  await commands.writeFile(`.tmp/${file.name}`, text, 'base64');

  const video = document.createElement('video'); video.muted = true; video.src = URL.createObjectURL(file);
  await new Promise((ok, no) => { video.onloadeddata = ok; video.onerror = no; });
  const { width, height } = engine.size(scene.aspect);
  expect([video.videoWidth, video.videoHeight]).toEqual([width, height]); expect(width % 2 + height % 2).toBe(0);
  const seek = (t: number) => new Promise<HTMLCanvasElement>(ok => { video.onseeked = () => { const c = canvasOf(width, height); penOf(c).drawImage(video, 0, 0); ok(c); }; video.currentTime = t; });
  await seek(60); const length = video.currentTime;
  expect(length).toBeGreaterThan(7.6); expect(length).toBeLessThan(8.6);
  const first = await seek(.001), last = await seek(length - .05), middle = await seek(4);
  expect(difference(first, last).mean).toBeLessThan(1.5); expect(difference(first, middle).mean).toBeGreaterThan(5);
  URL.revokeObjectURL(video.src);
});

it('films the canvas where the browser has no encoder to offer', async () => {
  vi.stubGlobal('VideoEncoder', undefined);
  try {
    const file = await engine.record(scene, design, () => {});
    expect(file.name).toBe(`shoebox.${engine.canRecord()}`); expect(file.size).toBeGreaterThan(20_000);
    vi.stubGlobal('MediaRecorder', undefined);
    expect(engine.canRecord()).toBeNull();
    await expect(engine.record(scene, design, () => {})).rejects.toMatchObject({ name: 'EngineError', code: 'recording' });
  } finally { vi.unstubAllGlobals(); }
});

it('the mark is a small tag in the top right corner, and only when asked', async () => {
  const { draw } = await import('@/engine/draw'), { ours } = await import('@/engine/scene');
  const { width, height } = engine.size(scene.aspect), shot = (mark?: string) => { const c = canvasOf(width, height); draw(penOf(c), ours(scene), design, engine.clip(4), mark); return c; };
  const plain = shot(), marked = shot('shoebox.example');
  expect(difference(plain, shot('  ')).worst).toBe(0);
  const p = penOf(plain).getImageData(0, 0, width, height).data, q = penOf(marked).getImageData(0, 0, width, height).data;
  let left = width, bottom = 0, changed = 0;
  for (let i = 0; i < p.length; i += 4) if (p[i] !== q[i] || p[i + 1] !== q[i + 1]) { changed++; left = Math.min(left, i / 4 % width); bottom = Math.max(bottom, Math.floor(i / 4 / width)); }
  expect(changed).toBeGreaterThan(1000); expect(left).toBeGreaterThan(width / 2); expect(bottom).toBeLessThan(108);
});

it('can be cancelled, and keeps the paper of a scene thrown away meanwhile', async () => {
  const gone = new AbortController(); gone.abort();
  await expect(engine.record(scene, design, () => {}, gone.signal)).rejects.toMatchObject({ name: 'EngineError', code: 'cancelled' });
  const mine = await engine.recut(scene, design), stop = new AbortController(), wait = engine.record(mine, design, p => { if (p > .1) stop.abort(); }, stop.signal);
  mine.dispose(); expect(mine.sheets).toBeGreaterThan(1);
  await expect(wait).rejects.toMatchObject({ code: 'cancelled' });
  expect(mine.sheets).toBe(0);
});

it('stops when the page is hidden', async () => {
  let hidden = false; vi.spyOn(document, 'hidden', 'get').mockImplementation(() => hidden);
  await expect(engine.record(scene, design, p => { if (p > .05 && !hidden) { hidden = true; document.dispatchEvent(new Event('visibilitychange')); } })).rejects.toMatchObject({ name: 'EngineError', code: 'recording' });
  await expect(engine.record(scene, design, () => {})).rejects.toMatchObject({ code: 'recording' });
  vi.restoreAllMocks();
});

it('makes a still of the open box', async () => {
  const file = await engine.picture(scene, design, { mark: 'shoebox.example' }), { width, height } = engine.size(scene.aspect);
  expect(file.name).toBe('shoebox.png'); expect(file.type).toBe('image/png');
  const got = await createImageBitmap(file); expect([got.width, got.height]).toEqual([width, height]); got.close();
  const gone = await engine.cutSample('house', design); const wait = engine.picture(gone, design); gone.dispose();
  expect((await wait).size).toBeGreaterThan(50_000);
});
