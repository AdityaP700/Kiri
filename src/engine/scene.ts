import type { Depth } from './cut';
import { OW, WIDTH, type Sheet, type Stack } from './draw';
import { conditionHumanDepth, detectFaces, segmentPerson } from './face';
import { freeSheet, makeLayers, type Material } from './layers';
import { blankCanvas, free, pen } from './photo';
import { deriveParallaxPlanes, gridForPreset, pixelizeToCanvas, type FaceBox, type PixelPresetId } from './pixelize';
import { isPolaroidPreset, polaroidToCanvas, type PolaroidPresetId } from './polaroid';
import { EngineError, type Design, type Scene } from './types';

/** The photo and its depth, shared by every cut made from them. */
export class Source implements Material {
  private users = 0;
  constructor(readonly photo: HTMLCanvasElement, readonly depth: Depth, readonly whole: HTMLCanvasElement | null = null) {}
  hold(): this { this.users++; return this; }
  release(): void { if (--this.users) return; free(this.photo); if (this.whole) free(this.whole); }
}

function shrunk(image: HTMLCanvasElement, width: number, cells?: { w: number; h: number }): HTMLCanvasElement {
  const target = Math.max(1, Math.round(OW * width / WIDTH));
  if (cells) {
    // Whole-divisor shrink only so cell edges never land on half pixels.
    const k = Math.max(1, Math.floor(image.width / target));
    const nw = Math.max(1, Math.round(image.width / k));
    const nh = Math.max(1, Math.round(image.height / k));
    const c = blankCanvas(nw, nh), x = pen(c);
    x.imageSmoothingEnabled = false;
    x.drawImage(image, 0, 0, nw, nh);
    return c;
  }
  const c = blankCanvas(target, Math.round(target * image.height / image.width)), x = pen(c);
  x.imageSmoothingQuality = 'high'; x.drawImage(image, 0, 0, c.width, c.height);
  return c;
}

export class PaperScene implements Scene, Stack {
  layers: readonly Sheet[];
  private users = 1;
  private open = true;
  /** Without a source the scene is a plain sheet. */
  constructor(
    readonly aspect: number,
    layers: readonly Sheet[],
    readonly busyTop = false,
    readonly source: Source | null = null,
    readonly flat = false,
    readonly planes?: readonly HTMLCanvasElement[],
    readonly polaroid?: { preset: PolaroidPresetId; dateStamp?: string },
  ) {
    this.layers = layers; source?.hold();
  }
  private small = new Map<number, readonly Sheet[]>();
  /** Keeps the two sizes used last: the box on the page, and one more. */
  sheetsFor(width: number): readonly Sheet[] {
    const step = Math.ceil(width / 120) * 120;
    if (step >= WIDTH || !this.source) return this.layers;
    let had = this.small.get(step);
    this.small.delete(step);
    had ??= this.layers.map(({ image, shadow, cells }) => ({ image: shrunk(image, step, cells), shadow, cells }));
    this.small.set(step, had);
    for (const [old, sheets] of this.small) if (this.small.size > 2) { sheets.forEach(s => free(s.image)); this.small.delete(old); }
    return had;
  }
  get sheets(): number { return this.layers.length; }
  get disposed(): boolean { return !this.open; }
  /** Keeps the paper alive while a clip is being recorded. Call the answer when done. */
  hold(): () => void {
    this.users++; let held = true;
    return () => { if (held) { held = false; this.release(); } };
  }
  dispose(): void { if (this.open) { this.open = false; this.release(); } }
  private release(): void {
    if (--this.users) return;
    this.small.forEach(sheets => sheets.forEach(s => free(s.image))); this.small.clear();
    this.planes?.forEach(free);
    this.layers.forEach(freeSheet); this.layers = []; this.source?.release();
  }
}

export async function cutScene(
  source: Source,
  aspect: number,
  design: Design,
  signal?: AbortSignal,
  preset: PixelPresetId = 'original',
  face?: FaceBox,
): Promise<PaperScene> {
  source.hold();
  let pix: HTMLCanvasElement | null = null;
  let gradedWhole: HTMLCanvasElement | null = null;
  try {
    // Detect human faces & person silhouette once (runs in ~5-8ms via self-hosted MediaPipe WASM)
    // so the paper cutter NEVER slices through a face/nose/glasses and traces cleanly around humans.
    const [faces, personMask] = await Promise.all([
      face ? Promise.resolve([face]) : detectFaces(source.photo),
      segmentPerson(source.photo),
    ]);
    const safeDepth = conditionHumanDepth(source.depth, source.photo.width, source.photo.height, faces, personMask);

    if (isPolaroidPreset(preset)) {
      pix = polaroidToCanvas(source.photo, preset);
      if (source.whole) gradedWhole = polaroidToCanvas(source.whole, preset);
      const material: Material = { photo: pix, depth: safeDepth, whole: gradedWhole };
      const { layers, busyTop, flat } = await makeLayers(material, design, signal);
      const now = new Date();
      const stamp = `'${String(now.getFullYear()).slice(-2)}`;
      return new PaperScene(aspect, layers, busyTop, source, flat, undefined, { preset, dateStamp: stamp });
    }
    const smallestFace = face ?? faces[0];
    const cells = preset === 'original' ? undefined : gridForPreset(source.photo.width, source.photo.height, preset, smallestFace);
    const material: Material = preset === 'original'
      ? { photo: source.photo, depth: safeDepth, whole: source.whole }
      : { photo: (pix = pixelizeToCanvas(source.photo, preset, smallestFace)), depth: safeDepth, whole: null, cells };
    const { layers, busyTop, flat } = await makeLayers(material, design, signal);
    const planes = preset !== 'original' && flat ? deriveParallaxPlanes(material.photo) : undefined;
    return new PaperScene(aspect, layers, busyTop, source, flat, planes);
  } finally {
    if (pix) free(pix);
    if (gradedWhole) free(gradedWhole);
    source.release();
  }
}

export function ours(scene: Scene): PaperScene {
  if (scene instanceof PaperScene) return scene;
  throw new EngineError('unknown', 'not a scene from this engine');
}
