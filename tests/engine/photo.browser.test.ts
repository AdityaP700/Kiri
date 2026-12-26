import { afterEach, describe, expect, it, vi } from 'vitest';
import { engine, looks, type Design, type EngineErrorCode, type Progress } from '@/engine';
import { CACHE, getHelper, helperCached, type HelperFile } from '@/engine/helper';
import { ours } from '@/engine/scene';
import { canvasOf, penOf } from './help';

vi.setConfig({ testTimeout: 180_000 });
const design: Design = { ...looks.ready[0].style, line: '' };
const code = (c: EngineErrorCode) => ({ name: 'EngineError', code: c });
const boats = async () => (await fetch('/samples/boats.jpg')).blob();
const cut = (file: Blob, on: (p: Progress) => void = () => {}, signal?: AbortSignal) => engine.cutPhoto(file, design, on, signal);

/** Red left half, blue right half. */
async function twoTone(w: number, h: number, type = 'image/jpeg'): Promise<Blob> {
  const c = canvasOf(w, h), g = penOf(c); g.fillStyle = '#f00'; g.fillRect(0, 0, w / 2, h); g.fillStyle = '#00f'; g.fillRect(w / 2, 0, w / 2, h);
  return new Promise((ok, no) => c.toBlob(b => b ? ok(b) : no(new Error('no blob')), type, .9));
}
/** Writes an EXIF orientation into a JPEG. */
async function turned(jpeg: Blob, orientation: number): Promise<Blob> {
  const b = new Uint8Array(await jpeg.arrayBuffer());
  const exif = [0xff, 0xe1, 0, 34, 0x45, 0x78, 0x69, 0x66, 0, 0, 0x4d, 0x4d, 0, 42, 0, 0, 0, 8, 0, 1, 0x01, 0x12, 0, 3, 0, 0, 0, 1, 0, orientation, 0, 0, 0, 0, 0, 0];
  return new Blob([b.slice(0, 2), new Uint8Array(exif), b.slice(2)], { type: 'image/jpeg' });
}

describe('a real photo through the real worker', () => {
  it('fetches the helper once, tells its progress, and keeps only the helper', async () => {
    await caches.delete(CACHE);
    expect(await engine.helperReady()).toBe(false);
    expect(await caches.has(CACHE)).toBe(false);
    const heard: Progress[] = [], file = await boats();
    let at = performance.now();
    const first = await cut(file, p => heard.push(p));
    console.log('first cut, with download from this machine', Math.round(performance.now() - at), 'ms');
    expect(first.sheets).toBeGreaterThanOrEqual(2);
    expect(heard.map(p => p.step).filter((s, i, a) => s !== a[i - 1])).toEqual(['opening', 'fetching', 'looking', 'cutting']);
    const parts = heard.flatMap(p => p.step === 'fetching' ? [p.part] : []);
    expect(parts[0]).toBe(0); expect(parts.at(-1)).toBe(1); expect(parts).toEqual([...parts].sort((a, b) => a - b));
    expect(await engine.helperReady()).toBe(true);
    const kept = (await (await caches.open(CACHE)).keys()).map(r => new URL(r.url).pathname);
    expect(kept).toHaveLength(2);
    expect(kept.some(p => p.endsWith('/engine/depth.onnx'))).toBe(true); expect(kept.some(p => p.endsWith('.wasm'))).toBe(true);
    expect((await caches.keys()).filter(n => n.startsWith('shoebox'))).toEqual([CACHE]);

    heard.length = 0; at = performance.now();
    const second = await cut(file, p => heard.push(p));
    console.log('second cut', Math.round(performance.now() - at), 'ms');
    expect(heard.map(p => p.step)).toEqual(['opening', 'looking', 'cutting']);
    first.dispose(); second.dispose();
  });

  it('the newer photo wins and the older is cancelled', async () => {
    const file = await boats(), older = cut(file), newer = cut(file);
    await expect(older).rejects.toMatchObject(code('cancelled'));
    expect((await newer).sheets).toBeGreaterThanOrEqual(2);
  });

  it('can be cancelled at every step', async () => {
    const file = await boats(), gone = new AbortController(); gone.abort();
    await expect(cut(file, () => {}, gone.signal)).rejects.toMatchObject(code('cancelled'));
    for (const step of ['opening', 'looking', 'cutting'] as const) {
      const stop = new AbortController(), heard: string[] = [];
      await expect(cut(file, p => { heard.push(p.step); if (p.step === step) stop.abort(); }, stop.signal)).rejects.toMatchObject(code('cancelled'));
      expect(heard.at(-1)).toBe(step);
    }
    expect((await cut(file)).sheets).toBeGreaterThanOrEqual(2);
  });

  it('stands a photo upright, small or large', async () => {
    for (const [w, h] of [[400, 300], [5000, 3000]]) {
      const flat = await cut(await twoTone(w, h)); expect(flat.aspect).toBeCloseTo(4 / 3 < 1.34 && w === 400 ? 4 / 3 : 1.34);
      // 6: turn a quarter clockwise, so the red left half ends up on top.
      const scene = await cut(await turned(await twoTone(w, h), 6)); expect(scene.aspect).toBeCloseTo(.75);
      const photo = ours(scene).source?.photo; if (!photo) throw new Error('no photo');
      const px = (x: number, y: number) => [...penOf(photo).getImageData(x, y, 1, 1).data].map(v => v > 128);
      expect(px(photo.width / 2, 30)).toEqual([true, false, false, true]); expect(px(photo.width / 2, photo.height - 30)).toEqual([false, false, true, true]);
      expect(px(30, 100)).toEqual(px(photo.width - 30, 100));
      scene.dispose(); flat.dispose();
    }
  });

  it('opens PNG and WebP, a panorama and a tiny icon', async () => {
    for (const file of [await twoTone(300, 300, 'image/png'), await twoTone(300, 500, 'image/webp'), await twoTone(6000, 500), await twoTone(16, 16, 'image/png'), await twoTone(1, 1, 'image/png')]) {
      const scene = await cut(file); expect(scene.sheets).toBeGreaterThanOrEqual(2); scene.dispose();
    }
  });
});

describe('bad files', () => {
  const png = (w: number, h: number) => { const b = new Uint8Array(200), v = new DataView(b.buffer); b.set([0x89, 0x50, 0x4e, 0x47, 13, 10, 26, 10, 0, 0, 0, 13, 0x49, 0x48, 0x44, 0x52]); v.setUint32(16, w); v.setUint32(20, h); return b; };
  const heic = new TextEncoder().encode('....ftypheic....mif1heic'.padEnd(400)); heic.set([0, 0, 0, 24]);
  it.each([
    ['empty', new Blob([], { type: 'image/jpeg' })],
    ['words called a photo', new File(['hello there, not a photo at all'], 'photo.jpg', { type: 'image/jpeg' })],
    ['svg', new Blob(['<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"><script>alert(1)</script></svg>'], { type: 'image/svg+xml' })],
    ['svg called png', new Blob(['<?xml version="1.0"?><svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"/>'], { type: 'image/png' })],
    ['heic', new Blob([heic], { type: 'image/heic' })],
    ['pdf', new Blob(['%PDF-1.7 and so on, and so on'], { type: 'application/pdf' })],
    ['enormous png', new Blob([png(60000, 60000)], { type: 'image/png' })],
    ['a png just under what Chrome would open', new Blob([png(16000, 16000)], { type: 'image/png' })],
    ['broken png', new Blob([png(100, 100)], { type: 'image/png' })],
    ['broken jpeg', new Blob([new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 4, 0, 0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 0])], { type: 'image/jpeg' })],
  ])('%s', async (_, file) => {
    const at = performance.now();
    await expect(cut(file)).rejects.toMatchObject(code('unsupported-file'));
    expect(performance.now() - at).toBeLessThan(1000);
  });
});

describe('a bad network', () => {
  const name = `${location.origin}/pretend/`, files: HelperFile[] = [{ url: `${name}a`, bytes: 6 }, { url: `${name}b`, bytes: 4 }];
  const ok = (n: number) => new Response(new Uint8Array(n).fill(7));
  afterEach(async () => { vi.unstubAllGlobals(); const c = await caches.open(CACHE); for (const f of files) await c.delete(f.url); });
  const kept = async () => { const c = await caches.open(CACHE), hits = await Promise.all(files.map(f => c.match(f.url))); return hits.map(Boolean); };

  it.each<[string, () => Promise<Response>]>([
    ['no network', () => Promise.reject(new TypeError('Failed to fetch'))],
    ['a cut-off file', async () => ok(3)],
    ['a file that is too long', async () => ok(9)],
    ['a missing file', async () => new Response('nope', { status: 404 })],
    ['a stream that breaks', async () => new Response(new ReadableStream({ start(c) { c.enqueue(new Uint8Array(2)); }, pull(c) { c.error(new TypeError('network error')); } }))],
  ])('%s is not kept, and trying again works', async (_, broken) => {
    vi.stubGlobal('fetch', (url: string) => url.endsWith('b') ? broken() : Promise.resolve(ok(6)));
    await expect(getHelper(files, () => {})).rejects.toMatchObject(code('helper-download'));
    expect((await kept())[1]).toBe(false); expect(await helperCached(files)).toBe(false);
    vi.stubGlobal('fetch', async (url: string) => ok(url.endsWith('b') ? 4 : 6));
    expect((await getHelper(files, () => {})).map(d => d.length)).toEqual([6, 4]);
    expect(await helperCached(files)).toBe(true);
    // From here on the network is not needed.
    vi.stubGlobal('fetch', () => Promise.reject(new TypeError('offline')));
    const heard: number[] = [];
    expect((await getHelper(files, p => heard.push(p))).map(d => d[0])).toEqual([7, 7]); expect(heard).toEqual([]);
  });
});
