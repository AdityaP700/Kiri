import { EngineError } from './types';

// The two files that work out near and far: 41 MB, fetched once and then kept on the device.
// Nothing else ever goes in this cache.

export const CACHE = 'shoebox-helper-1';
export interface HelperFile { url: string; bytes: number }

/** Exact sizes, so a cut-off download is never kept. A test compares them with the real files. */
export const MODEL_BYTES = 27258801, WASM_BYTES = 13479978;

export function helperFiles(): HelperFile[] {
  // The bundler gives this wasm the same address as the copy the package refers to, so only one is shipped.
  const wasm = new URL('onnxruntime-web/ort-wasm-simd-threaded.wasm', import.meta.url);
  return [
    { url: new URL('/engine/depth.onnx', self.location.origin).href, bytes: MODEL_BYTES },
    { url: new URL(wasm.href, self.location.href).href, bytes: WASM_BYTES },
  ];
}

const openCache = async (): Promise<Cache | null> => { try { return await caches.open(CACHE); } catch { return null; } };

export async function helperCached(files: HelperFile[]): Promise<boolean> {
  try {
    if (!await caches.has(CACHE)) return false;
    const cache = await caches.open(CACHE);
    return (await Promise.all(files.map(f => cache.match(f.url)))).every(Boolean);
  } catch { return false; }
}

async function fromCache(cache: Cache | null, { url, bytes }: HelperFile): Promise<Uint8Array<ArrayBuffer> | null> {
  try {
    const hit = await cache?.match(url);
    if (!hit) return null;
    const data = new Uint8Array(await hit.arrayBuffer());
    if (data.length === bytes) return data;
    await cache?.delete(url);
  } catch { /* a broken cache only means fetching again */ }
  return null;
}

async function download({ url, bytes }: HelperFile, signal: AbortSignal, onBytes: (n: number) => void): Promise<Uint8Array<ArrayBuffer>> {
  const res = await fetch(url, { signal });
  if (!res.ok || !res.body) throw new Error(`status ${res.status}`);
  const data = new Uint8Array(bytes), reader = res.body.getReader();
  let got = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    if (got + value.length > bytes) { void reader.cancel(); throw new Error('too long'); }
    data.set(value, got); got += value.length; onBytes(value.length);
  }
  if (got !== bytes) throw new Error('cut off');
  return data;
}

/** Gets every file, from the device or the network. `on` is only called when something has to be fetched. */
export async function getHelper(files: HelperFile[], on: (part: number) => void): Promise<Uint8Array<ArrayBuffer>[]> {
  const cache = await openCache(), total = files.reduce((n, f) => n + f.bytes, 0), stop = new AbortController();
  const have = await Promise.all(files.map(f => fromCache(cache, f)));
  let got = have.reduce((n, d) => n + (d?.length ?? 0), 0);
  if (got < total) on(got / total);
  try {
    return await Promise.all(files.map(async (file, i) => {
      const mine = have[i];
      if (mine) return mine;
      const data = await download(file, stop.signal, n => { got += n; on(got / total); });
      try { await cache?.put(file.url, new Response(data, { headers: { 'Content-Type': 'application/octet-stream' } })); } catch { /* no room: it still works this time */ }
      return data;
    }));
  } catch (e) {
    stop.abort();
    throw new EngineError('helper-download', e instanceof Error ? e.message : String(e));
  } finally {
    if (cache) void forgetOthers(cache, files);
  }
}

/** Sum of all helper file sizes in bytes, read from helperFiles(). Never hardcoded. */
export function helperTotalBytes(): number {
  return helperFiles().reduce((sum, f) => sum + f.bytes, 0);
}

let prefetchPromise: Promise<void> | null = null;

/** Downloads the ONNX/WASM cutter during idle on page load with no UI. Swallows errors silently. */
export function prefetchHelper(): Promise<void> {
  if (prefetchPromise) return prefetchPromise;
  prefetchPromise = (async () => {
    try {
      const files = helperFiles();
      if (await helperCached(files)) return;
      await getHelper(files, () => {});
    } catch {
      // Swallow every error silently; a later real drop will retry cleanly.
      prefetchPromise = null;
    }
  })();
  return prefetchPromise;
}

/** Drops files left from an older version of the site. */
async function forgetOthers(cache: Cache, files: HelperFile[]): Promise<void> {
  try { for (const { url } of await cache.keys()) if (!files.some(f => f.url === url)) await cache.delete(url); } catch { /* not important */ }
}
