import { blankCanvas, pen } from './photo';

/**
 * Zero-dependency instant-film color grading engine for Kiri.
 * - Precomputed 3x256 Uint8Array LUTs per film stock (matte lifted blacks, gentle S-curve, split-toning)
 * - Fixed-point Rec.601 desaturation + LUT mapping (~3–6ms on a 1000px photo)
 * - Cached deterministic 128x128 monochrome analog film grain tile composited via 'overlay'
 * - 100% on-device, deterministic across live preview, kiri.png, and 8s video clips.
 */

export type PolaroidPresetId = 'polaroid600' | 'polaroidSx70' | 'polaroidInstax';

export interface PolaroidPreset {
  id: PolaroidPresetId;
  name: string;
  tagline: string;
  /** Gentle S-curve strength (0..1). */
  sCurve: number;
  /** Lifted matte black floor (0..0.18). */
  blackFloor: number;
  /** Creamy paper highlight ceiling (0.9..1). */
  whiteCeil: number;
  /** Saturation multiplier (0..1, 1 = full). */
  saturation: number;
  /** Highlight RGB shift (warm cream/amber). */
  hiShift: readonly [number, number, number];
  /** Shadow RGB shift (subtle teal/vintage). */
  shShift: readonly [number, number, number];
  /** Midtone RGB shift. */
  midShift: readonly [number, number, number];
  /** Analog grain overlay opacity (0..0.22). */
  grainAlpha: number;
  /** Warmth of cardstock paper tint. */
  cardTop: string;
  cardBottom: string;
  /** Corner analog light-leak rgba (soft warm vintage film burn). */
  leakColor: string;
  /** Subtle quartz date stamp color inside aperture. */
  stampColor: string;
}

export const POLAROID_PRESETS: Readonly<Record<PolaroidPresetId, PolaroidPreset>> = {
  polaroid600: {
    id: 'polaroid600',
    name: '600 Classic',
    tagline: 'Creamy golden highlights, faded matte blacks, teal-cool shadows',
    sCurve: 0.36,
    blackFloor: 0.105,
    whiteCeil: 0.955,
    saturation: 0.80,
    hiShift: [0.088, 0.044, -0.095],
    shShift: [-0.042, 0.036, 0.068],
    midShift: [0.022, 0.018, -0.018],
    grainAlpha: 0.135,
    cardTop: '#fcf8f0',
    cardBottom: '#ebe2d0',
    leakColor: 'rgba(255, 146, 74, 0.22)',
    stampColor: 'rgba(255, 118, 48, 0.88)',
  },
  polaroidSx70: {
    id: 'polaroidSx70',
    name: 'SX-70 Warm',
    tagline: 'Rich amber highlights, deep velvety shadows, nostalgic light leak',
    sCurve: 0.46,
    blackFloor: 0.122,
    whiteCeil: 0.942,
    saturation: 0.74,
    hiShift: [0.125, 0.056, -0.135],
    shShift: [0.036, 0.012, -0.028],
    midShift: [0.048, 0.018, -0.044],
    grainAlpha: 0.16,
    cardTop: '#faf3e4',
    cardBottom: '#e5d8bf',
    leakColor: 'rgba(255, 118, 52, 0.30)',
    stampColor: 'rgba(255, 102, 36, 0.92)',
  },
  polaroidInstax: {
    id: 'polaroidInstax',
    name: 'Instax Pastel',
    tagline: 'Dreamy high-key contrast, rosy cream midtones, airy pastels',
    sCurve: 0.24,
    blackFloor: 0.082,
    whiteCeil: 0.985,
    saturation: 0.84,
    hiShift: [0.062, 0.032, 0.018],
    shShift: [-0.018, 0.024, 0.058],
    midShift: [0.042, 0.014, 0.032],
    grainAlpha: 0.10,
    cardTop: '#fdfbf8',
    cardBottom: '#f0eae0',
    leakColor: 'rgba(255, 168, 196, 0.22)',
    stampColor: 'rgba(242, 114, 96, 0.84)',
  },
};

export const POLAROID_PRESET_LIST: readonly PolaroidPreset[] = [
  POLAROID_PRESETS.polaroid600,
  POLAROID_PRESETS.polaroidSx70,
  POLAROID_PRESETS.polaroidInstax,
];

export function isPolaroidPreset(id: string): id is PolaroidPresetId {
  return id === 'polaroid600' || id === 'polaroidSx70' || id === 'polaroidInstax';
}

interface FilmLuts {
  r: Uint8Array;
  g: Uint8Array;
  b: Uint8Array;
  sat256: number;
}

const lutCache = new Map<PolaroidPresetId, FilmLuts>();

function clamp255(v: number): number {
  return v <= 0 ? 0 : v >= 255 ? 255 : Math.round(v);
}

function getLuts(id: PolaroidPresetId): FilmLuts {
  let cached = lutCache.get(id);
  if (cached) return cached;

  const p = POLAROID_PRESETS[id];
  const r = new Uint8Array(256);
  const g = new Uint8Array(256);
  const b = new Uint8Array(256);

  for (let i = 0; i < 256; i++) {
    const x = i / 255;
    // Gentle Hermite S-curve
    const smooth = x * x * (3 - 2 * x);
    const s = x + (smooth - x) * p.sCurve;
    // Lifted matte black floor & paper white ceiling
    const t = p.blackFloor + s * (p.whiteCeil - p.blackFloor);
    // Split-toning weights
    const sw = (1 - t) * (1 - t);
    const hw = t * t;
    const mw = 4 * t * (1 - t);

    r[i] = clamp255((t + p.hiShift[0] * hw + p.shShift[0] * sw + p.midShift[0] * mw) * 255);
    g[i] = clamp255((t + p.hiShift[1] * hw + p.shShift[1] * sw + p.midShift[1] * mw) * 255);
    b[i] = clamp255((t + p.hiShift[2] * hw + p.shShift[2] * sw + p.midShift[2] * mw) * 255);
  }

  cached = { r, g, b, sat256: Math.round(p.saturation * 256) };
  lutCache.set(id, cached);
  return cached;
}

/** Pure in-place RGBA pixel pass for deterministic instant-film color grading. */
export function polaroidGradePixels(rgba: Uint8ClampedArray, presetId: PolaroidPresetId): void {
  const { r: lutR, g: lutG, b: lutB, sat256 } = getLuts(presetId);
  for (let i = 0; i < rgba.length; i += 4) {
    if (rgba[i + 3] === 0) continue;
    const cr = rgba[i];
    const cg = rgba[i + 1];
    const cb = rgba[i + 2];
    // Fast Rec.601 luma
    const lum = (77 * cr + 150 * cg + 29 * cb) >> 8;
    const sr = lum + (((cr - lum) * sat256) >> 8);
    const sg = lum + (((cg - lum) * sat256) >> 8);
    const sb = lum + (((cb - lum) * sat256) >> 8);
    rgba[i] = lutR[sr < 0 ? 0 : sr > 255 ? 255 : sr];
    rgba[i + 1] = lutG[sg < 0 ? 0 : sg > 255 ? 255 : sg];
    rgba[i + 2] = lutB[sb < 0 ? 0 : sb > 255 ? 255 : sb];
  }
}

let grainTile: HTMLCanvasElement | null = null;

function getGrainTile(): HTMLCanvasElement {
  if (grainTile) return grainTile;
  const size = 128;
  const c = blankCanvas(size, size);
  const ctx = pen(c);
  const img = ctx.createImageData(size, size);
  const d = img.data;
  // Deterministic Lehmer PRNG for triangular-distribution analog grain
  let s = 133791;
  const next = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < d.length; i += 4) {
    // Triangular distribution centered at 128 (neutral for 'overlay')
    const n = (next() + next() - 1) * 58;
    const v = clamp255(128 + n);
    d[i] = v;
    d[i + 1] = v;
    d[i + 2] = v;
    d[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  grainTile = c;
  return c;
}

/**
 * Produces a newly allocated instant-film graded canvas from any source photo canvas.
 * Caller owns and must free() the returned canvas.
 */
export function polaroidToCanvas(source: HTMLCanvasElement, presetId: PolaroidPresetId): HTMLCanvasElement {
  const w = source.width;
  const h = source.height;
  const out = blankCanvas(w, h);
  const ctx = pen(out, { willReadFrequently: true });
  ctx.drawImage(source, 0, 0, w, h);

  const img = ctx.getImageData(0, 0, w, h);
  polaroidGradePixels(img.data, presetId);
  ctx.putImageData(img, 0, 0);

  // Composite deterministic monochrome analog film grain once
  const p = POLAROID_PRESETS[presetId];
  if (p.grainAlpha > 0) {
    const pat = ctx.createPattern(getGrainTile(), 'repeat');
    if (pat) {
      ctx.save();
      ctx.globalCompositeOperation = 'overlay';
      ctx.globalAlpha = p.grainAlpha;
      ctx.fillStyle = pat;
      ctx.fillRect(0, 0, w, h);
      ctx.restore();
    }
  }

  return out;
}
