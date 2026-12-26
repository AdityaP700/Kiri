// The scissors: finds where paper ends at the photo's own edges, and traces it as lines that stay sharp at any size.
// Plain numbers in, plain numbers out.

/** Closed lines, x and y in turn, 0 to 1 across the picture. Fill them with the even-odd rule. */
export type Rings = Float32Array<ArrayBuffer>[];

export function resample(d: ArrayLike<number>, sw: number, sh: number, w: number, h: number): Float32Array<ArrayBuffer> {
  const out = new Float32Array(w * h);
  for (let y = 0; y < h; y++) {
    const sy = Math.max(0, Math.min(sh - 1, (y + .5) * sh / h - .5)), y0 = Math.floor(sy), y1 = Math.min(sh - 1, y0 + 1), fy = sy - y0;
    for (let x = 0; x < w; x++) {
      const sx = Math.max(0, Math.min(sw - 1, (x + .5) * sw / w - .5)), x0 = Math.floor(sx), x1 = Math.min(sw - 1, x0 + 1), fx = sx - x0;
      out[y * w + x] = (d[y0 * sw + x0] * (1 - fx) + d[y0 * sw + x1] * fx) * (1 - fy) + (d[y1 * sw + x0] * (1 - fx) + d[y1 * sw + x1] * fx) * fy;
    }
  }
  return out;
}

export function blur(a: ArrayLike<number>, w: number, h: number, r: number, times: number): Float32Array {
  let src = Float32Array.from(a), dst = new Float32Array(a.length);
  // n pixels along a line, `step` apart, for m lines `next` apart.
  const pass = (n: number, m: number, step: number, next: number) => {
    for (let j = 0; j < m; j++) {
      const o = j * next;
      let sum = 0;
      for (let i = -r; i <= r; i++) sum += src[o + Math.max(0, Math.min(n - 1, i)) * step];
      for (let i = 0; i < n; i++) {
        dst[o + i * step] = sum / (2 * r + 1);
        sum += src[o + Math.min(n - 1, i + r + 1) * step] - src[o + Math.max(0, i - r) * step];
      }
    }
    [src, dst] = [dst, src];
  };
  for (let t = 0; t < times; t++) { pass(w, h, 1, w); pass(h, w, w, 1); }
  return src;
}

/**
 * Moves the edge of a rough shape onto the nearest edge in the photo (a guided filter, He et al. 2010): near the
 * edge, pixels coloured like the inside join it and pixels coloured like the outside leave it.
 * Works it out small and applies it to the larger picture. Answers with 0 to 1 per pixel of the larger one.
 */
export function snapper(rgba: Uint8ClampedArray, w: number, h: number, fine: Uint8ClampedArray, W: number, H: number) {
  const n = w * h, R = 7, EPS = 4e-4, times = (a: Float32Array, b: Float32Array) => { const m = new Float32Array(n); for (let i = 0; i < n; i++) m[i] = a[i] * b[i]; return blur(m, w, h, R, 1); };
  const c = [0, 1, 2].map(k => { const v = new Float32Array(n); for (let i = 0; i < n; i++) v[i] = rgba[i * 4 + k] / 255; return v; }), mean = c.map(v => blur(v, w, h, R, 1));
  const spread = (a: number, b: number) => { const m = times(c[a], c[b]), p = mean[a], q = mean[b]; for (let i = 0; i < n; i++) m[i] -= p[i] * q[i]; return m; };
  const rr = spread(0, 0), rg = spread(0, 1), rb = spread(0, 2), gg = spread(1, 1), gb = spread(1, 2), bb = spread(2, 2);
  return (shape: Float32Array): Float32Array => {
    const mp = blur(shape, w, h, R, 1), [wr, wg, wb] = c.map(v => times(v, shape)), [mr, mg, mb] = mean;
    const a0 = new Float32Array(n), a1 = new Float32Array(n), a2 = new Float32Array(n), b = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const A = rr[i] + EPS, B = rg[i], C = rb[i], D = gg[i] + EPS, E = gb[i], F = bb[i] + EPS;
      const p = D * F - E * E, q = C * E - B * F, r = B * E - C * D, det = A * p + B * q + C * r;
      const x = wr[i] - mr[i] * mp[i], y = wg[i] - mg[i] * mp[i], z = wb[i] - mb[i] * mp[i];
      a0[i] = (p * x + q * y + r * z) / det;
      a1[i] = (q * x + (A * F - C * C) * y + (B * C - A * E) * z) / det;
      a2[i] = (r * x + (B * C - A * E) * y + (A * D - B * B) * z) / det;
      b[i] = mp[i] - a0[i] * mr[i] - a1[i] * mg[i] - a2[i] * mb[i];
    }
    const [ar, ag, ab, off] = [a0, a1, a2, b].map(v => resample(blur(v, w, h, R, 1), w, h, W, H)), out = new Float32Array(W * H);
    for (let i = 0; i < out.length; i++) out[i] = Math.max(0, Math.min(1, (ar[i] * fine[i * 4] + ag[i] * fine[i * 4 + 1] + ab[i] * fine[i * 4 + 2]) / 255 + off[i]));
    return out;
  };
}

/** Straight snips instead of every wobble: drops points closer than `eps` to the line without them. */
function snip(x: Float32Array, y: Float32Array, eps: number): number[] {
  const n = x.length, keep = new Uint8Array(n);
  let far = 0; for (let i = 1; i < n; i++) if (Math.hypot(x[i] - x[0], y[i] - y[0]) > Math.hypot(x[far] - x[0], y[far] - y[0])) far = i;
  keep[0] = keep[far] = 1;
  const todo: [number, number][] = [[0, far], [far, n]];
  for (let job = todo.pop(); job; job = todo.pop()) {
    const [a, z] = job, ex = x[z % n], ey = y[z % n], dx = ex - x[a], dy = ey - y[a], len = Math.hypot(dx, dy) || 1;
    let worst = eps, at = -1;
    for (let i = a + 1; i < z; i++) { const off = Math.abs((x[i] - x[a]) * dy - (y[i] - y[a]) * dx) / len; if (off > worst) { worst = off; at = i; } }
    if (at > 0) { keep[at] = 1; todo.push([a, at], [at, z]); }
  }
  return Array.from({ length: n }, (_, i) => i).filter(i => keep[i]);
}

/** Lines round every area where f is over `level`. Areas and holes smaller than `least` pixels are left out. */
export function trace(f: Float32Array, w: number, h: number, least: number, level = .5, eps = .7): Rings {
  // Two more pixels all round carry the shape past the picture's edge, and a last one closes it.
  const P = 3, W = w + 2 * P, H = h + 2 * P, g = new Float32Array(W * H).fill(-1e3);
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) g[y * W + x] = f[Math.max(0, Math.min(h - 1, y - P)) * w + Math.max(0, Math.min(w - 1, x - P))] - level;
  // Crossings are numbered by the side they are on: 2i from pixel i to the right, 2i + 1 down.
  const next = new Int32Array(2 * W * H).fill(-1);
  for (let y = 0; y < H - 1; y++) for (let x = 0; x < W - 1; x++) {
    const i = y * W + x, inn = [g[i] > 0, g[i + 1] > 0, g[i + W + 1] > 0, g[i + W] > 0], side = [2 * i, 2 * (i + 1) + 1, 2 * (i + W), 2 * i + 1];
    for (let k = 0; k < 4; k++) if (inn[k] && !inn[(k + 1) % 4]) {
      let j = k; while (inn[(j + 3) % 4]) j = (j + 3) % 4;
      next[side[k]] = side[(j + 3) % 4];
    }
  }
  const rings: Rings = [];
  for (let s = 0; s < next.length; s++) {
    if (next[s] < 0) continue;
    const xs: number[] = [], ys: number[] = [];
    for (let e = s; next[e] >= 0;) {
      const i = e >> 1, down = e & 1, a = g[i], b = g[i + (down ? W : 1)], t = Math.max(.02, Math.min(.98, a / (a - b)));
      xs.push(i % W + (down ? 0 : t)); ys.push(Math.floor(i / W) + (down ? t : 0));
      const to = next[e]; next[e] = -1; e = to;
    }
    let area = 0; for (let i = 0, n = xs.length; i < n; i++) { const j = (i + 1) % n; area += xs[i] * ys[j] - xs[j] * ys[i]; }
    if (Math.abs(area) / 2 < least) continue;
    const x = Float32Array.from(xs), y = Float32Array.from(ys), kept = snip(x, y, eps), ring = new Float32Array(kept.length * 2);
    kept.forEach((i, k) => { ring[k * 2] = (x[i] - P + .5) / w; ring[k * 2 + 1] = (y[i] - P + .5) / h; });
    if (kept.length > 2) rings.push(ring);
  }
  return rings;
}
