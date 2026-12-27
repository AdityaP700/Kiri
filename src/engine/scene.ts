import type { Depth } from './cut';
import { OW, WIDTH, type Sheet, type Stack } from './draw';
import { freeSheet, makeLayers, type Material } from './layers';
import { blankCanvas, free, pen } from './photo';
import { deriveParallaxPlanes, pixelizeToCanvas, type PixelPresetId } from './pixelize';
import { EngineError, type Design, type Scene } from './types';

/** The photo and its depth, shared by every cut made from them. */
export class Source implements Material {
  private users = 0;
  constructor(readonly photo: HTMLCanvasElement, readonly depth: Depth, readonly whole: HTMLCanvasElement | null = null) {}
  hold(): this { this.users++; return this; }
  release(): void { if (--this.users) return; free(this.photo); if (this.whole) free(this.whole); }
}

function shrunk(image: HTMLCanvasElement, width: number): HTMLCanvasElement {
  const w = Math.round(OW * width / WIDTH), c = blankCanvas(w, Math.round(w * image.height / image.width)), x = pen(c);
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
    had ??= this.layers.map(({ image, shadow }) => ({ image: shrunk(image, step), shadow }));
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
): Promise<PaperScene> {
  source.hold();
  let pix: HTMLCanvasElement | null = null;
  try {
    const material: Material = preset === 'original'
      ? source
      : { photo: (pix = pixelizeToCanvas(source.photo, preset)), depth: source.depth, whole: null };
    const planes = deriveParallaxPlanes(material.photo);
    const { layers, busyTop, flat } = await makeLayers(material, design, signal);
    return new PaperScene(aspect, layers, busyTop, source, flat, planes);
  } finally {
    if (pix) free(pix);
    source.release();
  }
}

export function ours(scene: Scene): PaperScene {
  if (scene instanceof PaperScene) return scene;
  throw new EngineError('unknown', 'not a scene from this engine');
}
