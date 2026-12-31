/**
 * Local, zero-dependency perceptual Oklab pixel-art conversion engine.
 * Preserves facial details (eyes, smiles, crisp edges) via subtle pre-sharpening,
 * Oklab k-means++ quantization, ordered Bayer 4x4 dithering, and optional edge accent.
 * Runs 100% on-device; never stores or transmits photo data.
 */

import { isPolaroidPreset, type PolaroidPresetId } from './polaroid';

export type PixelArtPresetId =
  | 'storybook'
  | 'winter'
  | 'retroXmas'
  | 'cozyLights'
  | 'classic16';

export type PixelPresetId = 'original' | PixelArtPresetId | PolaroidPresetId;

export interface PixelPresetConfig {
  id: PixelArtPresetId;
  name: string;
  tagline: string;
  /** Target long-edge pixel count. */
  grid: number;
  /** Adaptive palette size (ignored when fixedPalette is set). */
  colors: number;
  /** Ordered Bayer 4x4 luminance dither strength (0..0.4). */
  dither: number;
  /** Subtle unsharp-mask strength before quantization (preserves eyes & smiles). */
  sharpen: number;
  /** Optional subtle dark edge accent (0..0.25). */
  outline: number;
  grade: {
    warm: number;
    sat: number;
    contrast: number;
    liftL: number;
    tint?: readonly [number, number, number, number];
  };
  fixedPalette: readonly (readonly [number, number, number])[] | null;
}

export interface PixelResult {
  data: Uint8ClampedArray<ArrayBuffer>;
  width: number;
  height: number;
  colorsUsed: number;
  ms: number;
}

function hexToRgb(hex: string): readonly [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

// Curated 16-color vintage holiday palette with warm skin/neutral anchors so portraits stay clear.
const RETRO_XMAS_PALETTE: readonly (readonly [number, number, number])[] = [
  '#261410', '#42251D', '#6E3528', '#87372F', '#B94735', '#D67B5A',
  '#C98A68', '#E4B593', '#F5D6BA', '#FFF8EE', '#E7AD62', '#C7DCC1',
  '#496A54', '#2B4234', '#8B859A', '#D9CBE1',
].map(hexToRgb);

export const PIXEL_PRESETS: Readonly<Record<PixelArtPresetId, PixelPresetConfig>> = {
  storybook: {
    id: 'storybook',
    name: 'Storybook Pixels',
    tagline: 'Warm, soft keepsake pixels',
    grid: 104,
    colors: 12,
    dither: 0,
    sharpen: 0.34,
    outline: 0.08,
    grade: { warm: 0.08, sat: 1.08, contrast: 1.07, liftL: 0.015 },
    fixedPalette: null,
  },
  winter: {
    id: 'winter',
    name: 'Winter Postcard',
    tagline: 'Cool snowy palette',
    grid: 98,
    colors: 12,
    dither: 0,
    sharpen: 0.32,
    outline: 0.08,
    grade: { warm: -0.07, sat: 0.94, contrast: 1.07, liftL: 0.025, tint: [221, 208, 229, 0.11] },
    fixedPalette: null,
  },
  retroXmas: {
    id: 'retroXmas',
    name: 'Retro Christmas',
    tagline: 'Limited vintage holiday palette',
    grid: 88,
    colors: 16,
    dither: 0,
    sharpen: 0.36,
    outline: 0.14,
    grade: { warm: 0.06, sat: 1.12, contrast: 1.08, liftL: 0.01 },
    fixedPalette: RETRO_XMAS_PALETTE,
  },
  cozyLights: {
    id: 'cozyLights',
    name: 'Cozy Lights',
    tagline: 'Warm amber & burgundy glow',
    grid: 98,
    colors: 10,
    dither: 0,
    sharpen: 0.32,
    outline: 0.08,
    grade: { warm: 0.14, sat: 1.13, contrast: 1.09, liftL: 0.0, tint: [231, 173, 98, 0.11] },
    fixedPalette: null,
  },
  classic16: {
    id: 'classic16',
    name: 'Classic 16-bit',
    tagline: 'Stronger pixel grid & crisp outlines',
    grid: 78,
    colors: 10,
    dither: 0,
    sharpen: 0.42,
    outline: 0.20,
    grade: { warm: 0.02, sat: 1.14, contrast: 1.12, liftL: 0.0 },
    fixedPalette: null,
  },
};

export const PIXEL_PRESET_LIST: readonly PixelPresetConfig[] = [
  PIXEL_PRESETS.storybook,
  PIXEL_PRESETS.winter,
  PIXEL_PRESETS.retroXmas,
  PIXEL_PRESETS.cozyLights,
  PIXEL_PRESETS.classic16,
];

// ---- Perceptual Oklab conversion (public domain) ----
function srgbToLin(c: number): number {
  const n = c / 255;
  return n <= 0.04045 ? n / 12.92 : Math.pow((n + 0.055) / 1.055, 2.4);
}
function linToSrgb(c: number): number {
  const clamped = Math.max(0, Math.min(1, c));
  const v = clamped <= 0.0031308 ? 12.92 * clamped : 1.055 * Math.pow(clamped, 1 / 2.4) - 0.055;
  return Math.round(Math.max(0, Math.min(255, v * 255)));
}
function rgbToOklab(r: number, g: number, b: number): [number, number, number] {
  const lr = srgbToLin(r), lg = srgbToLin(g), lb = srgbToLin(b);
  const l = Math.cbrt(0.4122214708 * lr + 0.5363325363 * lg + 0.0514459929 * lb);
  const m = Math.cbrt(0.2119034982 * lr + 0.6806995451 * lg + 0.1073969566 * lb);
  const s = Math.cbrt(0.0883024619 * lr + 0.2817188376 * lg + 0.6299787005 * lb);
  return [
    0.2104542553 * l + 0.7936177850 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.4285922050 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * s,
  ];
}
function oklabToRgb(L: number, a: number, b: number): [number, number, number] {
  const l_ = L + 0.3963377774 * a + 0.2158037573 * b;
  const m_ = L - 0.1055613458 * a - 0.0638541728 * b;
  const s_ = L - 0.0894841775 * a - 1.2914855480 * b;
  const l = l_ * l_ * l_, m = m_ * m_ * m_, s = s_ * s_ * s_;
  return [
    linToSrgb(+4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s),
    linToSrgb(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s),
    linToSrgb(-0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s),
  ];
}

const BAYER4 = [
  0, 8, 2, 10,
  12, 4, 14, 6,
  3, 11, 1, 9,
  15, 7, 13, 5,
].map(v => v / 16 - 0.5);

// Gentle 3x3 unsharp mask: crisps eyes, smiles & silhouettes without harsh blocking.
function unsharpMask(src: Uint8ClampedArray, w: number, h: number, amount: number): Uint8ClampedArray<ArrayBuffer> {
  const out = new Uint8ClampedArray(src.length);
  if (amount <= 0) { out.set(src); return out; }
  for (let y = 0; y < h; y++) {
    const ym = Math.max(0, y - 1), yp = Math.min(h - 1, y + 1);
    for (let x = 0; x < w; x++) {
      const xm = Math.max(0, x - 1), xp = Math.min(w - 1, x + 1);
      const i = (y * w + x) * 4;
      const t = (ym * w + x) * 4, b = (yp * w + x) * 4;
      const l = (y * w + xm) * 4, r = (y * w + xp) * 4;
      for (let c = 0; c < 3; c++) {
        const blur = (src[i + c] * 4 + src[t + c] + src[b + c] + src[l + c] + src[r + c]) / 8;
        const diff = src[i + c] - blur;
        // Ignore tiny sensor noise (< 3), sharpen real edges & facial features
        const boost = Math.abs(diff) > 3 ? diff * amount : 0;
        out[i + c] = Math.max(0, Math.min(255, Math.round(src[i + c] + boost)));
      }
      out[i + 3] = src[i + 3];
    }
  }
  return out;
}

function applyGrade(data: Uint8ClampedArray, grade: PixelPresetConfig['grade']): void {
  const { warm, sat, contrast, liftL, tint } = grade;
  for (let i = 0; i < data.length; i += 4) {
    let r = (data[i] - 128) * contrast + 128 + liftL * 255;
    let g = (data[i + 1] - 128) * contrast + 128 + liftL * 255;
    let b = (data[i + 2] - 128) * contrast + 128 + liftL * 255;
    r += warm * 26;
    g += warm * 7;
    b -= warm * 22;
    const lum = 0.299 * r + 0.587 * g + 0.114 * b;
    r = lum + (r - lum) * sat;
    g = lum + (g - lum) * sat;
    b = lum + (b - lum) * sat;
    if (tint) {
      const a = tint[3];
      r = r * (1 - a) + tint[0] * a;
      g = g * (1 - a) + tint[1] * a;
      b = b * (1 - a) + tint[2] * a;
    }
    data[i] = Math.max(0, Math.min(255, Math.round(r)));
    data[i + 1] = Math.max(0, Math.min(255, Math.round(g)));
    data[i + 2] = Math.max(0, Math.min(255, Math.round(b)));
  }
}

interface PaletteEntry {
  lab: [number, number, number];
  rgb: readonly [number, number, number];
}

function kmeansOklab(data: Uint8ClampedArray, k: number, iters = 7): PaletteEntry[] {
  const nPx = data.length >> 2;
  const stride = Math.max(1, Math.floor(nPx / 2600));
  const pts: [number, number, number][] = [];
  for (let i = 0; i < nPx; i += stride) {
    const o = i * 4;
    if (data[o + 3] < 16) continue;
    pts.push(rgbToOklab(data[o], data[o + 1], data[o + 2]));
  }
  if (!pts.length) return [{ lab: [0.5, 0, 0], rgb: [128, 128, 128] }];

  // Deterministic farthest-point seeding (reproducible & fast)
  const centers: [number, number, number][] = [pts[Math.floor(pts.length / 2)].slice() as [number, number, number]];
  const dists = new Float32Array(pts.length).fill(1e9);
  while (centers.length < k && centers.length < pts.length) {
    const last = centers[centers.length - 1];
    let bestIdx = 0, bestDist = -1;
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i];
      const d = (p[0] - last[0]) ** 2 + (p[1] - last[1]) ** 2 + (p[2] - last[2]) ** 2;
      if (d < dists[i]) dists[i] = d;
      if (dists[i] > bestDist) { bestDist = dists[i]; bestIdx = i; }
    }
    centers.push(pts[bestIdx].slice() as [number, number, number]);
  }

  const sumsL = new Float64Array(k), sumsA = new Float64Array(k), sumsB = new Float64Array(k), counts = new Uint32Array(k);
  for (let it = 0; it < iters; it++) {
    sumsL.fill(0); sumsA.fill(0); sumsB.fill(0); counts.fill(0);
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i];
      let best = 0, bd = 1e9;
      for (let c = 0; c < centers.length; c++) {
        const q = centers[c];
        const d = (p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2 + (p[2] - q[2]) ** 2;
        if (d < bd) { bd = d; best = c; }
      }
      sumsL[best] += p[0]; sumsA[best] += p[1]; sumsB[best] += p[2]; counts[best]++;
    }
    for (let c = 0; c < centers.length; c++) {
      if (counts[c] > 0) {
        centers[c][0] = sumsL[c] / counts[c];
        centers[c][1] = sumsA[c] / counts[c];
        centers[c][2] = sumsB[c] / counts[c];
      }
    }
  }
  return centers.map(c => ({ lab: c, rgb: oklabToRgb(c[0], c[1], c[2]) }));
}

/**
 * Pure pixel-buffer conversion (safe in Node, Browser main thread, or Web Worker).
 */
/**
 * Luminance percentile contrast stretch (default 2nd to 98th percentile -> 0..255).
 * Runs before sharpening, grading, and palette quantization so every photo uses
 * the full dynamic range before k-means picks its 10-12 colours.
 */
function stretch(
  data: Uint8ClampedArray,
  lowPercentile = 2,
  highPercentile = 98,
): Uint8ClampedArray<ArrayBuffer> {
  const out = new Uint8ClampedArray(data.length);
  const hist = new Int32Array(256);
  let count = 0;

  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] < 16) continue;
    const lum = Math.min(255, Math.max(0, Math.round(0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2])));
    hist[lum]++;
    count++;
  }

  if (count === 0) {
    out.set(data);
    return out;
  }

  const lowTarget = count * (lowPercentile / 100);
  const highTarget = count * (highPercentile / 100);
  let lo = 0;
  let hi = 255;
  let acc = 0;
  let foundLo = false;
  for (let v = 0; v < 256; v++) {
    acc += hist[v];
    if (!foundLo && acc >= lowTarget) { lo = v; foundLo = true; }
    if (acc >= highTarget) { hi = v; break; }
  }

  if (hi <= lo) {
    out.set(data);
    return out;
  }

  const scale = 255 / (hi - lo);
  for (let i = 0; i < data.length; i += 4) {
    out[i] = Math.round((data[i] - lo) * scale);
    out[i + 1] = Math.round((data[i + 1] - lo) * scale);
    out[i + 2] = Math.round((data[i + 2] - lo) * scale);
    out[i + 3] = data[i + 3];
  }
  return out;
}

export function pixelizePixels(
  src: Uint8ClampedArray,
  width: number,
  height: number,
  preset: PixelPresetConfig = PIXEL_PRESETS.storybook,
): PixelResult {
  const t0 = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const stretched = stretch(src, 2, 98);
  const crisp = unsharpMask(stretched, width, height, preset.sharpen);
  applyGrade(crisp, preset.grade);

  const palette: PaletteEntry[] = (preset.fixedPalette
    ? preset.fixedPalette.map(rgb => ({ rgb, lab: rgbToOklab(rgb[0], rgb[1], rgb[2]) }))
    : kmeansOklab(crisp, preset.colors)
  ).sort((a, b) => a.lab[0] - b.lab[0]);

  const totalCells = width * height;
  const indices = new Uint16Array(totalCells);
  const opaque = new Uint8Array(totalCells);
  const ditherAmp = preset.dither * 0.13;

  // Step 1: quantize every opaque cell to a sorted palette index (darkest -> lightest).
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = y * width + x;
      const i = idx * 4;
      if (crisp[i + 3] < 16) continue;
      opaque[idx] = 1;

      const [L0, a, b] = rgbToOklab(crisp[i], crisp[i + 1], crisp[i + 2]);
      const L = ditherAmp > 0 ? L0 + BAYER4[(y & 3) * 4 + (x & 3)] * ditherAmp : L0;

      let bestIdx = 0, bd = 1e9;
      for (let p = 0; p < palette.length; p++) {
        const q = palette[p].lab;
        const d = (L - q[0]) ** 2 * 1.35 + (a - q[1]) ** 2 + (b - q[2]) ** 2;
        if (d < bd) { bd = d; bestIdx = p; }
      }
      indices[idx] = bestIdx;
    }
  }

  // Precompute hue-safe darker palette step for each sorted palette entry.
  // Always stays inside the palette, and refuses to jump across unrelated hues (e.g. blue -> orange).
  const darkerStep = new Int16Array(palette.length);
  for (let p = 0; p < palette.length; p++) {
    const [Lp, ap, bp] = palette[p].lab;
    let bestQ = p;
    let bestScore = 1e9;
    for (let q = 0; q < p; q++) {
      const [Lq, aq, bq] = palette[q].lab;
      const dL = Lp - Lq;
      if (dL < 0.03) continue;
      const chromaDistSq = (ap - aq) ** 2 + (bp - bq) ** 2;
      if (chromaDistSq > 0.008) continue; // never cross into an unrelated hue
      const score = chromaDistSq * 6 + dL * dL;
      if (score < bestScore) { bestScore = score; bestQ = q; }
    }
    darkerStep[p] = bestQ;
  }

  // Step 2: palette-bounded edge pass (cannot leave the palette).
  const out = new Uint8ClampedArray(crisp.length);
  const used = new Set<number>();
  const doEdge = preset.outline > 0;

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = y * width + x;
      const i = idx * 4;
      if (!opaque[idx]) { out[i + 3] = 0; continue; }

      let palIdx = indices[idx];
      if (doEdge) {
        const curL = palette[palIdx].lab[0];
        let maxDiff = 0;
        let maxLDiff = 0;
        if (x > 0 && opaque[idx - 1]) {
          const nb = indices[idx - 1];
          maxDiff = Math.max(maxDiff, Math.abs(palIdx - nb));
          maxLDiff = Math.max(maxLDiff, Math.abs(curL - palette[nb].lab[0]));
        }
        if (x + 1 < width && opaque[idx + 1]) {
          const nb = indices[idx + 1];
          maxDiff = Math.max(maxDiff, Math.abs(palIdx - nb));
          maxLDiff = Math.max(maxLDiff, Math.abs(curL - palette[nb].lab[0]));
        }
        if (y > 0 && opaque[idx - width]) {
          const nb = indices[idx - width];
          maxDiff = Math.max(maxDiff, Math.abs(palIdx - nb));
          maxLDiff = Math.max(maxLDiff, Math.abs(curL - palette[nb].lab[0]));
        }
        if (y + 1 < height && opaque[idx + width]) {
          const nb = indices[idx + width];
          maxDiff = Math.max(maxDiff, Math.abs(palIdx - nb));
          maxLDiff = Math.max(maxLDiff, Math.abs(curL - palette[nb].lab[0]));
        }
        if (maxDiff >= 2 && maxLDiff >= 0.16) palIdx = darkerStep[palIdx];
      }

      const rgb = palette[palIdx].rgb;
      out[i] = rgb[0];
      out[i + 1] = rgb[1];
      out[i + 2] = rgb[2];
      out[i + 3] = crisp[i + 3];
      used.add((rgb[0] << 16) | (rgb[1] << 8) | rgb[2]);
    }
  }

  const ms = +((typeof performance !== 'undefined' ? performance.now() : Date.now()) - t0).toFixed(2);
  return { data: out, width, height, colorsUsed: used.size, ms };
}

/**
 * Derives three lightweight parallax planes (far z=0.85, mid z=0.5, near z=0.2)
 * from the Sobel edge energy of a converted canvas so nothing is recomputed per frame.
 */
export function deriveParallaxPlanes(source: HTMLCanvasElement): HTMLCanvasElement[] {
  const sw = source.width, sh = source.height;
  const maxSide = 96;
  const aspect = sw / Math.max(1, sh);
  const w = aspect >= 1 ? maxSide : Math.max(16, Math.round(maxSide * aspect));
  const h = aspect >= 1 ? Math.max(16, Math.round(maxSide / aspect)) : maxSide;

  const probe = document.createElement('canvas');
  probe.width = w; probe.height = h;
  const pctx = probe.getContext('2d', { willReadFrequently: true });
  if (!pctx) return [];
  pctx.drawImage(source, 0, 0, w, h);
  const { data } = pctx.getImageData(0, 0, w, h);

  // Sobel edge magnitude + center-weighted subject prior -> normalized depth z in [0, 1]
  const lum = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) lum[i] = (0.299 * data[i * 4] + 0.587 * data[i * 4 + 1] + 0.114 * data[i * 4 + 2]) / 255;

  const far = new Uint8ClampedArray(data.length);
  const mid = new Uint8ClampedArray(data.length);
  const near = new Uint8ClampedArray(data.length);

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const idx = y * w + x;
      const i = idx * 4;
      let mag = 0;
      if (x > 0 && x < w - 1 && y > 0 && y < h - 1) {
        const gx = -lum[(y - 1) * w + (x - 1)] + lum[(y - 1) * w + (x + 1)]
          - 2 * lum[y * w + (x - 1)] + 2 * lum[y * w + (x + 1)]
          - lum[(y + 1) * w + (x - 1)] + lum[(y + 1) * w + (x + 1)];
        const gy = -lum[(y - 1) * w + (x - 1)] - 2 * lum[(y - 1) * w + x] - lum[(y - 1) * w + (x + 1)]
          + lum[(y + 1) * w + (x - 1)] + 2 * lum[(y + 1) * w + x] + lum[(y + 1) * w + (x + 1)];
        mag = Math.min(1, Math.hypot(gx, gy));
      }
      const dx = (x / Math.max(1, w - 1) - 0.5) * 2;
      const dy = (y / Math.max(1, h - 1) - 0.5) * 2;
      const center = Math.max(0, 1 - Math.hypot(dx, dy) * 0.85);
      const salience = mag * 0.6 + center * 0.4;

      // Far plane always holds the full base so zero gaps appear during 3px drift
      far[i] = data[i]; far[i + 1] = data[i + 1]; far[i + 2] = data[i + 2]; far[i + 3] = data[i + 3];
      if (salience >= 0.34) {
        mid[i] = data[i]; mid[i + 1] = data[i + 1]; mid[i + 2] = data[i + 2]; mid[i + 3] = data[i + 3];
      }
      if (salience >= 0.56) {
        near[i] = data[i]; near[i + 1] = data[i + 1]; near[i + 2] = data[i + 2]; near[i + 3] = data[i + 3];
      }
    }
  }
  probe.width = probe.height = 0;

  return [far, mid, near].map(buf => {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    c.getContext('2d')?.putImageData(new ImageData(buf, w, h), 0, 0);
    return c;
  });
}

export interface FaceBox {
  x: number;
  y: number;
  w: number;
  h: number;
}

/**
 * Computes the pixel grid dimensions for a source size and preset.
 * When the smallest detected face is supplied, scales the grid up so that face
 * gets at least 24 cells tall (clamping the long edge at 320).
 */
export function gridForPreset(
  sw: number,
  sh: number,
  presetId: PixelArtPresetId,
  face?: FaceBox,
): { w: number; h: number } {
  const preset = PIXEL_PRESETS[presetId];
  const aspect = sw / Math.max(1, sh);
  let longEdge = preset.grid;
  let w = aspect >= 1 ? longEdge : Math.max(24, Math.round(longEdge * aspect));
  let h = aspect >= 1 ? Math.max(24, Math.round(longEdge / aspect)) : longEdge;

  if (face && face.h > 0 && sh > 0) {
    const cells = Math.round((face.h / sh) * h);
    if (cells < 24) {
      const targetLong = Math.min(320, Math.round(longEdge * (24 / Math.max(1, cells))));
      longEdge = Math.max(longEdge, targetLong);
      w = aspect >= 1 ? longEdge : Math.max(24, Math.round(longEdge * aspect));
      h = aspect >= 1 ? Math.max(24, Math.round(longEdge / aspect)) : longEdge;
    }
  }
  return { w, h };
}

/**
 * Non-destructively converts any image/canvas into a whole-cell integer-upscaled pixel-art canvas,
 * leaving the original untouched.
 */
export function pixelizeToCanvas(
  source: HTMLImageElement | HTMLCanvasElement | ImageBitmap,
  presetId: PixelPresetId,
  face?: FaceBox,
): HTMLCanvasElement {
  const sw = 'naturalWidth' in source ? source.naturalWidth || source.width : source.width;
  const sh = 'naturalHeight' in source ? source.naturalHeight || source.height : source.height;
  const out = document.createElement('canvas');

  if (presetId === 'original' || isPolaroidPreset(presetId)) {
    out.width = sw;
    out.height = sh;
    out.getContext('2d')?.drawImage(source, 0, 0, sw, sh);
    return out;
  }

  const preset = PIXEL_PRESETS[presetId];
  const { w: gw, h: gh } = gridForPreset(sw, sh, presetId, face);
  const scale = Math.max(1, Math.round(sw / gw));
  out.width = gw * scale;
  out.height = gh * scale;
  const octx = out.getContext('2d');
  if (!octx) return out;

  const small = document.createElement('canvas');
  small.width = gw;
  small.height = gh;
  const sctx = small.getContext('2d', { willReadFrequently: true });
  if (!sctx) return out;
  sctx.imageSmoothingEnabled = true;
  sctx.imageSmoothingQuality = 'high';
  sctx.drawImage(source, 0, 0, gw, gh);
  const id = sctx.getImageData(0, 0, gw, gh);
  const res = pixelizePixels(id.data, gw, gh, preset);
  sctx.putImageData(new ImageData(res.data, gw, gh), 0, 0);

  octx.imageSmoothingEnabled = false;
  octx.drawImage(small, 0, 0, out.width, out.height);
  small.width = small.height = 0; // release temporary buffer immediately
  return out;
}
