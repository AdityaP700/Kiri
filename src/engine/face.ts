import type { FaceDetector, ImageSegmenter } from '@mediapipe/tasks-vision';
import type { Depth } from './cut';
import type { FaceBox } from './pixelize';

const WASM_BASE = '/mp/wasm';
const SHORT_RANGE_MODEL = '/mp/blaze_face_short_range.tflite';
const SELFIE_SEGMENTER_MODEL = '/mp/selfie_segmenter.tflite';

export interface PersonMask {
  /** 0..1 foreground person probability per pixel. */
  mask: Float32Array;
  w: number;
  h: number;
}

type VisionFileset = Awaited<ReturnType<(typeof import('@mediapipe/tasks-vision'))['FilesetResolver']['forVisionTasks']>>;
let filesetPromise: Promise<VisionFileset | null> | null = null;
let detectorPromise: Promise<FaceDetector | null> | null = null;
let segmenterPromise: Promise<ImageSegmenter | null> | null = null;

async function getFileset(): Promise<VisionFileset | null> {
  if (!filesetPromise) {
    filesetPromise = import('@mediapipe/tasks-vision')
      .then(({ FilesetResolver }) => FilesetResolver.forVisionTasks(WASM_BASE))
      .catch(() => null);
  }
  return filesetPromise;
}

async function createDetector(): Promise<FaceDetector | null> {
  try {
    const [{ FaceDetector: MPFaceDetector }, fileset] = await Promise.all([
      import('@mediapipe/tasks-vision'),
      getFileset(),
    ]);
    if (!fileset) return null;
    try {
      return await MPFaceDetector.createFromOptions(fileset, {
        baseOptions: { modelAssetPath: SHORT_RANGE_MODEL, delegate: 'GPU' },
        runningMode: 'IMAGE',
        minDetectionConfidence: 0.68,
      });
    } catch {
      return await MPFaceDetector.createFromOptions(fileset, {
        baseOptions: { modelAssetPath: SHORT_RANGE_MODEL, delegate: 'CPU' },
        runningMode: 'IMAGE',
        minDetectionConfidence: 0.68,
      });
    }
  } catch {
    return null;
  }
}

async function createSegmenter(): Promise<ImageSegmenter | null> {
  try {
    const [{ ImageSegmenter: MPImageSegmenter }, fileset] = await Promise.all([
      import('@mediapipe/tasks-vision'),
      getFileset(),
    ]);
    if (!fileset) return null;
    const opts = (delegate: 'GPU' | 'CPU') => ({
      baseOptions: { modelAssetPath: SELFIE_SEGMENTER_MODEL, delegate },
      runningMode: 'IMAGE' as const,
      outputCategoryMask: false,
      outputConfidenceMasks: true,
    });
    try {
      return await MPImageSegmenter.createFromOptions(fileset, opts('GPU'));
    } catch {
      return await MPImageSegmenter.createFromOptions(fileset, opts('CPU'));
    }
  } catch {
    return null;
  }
}

function getDetector(): Promise<FaceDetector | null> {
  if (!detectorPromise) detectorPromise = createDetector();
  return detectorPromise;
}

function getSegmenter(): Promise<ImageSegmenter | null> {
  if (!segmenterPromise) segmenterPromise = createSegmenter();
  return segmenterPromise;
}

/**
 * Detects faces in a bitmap or canvas using self-hosted MediaPipe BlazeFace.
 * Returns bounding boxes in source pixels, sorted by area ascending (smallest first).
 * Never throws; returns [] on any failure so photo conversion always succeeds.
 */
export async function detectFaces(bitmap: ImageBitmap | HTMLCanvasElement): Promise<FaceBox[]> {
  if (typeof window === 'undefined') return [];
  try {
    const detector = await getDetector();
    if (!detector) return [];
    const result = detector.detect(bitmap);
    const boxes: FaceBox[] = [];
    for (const det of result.detections) {
      const b = det.boundingBox;
      if (!b || b.width <= 0 || b.height <= 0) continue;
      boxes.push({ x: b.originX, y: b.originY, w: b.width, h: b.height });
    }
    boxes.sort((a, b) => (a.w * a.h) - (b.w * b.h));
    return boxes;
  } catch {
    return [];
  }
}

/**
 * Segments human subjects (head, hair, glasses, torso) using self-hosted MediaPipe Selfie Segmenter (~249 KB).
 * Returns a 0..1 person probability mask or null if unavailable. Never throws.
 */
export async function segmentPerson(bitmap: ImageBitmap | HTMLCanvasElement): Promise<PersonMask | null> {
  if (typeof window === 'undefined') return null;
  try {
    const segmenter = await getSegmenter();
    if (!segmenter) return null;
    const result = segmenter.segment(bitmap);
    try {
      const masks = result.confidenceMasks;
      if (!masks || masks.length === 0) return null;
      // Binary selfie_segmenter emits either [person] or [background, person].
      const target = masks.length > 1 ? masks[1] : masks[0];
      const raw = target.getAsFloat32Array();
      return {
        mask: Float32Array.from(raw),
        w: target.width,
        h: target.height,
      };
    } finally {
      result.close();
    }
  } catch {
    return null;
  }
}

function sampleBilinear(src: Float32Array, sw: number, sh: number, u: number, v: number): number {
  const fx = Math.max(0, Math.min(sw - 1, u * (sw - 1)));
  const fy = Math.max(0, Math.min(sh - 1, v * (sh - 1)));
  const x0 = Math.floor(fx), y0 = Math.floor(fy);
  const x1 = Math.min(sw - 1, x0 + 1), y1 = Math.min(sh - 1, y0 + 1);
  const tx = fx - x0, ty = fy - y0;
  const a = src[y0 * sw + x0] * (1 - tx) + src[y0 * sw + x1] * tx;
  const b = src[y1 * sw + x0] * (1 - tx) + src[y1 * sw + x1] * tx;
  return a * (1 - ty) + b * ty;
}

/**
 * Conditions a depth map when human faces or a person silhouette are present so the paper cutter:
 * 1. NEVER slices through a face, nose, glasses, eyes, or head (cohesive foreground plane).
 * 2. Traces cleanly around the human's actual silhouette (hair, shoulders, body) against the background.
 * Leaves non-human landscapes and architecture 100% untouched.
 */
export function conditionHumanDepth(
  depth: Depth,
  photoW: number,
  photoH: number,
  faces: readonly FaceBox[],
  personMask: PersonMask | null,
): Depth {
  const { d, w, h } = depth;
  const n = w * h;

  // Check if personMask actually contains a meaningful human subject (between 3% and 99% of frame).
  let maskCoverage = 0;
  if (personMask && personMask.mask.length === personMask.w * personMask.h) {
    let fg = 0;
    for (let i = 0; i < personMask.mask.length; i++) if (personMask.mask[i] >= 0.5) fg++;
    maskCoverage = fg / personMask.mask.length;
  }
  const useMask = !!personMask && (maskCoverage >= 0.03 || faces.length > 0) && maskCoverage >= 0.015;
  if (!useMask && faces.length === 0) return depth;

  // Normalize original depth range to 0..1 for clean band remapping.
  let dMin = Infinity, dMax = -Infinity;
  for (let i = 0; i < n; i++) {
    if (d[i] < dMin) dMin = d[i];
    if (d[i] > dMax) dMax = d[i];
  }
  const dSpan = Math.max(1e-5, dMax - dMin);

  // Measure each detected face's median depth so face protection ONLY flattens foreground face pixels
  // and NEVER stamps an artificial oval cutout over background pixels or slices tall ears/hats.
  const ellipses = faces.map(f => {
    const cx = (f.x + f.w * 0.5) / photoW;
    const cy = (f.y + f.h * 0.44) / photoH;
    const rx = Math.max(0.04, (f.w * 0.65) / photoW);
    const ry = Math.max(0.05, (f.h * 0.72) / photoH);
    const samples: number[] = [];
    const x0 = Math.max(0, Math.floor((f.x / photoW) * w));
    const x1 = Math.min(w - 1, Math.ceil(((f.x + f.w) / photoW) * w));
    const y0 = Math.max(0, Math.floor((f.y / photoH) * h));
    const y1 = Math.min(h - 1, Math.ceil(((f.y + f.h) / photoH) * h));
    for (let yy = y0; yy <= y1; yy++) {
      for (let xx = x0; xx <= x1; xx++) {
        samples.push((d[yy * w + xx] - dMin) / dSpan);
      }
    }
    samples.sort((a, b) => a - b);
    const median = samples.length ? samples[Math.floor(samples.length * 0.55)] : 0.7;
    return { cx, cy, rx, ry, median };
  });

  const out = new Float32Array(n);
  for (let y = 0; y < h; y++) {
    const v = (y + 0.5) / h;
    for (let x = 0; x < w; x++) {
      const u = (x + 0.5) / w;
      const idx = y * w + x;
      const origNorm = (d[idx] - dMin) / dSpan;

      let p = useMask && personMask ? sampleBilinear(personMask.mask, personMask.w, personMask.h, u, v) : 0;

      // Depth-gated face protection: flattens nose/cheeks/glasses on the foreground subject
      // without ever carving a synthetic oval circle into the background.
      for (const e of ellipses) {
        const dist = Math.hypot((u - e.cx) / e.rx, (v - e.cy) / e.ry);
        if (dist < 1.05 && origNorm >= e.median - 0.24) {
          const wFace = dist <= 0.78 ? 1 : Math.max(0, 1 - (dist - 0.78) / 0.27);
          if (wFace > p) p = wFace;
        }
      }

      // Smoothstep person mask across silhouette boundary:
      // Background -> [0.06, 0.46], Person -> tight cohesive band [0.84, 0.89] (spread 0.05 < cut gap 0.09).
      const t = Math.max(0, Math.min(1, (p - 0.25) / 0.40));
      const smoothP = t * t * (3 - 2 * t);
      const bgDepth = 0.06 + origNorm * 0.40;
      const fgDepth = 0.84 + origNorm * 0.05;
      out[idx] = bgDepth * (1 - smoothP) + fgDepth * smoothP;
    }
  }

  return { d: out, w, h };
}
