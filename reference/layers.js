// Turns a photo and its depth map into a stack of paper cut-outs, far to near.
const canvas = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });
const ctxOf = c => c.getContext('2d', { willReadFrequently: false });

const clamp01 = x => Math.max(0, Math.min(1, x));

function resample(d, sw, sh, w, h) {
  const out = new Float32Array(w * h);
  for (let y = 0; y < h; y++) {
    const sy = Math.max(0, Math.min(sh - 1, (y + .5) * sh / h - .5)), y0 = sy | 0, y1 = Math.min(sh - 1, y0 + 1), fy = sy - y0;
    for (let x = 0; x < w; x++) {
      const sx = Math.max(0, Math.min(sw - 1, (x + .5) * sw / w - .5)), x0 = sx | 0, x1 = Math.min(sw - 1, x0 + 1), fx = sx - x0;
      out[y * w + x] = (d[y0 * sw + x0] * (1 - fx) + d[y0 * sw + x1] * fx) * (1 - fy) + (d[y1 * sw + x0] * (1 - fx) + d[y1 * sw + x1] * fx) * fy;
    }
  }
  return out;
}

function blur(a, w, h, r, times = 2) {
  let src = Float32Array.from(a), dst = new Float32Array(a.length);
  const pass = (n, m, at) => {
    for (let j = 0; j < m; j++) {
      let sum = 0;
      for (let i = -r; i <= r; i++) sum += src[at(Math.max(0, Math.min(n - 1, i)), j)];
      for (let i = 0; i < n; i++) {
        dst[at(i, j)] = sum / (2 * r + 1);
        sum += src[at(Math.min(n - 1, i + r + 1), j)] - src[at(Math.max(0, i - r), j)];
      }
    }
    [src, dst] = [dst, src];
  };
  for (let t = 0; t < times; t++) { pass(w, h, (i, j) => j * w + i); pass(h, w, (i, j) => i * w + j); }
  return src;
}

// Chamfer distance to the nearest pixel where inside(i) is true.
function distance(w, h, inside) {
  const d = new Float32Array(w * h), D = 1.4142;
  for (let i = 0; i < d.length; i++) d[i] = inside(i) ? 0 : 1e6;
  const relax = (i, x, y, dx, dy, c) => { const X = x + dx, Y = y + dy; if (X >= 0 && X < w && Y >= 0 && Y < h) d[i] = Math.min(d[i], d[Y * w + X] + c); };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x; relax(i, x, y, -1, 0, 1); relax(i, x, y, 0, -1, 1); relax(i, x, y, -1, -1, D); relax(i, x, y, 1, -1, D); }
  for (let y = h - 1; y >= 0; y--) for (let x = w - 1; x >= 0; x--) { const i = y * w + x; relax(i, x, y, 1, 0, 1); relax(i, x, y, 0, 1, 1); relax(i, x, y, 1, 1, D); relax(i, x, y, -1, 1, D); }
  return d;
}

// Flips specks and pinholes smaller than `min` pixels.
function tidy(m, w, h, min) {
  const seen = new Uint8Array(m.length), stack = [];
  for (let s = 0; s < m.length; s++) {
    if (seen[s]) continue;
    const v = m[s], group = [s]; seen[s] = 1; stack.push(s);
    while (stack.length) {
      const i = stack.pop(), x = i % w;
      for (const j of [x ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w])
        if (j >= 0 && j < m.length && !seen[j] && m[j] === v) { seen[j] = 1; stack.push(j); group.push(j); }
    }
    if (group.length < min) for (const i of group) m[i] = 1 - v;
  }
  return m;
}

// Picks the depths where scissors should go: where near things end sharply against far ones.
function cuts(d, w, h, most, strict) {
  const B = 100, sum = new Float64Array(B), cnt = new Float64Array(B), hist = new Float64Array(B);
  const bin = v => Math.max(0, Math.min(B - 1, v * B | 0));
  for (let y = 0; y < h - 3; y++) for (let x = 0; x < w - 3; x++) {
    const i = y * w + x; hist[bin(d[i])]++;
    for (const j of [i + 3, i + 3 * w]) {
      const a = Math.min(d[i], d[j]), b = Math.max(d[i], d[j]);
      for (let k = bin(a) + 1; k <= bin(b); k++) { sum[k] += clamp01((b - a - .02) / .08); cnt[k]++; }
    }
  }
  const total = hist.reduce((a, b) => a + b, 0), below = []; let run = 0;
  for (let k = 0; k < B; k++) { below[k] = run / total; run += hist[k]; }
  const found = [];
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

function alphaCanvas(a, w, h, rgb = [0, 0, 0]) {
  const c = canvas(w, h), x = ctxOf(c), im = x.createImageData(w, h);
  for (let i = 0; i < a.length; i++) { im.data[i * 4] = rgb[0]; im.data[i * 4 + 1] = rgb[1]; im.data[i * 4 + 2] = rgb[2]; im.data[i * 4 + 3] = Math.max(0, Math.min(1, a[i])) * 255; }
  x.putImageData(im, 0, 0); return c;
}

// Fills the pixels that something nearer was hiding, by spreading the colours around them.
function fillIn(rgba, known, w, h) {
  const levels = [];
  let cur = { w, h, c: new Float32Array(w * h * 4) };
  for (let i = 0; i < w * h; i++) if (known[i]) { for (let k = 0; k < 3; k++) cur.c[i * 4 + k] = rgba[i * 4 + k]; cur.c[i * 4 + 3] = 1; }
  levels.push(cur);
  while (cur.w > 1 || cur.h > 1) {
    const W = Math.max(1, cur.w + 1 >> 1), H = Math.max(1, cur.h + 1 >> 1), c = new Float32Array(W * H * 4);
    for (let y = 0; y < cur.h; y++) for (let x = 0; x < cur.w; x++) { const i = (y * cur.w + x) * 4, j = ((y >> 1) * W + (x >> 1)) * 4, a = cur.c[i + 3]; for (let k = 0; k < 3; k++) c[j + k] += cur.c[i + k] * a; c[j + 3] += a; }
    for (let j = 0; j < c.length; j += 4) if (c[j + 3] > 0) { for (let k = 0; k < 3; k++) c[j + k] /= c[j + 3]; c[j + 3] = 1; }
    cur = { w: W, h: H, c }; levels.push(cur);
  }
  for (let l = levels.length - 2; l >= 0; l--) {
    const a = levels[l], b = levels[l + 1];
    for (let y = 0; y < a.h; y++) for (let x = 0; x < a.w; x++) {
      const i = (y * a.w + x) * 4; if (a.c[i + 3]) continue;
      const sx = Math.max(0, Math.min(b.w - 1, x / 2 - .25)), sy = Math.max(0, Math.min(b.h - 1, y / 2 - .25)), x0 = sx | 0, y0 = sy | 0, x1 = Math.min(b.w - 1, x0 + 1), y1 = Math.min(b.h - 1, y0 + 1), fx = sx - x0, fy = sy - y0;
      for (let k = 0; k < 3; k++) a.c[i + k] = (b.c[(y0 * b.w + x0) * 4 + k] * (1 - fx) + b.c[(y0 * b.w + x1) * 4 + k] * fx) * (1 - fy) + (b.c[(y1 * b.w + x0) * 4 + k] * (1 - fx) + b.c[(y1 * b.w + x1) * 4 + k] * fx) * fy;
      a.c[i + 3] = 1;
    }
  }
  return levels[0].c;
}

// photo: canvas already cropped to the opening. depth: {d, w, h}, larger is nearer.
// count: sheets of paper wanted, or 0 to let the photo decide. edge: none, thin, thick or torn.
export function makeLayers(photo, depth, { count = 0, edge: style = 'thin' } = {}) {
  const PW = photo.width, PH = photo.height, k = 480 / Math.max(PW, PH), w = Math.round(PW * k), h = Math.round(PH * k), n = w * h;
  const d = resample(depth.d, depth.w, depth.h, w, h);
  let lo = Infinity, hi = -Infinity; for (const v of d) { if (v < lo) lo = v; if (v > hi) hi = v; }
  for (let i = 0; i < n; i++) d[i] = (d[i] - lo) / (hi - lo || 1);
  const levels = cuts(d, w, h, count ? count - 1 : 3, count ? 0 : .3);

  const masks = [new Uint8Array(n).fill(1)];
  for (const t of levels) {
    const soft = blur(d.map(v => v >= t ? 1 : 0), w, h, 2, 1), m = new Uint8Array(n), under = masks.at(-1);
    for (let i = 0; i < n; i++) m[i] = soft[i] >= .5 ? 1 : 0;
    tidy(m, w, h, n * .0025);
    for (let i = 0; i < n; i++) m[i] &= under[i];
    masks.push(m);
  }
  // Slivers left between two cuts are too thin to stand as paper: they join the layer in front.
  for (let k = 1; k < masks.length - 1; k++) {
    const m = masks[k], next = masks[k + 1], deep = distance(w, h, i => !m[i] || next[i]), core = distance(w, h, i => deep[i] > 3.5);
    for (let i = 0; i < n; i++) if (m[i] && core[i] > 5) next[i] = 1;
  }
  const small = canvas(w, h), sx = small.getContext('2d', { willReadFrequently: true });
  sx.drawImage(photo, 0, 0, w, h);
  const rgba = sx.getImageData(0, 0, w, h).data;
  const last = masks.length - 1, reach = w * .075, edge = { none: 0, thin: Math.max(2, w * .0055), thick: w * .014, torn: w * .012 }[style];
  // Torn paper: the white rim wanders in and out.
  const rough = style === 'torn' ? blur(Float32Array.from({ length: n }, (_, i) => Math.sin(i * 12.9898 + (i / w | 0) * 78.233) * 43758.5453 % 1), w, h, 3, 2).map(v => v * 95) : null;

  return masks.map((m, at) => {
    const next = at < last ? masks[at + 1] : null;
    const own = i => m[i] && !(next && next[i]);
    const toOther = distance(w, h, i => !own(i));
    const toOwn = distance(w, h, own), toFar = at ? distance(w, h, i => !m[i]) : null;
    // A layer runs on a little behind the one in front, so nothing shows a hole when it moves.
    const shape = new Float32Array(n);
    for (let i = 0; i < n; i++) shape[i] = own(i) || (m[i] && (!at || toOwn[i] < Math.min(reach, toFar[i] * .8))) ? 1 : 0;
    const known = new Uint8Array(n), keep = new Float32Array(n);
    for (let i = 0; i < n; i++) { known[i] = toOther[i] > 3 ? 1 : 0; keep[i] = own(i) && (!next || toOther[i] > 2 || !nearNext(i)) ? 1 : 0; }
    function nearNext(i) { const x = i % w, y = i / w | 0; for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) { const X = x + a, Y = y + b; if (X >= 0 && X < w && Y >= 0 && Y < h && next[Y * w + X]) return true; } return false; }

    const out = canvas(PW, PH), o = ctxOf(out), pic = canvas(PW, PH), p = ctxOf(pic);
    o.imageSmoothingQuality = p.imageSmoothingQuality = 'high';
    const big = (a, c = [0, 0, 0]) => alphaCanvas(blur(a, w, h, 1, 1), w, h, c);
    p.drawImage(photo, 0, 0);
    if (next) {
      p.globalCompositeOperation = 'destination-in'; p.drawImage(big(keep), 0, 0, PW, PH);
      const f = fillIn(rgba, known, w, h), fc = canvas(w, h), fx = ctxOf(fc), im = fx.createImageData(w, h);
      for (let i = 0; i < n; i++) { for (let c = 0; c < 3; c++) im.data[i * 4 + c] = f[i * 4 + c]; im.data[i * 4 + 3] = 255; }
      fx.putImageData(im, 0, 0);
      p.globalCompositeOperation = 'destination-over'; p.drawImage(fc, 0, 0, PW, PH);
    }
    let shadow = null, covers = null;
    if (at) {
      p.globalCompositeOperation = 'destination-in'; p.drawImage(big(shape), 0, 0, PW, PH);
      const rim = new Float32Array(n);
      for (let i = 0; i < n; i++) rim[i] = Math.max(0, Math.min(1, m[i] ? shape[i] : edge ? edge + (rough ? Math.max(-edge * .8, Math.min(edge, rough[i])) : 0) + .5 - toOwn[i] : 0));
      o.drawImage(big(rim, [255, 252, 244]), 0, 0, PW, PH);
      const r = Math.max(2, Math.round(w * .014));
      shadow = alphaCanvas(blur(rim, w, h, r, 2), w, h);
      covers = (x0, y0, x1, y1) => { let c = 0, t = 0; for (let y = y0 * h | 0; y < y1 * h; y++) for (let x = x0 * w | 0; x < x1 * w; x++) { t++; c += m[y * w + x]; } return c / t; };
    }
    o.drawImage(pic, 0, 0);
    return { image: out, shadow, covers };
  });
}
