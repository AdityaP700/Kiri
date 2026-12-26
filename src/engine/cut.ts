import { blur, resample, snapper, trace, type Rings } from './outline';
import { gapsToBack, isFlat, joinScraps, joinSoft } from './pieces';
import type { EdgeId } from './types';

// Turns a photo and its depth into the shapes of a stack of paper cut-outs, far to near.
// Plain numbers in, plain numbers out, so it runs in a worker. layers.ts paints the result.

/** Larger is nearer. */
export interface Depth { d: Float32Array; w: number; h: number }
export interface CutRequest {
  /** The photo at cutting size, and a larger copy to find its edges in. */
  rgba: Uint8ClampedArray; w: number; h: number; fine: Uint8ClampedArray; W: number; H: number;
  depth: Depth; count: number; edge: EdgeId;
}

type Pixels = Uint8ClampedArray<ArrayBuffer>;
export interface CutSheet {
  /** Where the photo itself shows, and what to spread behind nearer sheets. Small pictures, w by h. Null on the nearest sheet. */
  behind: { keep: Pixels; fill: Pixels } | null;
  /** Null on the farthest sheet, which fills the whole box. */
  cut: {
    outline: Rings;
    /** Width of the paper left around it, as a part of the picture's width. */
    edge: number;
    /** The outside of that paper, when it is torn instead of cut. */
    torn: Rings | null;
    /** Small picture, w by h. */
    shadow: Pixels;
  } | null;
}
export interface Cut { w: number; h: number; sheets: CutSheet[]; busyTop: boolean; /** Nothing in it is nearer than the rest, so it was not cut. */ flat: boolean }

type Mask = Uint8Array;

const clamp01 = (x: number) => Math.max(0, Math.min(1, x));

/** Cutting happens at 480 on the long side, and edges are found at 800. */
export function cutSize(width: number, height: number, long = 480) {
  const k = long / Math.max(width, height);
  return { w: Math.round(width * k), h: Math.round(height * k) };
}

/** Chamfer distance to the nearest pixel of the mask, or with `off` to the nearest one outside it. */
function distance(m: Mask, w: number, h: number, off = false): Float32Array {
  const d = new Float32Array(w * h), D = 1.4142;
  for (let i = 0; i < d.length; i++) d[i] = !m[i] === off ? 0 : 1e6;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x; let v = d[i];
    if (x) v = Math.min(v, d[i - 1] + 1);
    if (y) { v = Math.min(v, d[i - w] + 1); if (x) v = Math.min(v, d[i - w - 1] + D); if (x < w - 1) v = Math.min(v, d[i - w + 1] + D); }
    d[i] = v;
  }
  for (let y = h - 1; y >= 0; y--) for (let x = w - 1; x >= 0; x--) {
    const i = y * w + x; let v = d[i];
    if (x < w - 1) v = Math.min(v, d[i + 1] + 1);
    if (y < h - 1) { v = Math.min(v, d[i + w] + 1); if (x < w - 1) v = Math.min(v, d[i + w + 1] + D); if (x) v = Math.min(v, d[i + w - 1] + D); }
    d[i] = v;
  }
  return d;
}

/** For every pixel the closest known one, roughly. -1 if there is none. */
function nearest(known: Mask, w: number, h: number): Int32Array {
  const at = Int32Array.from(known, (v, i) => v ? i : -1);
  const best = Float32Array.from(known, v => v ? 0 : 1e12);
  const look = (i: number, x: number, y: number, j: number) => {
    const k = at[j];
    if (k < 0 || !best[i]) return;
    const X = k % w, off = (X - x) ** 2 + ((k - X) / w - y) ** 2;
    if (off < best[i]) { best[i] = off; at[i] = k; }
  };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x; if (x) look(i, x, y, i - 1); if (y) { look(i, x, y, i - w); if (x) look(i, x, y, i - w - 1); if (x < w - 1) look(i, x, y, i - w + 1); } }
  for (let y = h - 1; y >= 0; y--) for (let x = w - 1; x >= 0; x--) { const i = y * w + x; if (x < w - 1) look(i, x, y, i + 1); if (y < h - 1) { look(i, x, y, i + w); if (x < w - 1) look(i, x, y, i + w + 1); if (x) look(i, x, y, i + w - 1); } }
  return at;
}

/** Flips specks and pinholes smaller than `min` pixels. */
function tidy(m: Mask, w: number, min: number): void {
  const seen = new Uint8Array(m.length), group = new Int32Array(m.length);
  for (let s = 0; s < m.length; s++) {
    if (seen[s]) continue;
    const v = m[s]; let end = 1; group[0] = s; seen[s] = 1;
    const visit = (j: number) => { if (j >= 0 && j < m.length && !seen[j] && m[j] === v) { seen[j] = 1; group[end++] = j; } };
    for (let at = 0; at < end; at++) {
      const i = group[at], x = i % w;
      if (x) visit(i - 1);
      if (x < w - 1) visit(i + 1);
      visit(i - w); visit(i + w);
    }
    if (end < min) for (let at = 0; at < end; at++) m[group[at]] = 1 - v;
  }
}

/** Picks the depths where scissors should go: where near things end sharply against far ones. */
function cuts(d: Float32Array, w: number, h: number, most: number, strict: number): number[] {
  const B = 100, sum = new Float64Array(B), cnt = new Float64Array(B), hist = new Float64Array(B);
  const bin = (v: number) => Math.max(0, Math.min(B - 1, Math.floor(v * B)));
  for (let y = 0; y < h - 3; y++) for (let x = 0; x < w - 3; x++) {
    const i = y * w + x; hist[bin(d[i])]++;
    for (const j of [i + 3, i + 3 * w]) {
      const a = Math.min(d[i], d[j]), b = Math.max(d[i], d[j]);
      for (let k = bin(a) + 1; k <= bin(b); k++) { sum[k] += clamp01((b - a - .02) / .08); cnt[k]++; }
    }
  }
  const total = hist.reduce((a, b) => a + b, 0), below: number[] = []; let run = 0;
  for (let k = 0; k < B; k++) { below[k] = run / total; run += hist[k]; }
  const found: number[] = [];
  while (found.length < most) {
    let best = -1, top = 0;
    for (let k = 3; k < B - 3; k++) {
      if (cnt[k] < 20 || below[k] < .05 || below[k] > .95) continue;
      if (found.some(f => Math.abs(f - k) < (strict ? 9 : 6) || Math.abs(below[f] - below[k]) < (strict ? .06 : .04))) continue;
      const s = sum[k] / cnt[k];
      if (s > top) { top = s; best = k; }
    }
    if (best < 0 || (found.length && top < strict)) break;
    found.push(best);
  }
  if (!found.length) { let k = 1; while (k < B - 1 && below[k] < .55) k++; found.push(k); }
  return found.sort((a, b) => a - b).map(k => k / B);
}

/** Black, as see-through as the numbers say. */
function stencil(a: ArrayLike<number>): Pixels {
  const out = new Uint8ClampedArray(a.length * 4);
  for (let i = 0; i < a.length; i++) out[i * 4 + 3] = clamp01(a[i]) * 255;
  return out;
}

/** Fills the pixels that something nearer was hiding: the picture mirrored at the edge, fading into the colours around. */
function fillIn(rgba: Uint8ClampedArray, known: Mask, w: number, h: number): Pixels {
  let cur = { w, h, c: new Float32Array(w * h * 4) };
  for (let i = 0; i < w * h; i++) if (known[i]) { for (let k = 0; k < 3; k++) cur.c[i * 4 + k] = rgba[i * 4 + k]; cur.c[i * 4 + 3] = 1; }
  const levels = [cur];
  while (cur.w > 1 || cur.h > 1) {
    const W = Math.max(1, cur.w + 1 >> 1), H = Math.max(1, cur.h + 1 >> 1), c = new Float32Array(W * H * 4);
    for (let y = 0; y < cur.h; y++) for (let x = 0; x < cur.w; x++) {
      const i = (y * cur.w + x) * 4, j = ((y >> 1) * W + (x >> 1)) * 4, a = cur.c[i + 3];
      for (let k = 0; k < 3; k++) c[j + k] += cur.c[i + k] * a;
      c[j + 3] += a;
    }
    for (let j = 0; j < c.length; j += 4) if (c[j + 3] > 0) { for (let k = 0; k < 3; k++) c[j + k] /= c[j + 3]; c[j + 3] = 1; }
    cur = { w: W, h: H, c }; levels.push(cur);
  }
  for (let l = levels.length - 2; l >= 0; l--) {
    const a = levels[l], b = levels[l + 1];
    for (let y = 0; y < a.h; y++) for (let x = 0; x < a.w; x++) {
      const i = (y * a.w + x) * 4; if (a.c[i + 3]) continue;
      const sx = Math.max(0, Math.min(b.w - 1, x / 2 - .25)), sy = Math.max(0, Math.min(b.h - 1, y / 2 - .25));
      const x0 = Math.floor(sx), y0 = Math.floor(sy), x1 = Math.min(b.w - 1, x0 + 1), y1 = Math.min(b.h - 1, y0 + 1), fx = sx - x0, fy = sy - y0;
      const p = (y0 * b.w + x0) * 4, q = (y0 * b.w + x1) * 4, r = (y1 * b.w + x0) * 4, s = (y1 * b.w + x1) * 4;
      for (let k = 0; k < 3; k++) a.c[i + k] = (b.c[p + k] * (1 - fx) + b.c[q + k] * fx) * (1 - fy) + (b.c[r + k] * (1 - fx) + b.c[s + k] * fx) * fy;
      a.c[i + 3] = 1;
    }
  }
  const out = new Uint8ClampedArray(w * h * 4), c = levels[0].c, near = nearest(known, w, h), far = w * .09;
  for (let i = 0; i < w * h; i++) {
    let from = i, mix = 0;
    if (!known[i] && near[i] >= 0) {
      const x = i % w, y = Math.floor(i / w), X = near[i] % w, Y = Math.floor(near[i] / w), mx = 2 * X - x, my = 2 * Y - y;
      from = mx >= 0 && my >= 0 && mx < w && my < h && known[my * w + mx] ? my * w + mx : near[i];
      mix = clamp01(1 - Math.hypot(X - x, Y - y) / far) * .85;
    }
    for (let k = 0; k < 3; k++) out[i * 4 + k] = c[i * 4 + k] * (1 - mix) + rgba[from * 4 + k] * mix;
    out[i * 4 + 3] = 255;
  }
  return out;
}

/**
 * A logo, a screenshot, a page of text. The depth model gives real places a far end close to 0. For flat pictures it
 * answers with a faint bulge instead: the farthest part came out at .68 of the nearest or more, and at .37 or less for photos.
 */
function noDepth({ d }: Depth, rgba: Uint8ClampedArray): boolean {
  const sorted = Float32Array.from(d).sort(), far = sorted[Math.floor(d.length * .02)] / (sorted[Math.floor(d.length * .98)] || 1);
  if (far > .6) return true;
  // One plain colour nearly everywhere: a drawing, so less is enough.
  const seen = new Map<number, number>(); let most = 0;
  for (let i = 0; i < rgba.length; i += 4) { const k = rgba[i] >> 3 << 10 | rgba[i + 1] >> 3 << 5 | rgba[i + 2] >> 3, n = (seen.get(k) ?? 0) + 1; seen.set(k, n); if (n > most) most = n; }
  return most > rgba.length / 4 * .6 && far > .25;
}

/** Cuts off anything thinner than 2r: twigs, wires, wisps of hair. Then fills gaps just as thin. */
function trim(m: Mask, w: number, h: number, r: number): Mask {
  const grow = (a: Mask, by: number) => { const d = distance(a, w, h); return a.map((_, i) => d[i] <= by ? 1 : 0); };
  const shrink = (a: Mask, by: number) => { const d = distance(a, w, h, true); return a.map((_, i) => d[i] > by ? 1 : 0); };
  return shrink(grow(grow(shrink(m, r), r), r), r);
}

/** How close to a nearer sheet the photo is trusted. Edges of hair and fingers bleed over the cut. */
const BLEED = 2;

/** count: sheets of paper wanted, or 0 to let the photo decide. */
export function cutSheets({ rgba, w, h, fine, W, H, depth, count, edge: style }: CutRequest): Cut {
  const whole: Cut = { w, h, sheets: [], busyTop: true, flat: true };
  if (noDepth(depth, rgba)) return whole;
  const n = w * h, d = resample(depth.d, depth.w, depth.h, w, h);
  let lo = Infinity, hi = -Infinity; for (const v of d) { if (v < lo) lo = v; if (v > hi) hi = v; }
  for (let i = 0; i < n; i++) d[i] = (d[i] - lo) / (hi - lo || 1);

  // Which sheet is every pixel on? 0 is the farthest.
  const label = new Uint8Array(n);
  let under: Mask = new Uint8Array(n).fill(1);
  for (const t of cuts(d, w, h, count ? count - 1 : 3, count ? 0 : .3)) {
    const soft = blur(d.map(v => v >= t ? 1 : 0), w, h, 2, 1), rough = trim(Uint8Array.from(soft, v => v >= .5 ? 1 : 0), w, h, 3);
    tidy(rough, w, n * .0025);
    for (let i = 0; i < n; i++) label[i] += rough[i] &= under[i];
    under = rough;
  }
  // Fewer and larger pieces when the photo decides.
  const small = n * (count ? .008 : .025), thin = count ? 7 : 11;
  joinScraps(label, d, w, h, small, thin); joinSoft(label, d, w, h);
  const pieces = joinScraps(label, d, w, h, small, thin);
  if (isFlat(pieces, d, w, h)) return whole;
  gapsToBack(label, d, w, h);
  const used = [...new Set(label)].sort((a, b) => a - b);   // some sheets may have nothing left on them
  if (used.length < 2) return whole;

  // Onto the photo's own edges, far to near, each sheet inside the one before.
  const snap = snapper(rgba, w, h, fine, W, H), last = used.length - 1, fields: Float32Array[] = [];
  for (let k = last; k > 0; k--) {
    const f = blur(snap(Float32Array.from(label, v => v >= used[k] ? 1 : 0)), W, H, 2, 2), nearer = fields[0];
    if (nearer) for (let i = 0; i < f.length; i++) f[i] = Math.max(f[i], nearer[i]);
    fields.unshift(f);
  }
  const masks: Mask[] = [new Uint8Array(n).fill(1), ...fields.map(f => { const m = Uint8Array.from(resample(f, W, H, w, h), v => v >= .5 ? 1 : 0); tidy(m, w, n * .003); return m; })];

  const reach = w * .075, edge = { none: 0, thin: .006, thick: .014, torn: .012 }[style];
  // Torn paper: the white rim wanders in and out.
  const rough = style === 'torn'
    ? blur(Float32Array.from({ length: n }, (_, i) => Math.sin(i * 12.9898 + Math.floor(i / w) * 78.233) * 43758.5453 % 1), w, h, 3, 2).map(v => Math.max(-.8, Math.min(1, v * 95 / (edge * w))) * edge * w)
    : null;

  const sheets = masks.map((m, at): CutSheet => {
    const next = at < last ? masks[at + 1] : null;
    const own = new Uint8Array(n); for (let i = 0; i < n; i++) own[i] = m[i] && !(next && next[i]) ? 1 : 0;

    let behind: CutSheet['behind'] = null;
    if (next) {
      const toOther = distance(own, w, h, true), known = new Uint8Array(n), keep = new Float32Array(n), toNext = distance(next, w, h);
      for (let i = 0; i < n; i++) {
        known[i] = toOther[i] > 3 && toNext[i] > BLEED + 2 ? 1 : 0;
        keep[i] = toNext[i] > BLEED ? 1 : 0;
      }
      behind = { keep: stencil(blur(keep, w, h, 1, 1)), fill: fillIn(rgba, known, w, h) };
    }
    let cut: CutSheet['cut'] = null;
    if (at) {
      // A sheet runs on a little behind the one in front, so nothing shows a hole when it moves.
      const toOwn = distance(own, w, h), toFar = distance(m, w, h, true), paper = new Uint8Array(n), f = Float32Array.from(fields[at - 1]);
      for (let i = 0; i < n; i++) paper[i] = own[i] || (m[i] ? toOwn[i] < Math.min(reach, toFar[i] * .8) : toOwn[i] < 5) ? 1 : 0;
      const limit = resample(blur(paper, w, h, 1, 2), w, h, W, H);
      for (let i = 0; i < f.length; i++) f[i] = Math.min(f[i], limit[i]);
      const toPaper = distance(paper.map((v, i) => v & m[i]), w, h);
      cut = {
        outline: trace(f, W, H, W * H * .003), edge,
        torn: rough && trace(rough.map((v, i) => edge * w + v - toPaper[i]), w, h, n * .003, 0, .3),
        shadow: stencil(blur(toPaper.map(v => clamp01(edge * w + .5 - v)), w, h, Math.max(2, Math.round(w * .014)), 2)),
      };
    }
    return { behind, cut };
  });
  return { w, h, sheets, busyTop: covers(masks[1], w, h) >= .4, flat: false };
}

/** How much of the part where the year hangs is taken by this mask. */
function covers(m: Mask, w: number, h: number): number {
  let c = 0, t = 0;
  for (let y = Math.floor(.04 * h); y < .3 * h; y++) for (let x = Math.floor(.14 * w); x < .86 * w; x++) { t++; c += m[y * w + x]; }
  return c / t;
}

/** The memory a finished cut can hand over instead of copying. */
export const buffersOf = (cut: Cut): ArrayBuffer[] =>
  cut.sheets.flatMap(s => [...(s.behind ? [s.behind.keep, s.behind.fill] : []), ...(s.cut ? [...s.cut.outline, ...(s.cut.torn ?? []), s.cut.shadow] : [])]).map(p => p.buffer);
