// Reads one photo and answers with a depth map. Everything happens on this device.
import * as ort from './ort.mjs';

const FILES = [['depth.onnx', 27258801], ['ort.wasm', 13479978]];
const TOTAL = FILES.reduce((n, f) => n + f[1], 0);
let session;

async function get(name, onBytes) {
  const url = new URL(name, import.meta.url).href;
  let cache = null;
  try { cache = await caches.open('shoebox-2'); const hit = await cache.match(url); if (hit) return new Uint8Array(await hit.arrayBuffer()); } catch {}
  const res = await fetch(url);
  if (!res.ok) throw new Error('download ' + res.status);
  const parts = []; const reader = res.body.getReader();
  for (;;) { const { done, value } = await reader.read(); if (done) break; parts.push(value); onBytes(value.length); }
  const blob = new Blob(parts);
  try { await cache?.put(url, new Response(blob)); } catch {}
  return new Uint8Array(await blob.arrayBuffer());
}

async function load() {
  let got = 0;
  const onBytes = n => { got += n; postMessage({ step: 'fetch', part: Math.min(1, got / TOTAL) }); };
  const [model, wasm] = await Promise.all(FILES.map(f => get(f[0], onBytes)));
  ort.env.wasm.wasmBinary = wasm;
  ort.env.wasm.numThreads = self.crossOriginIsolated ? Math.min(4, navigator.hardwareConcurrency || 1) : 1;
  return ort.InferenceSession.create(model, { executionProviders: ['wasm'] });
}

onmessage = async ({ data: { rgba, w, h } }) => {
  try {
    session ??= load();
    let s;
    try { s = await session; } catch (e) { session = undefined; throw e; }
    postMessage({ step: 'look' });
    const n = w * h, x = new Float32Array(3 * n), mean = [.485, .456, .406], std = [.229, .224, .225];
    for (let i = 0; i < n; i++) for (let c = 0; c < 3; c++) x[c * n + i] = (rgba[i * 4 + c] / 255 - mean[c]) / std[c];
    const out = await s.run({ pixel_values: new ort.Tensor('float32', x, [1, 3, h, w]) });
    const d = Float32Array.from(out.predicted_depth.data);
    postMessage({ depth: d, w, h }, [d.buffer]);
  } catch (e) { postMessage({ error: String(e?.message || e) }); }
};
