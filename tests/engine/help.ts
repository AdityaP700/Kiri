import { engine, type Design, type SampleId, type View } from '@/engine';
import { PaperScene } from '@/engine/scene';
import type { Sheet } from '@/engine/draw';
import * as oldLayers from '../../reference/layers.js';
import * as oldScene from '../../reference/scene.js';

export const canvasOf = (width: number, height: number) => Object.assign(document.createElement('canvas'), { width, height });
export function penOf(c: HTMLCanvasElement) {
  const g = c.getContext('2d', { willReadFrequently: true });
  if (!g) throw new Error('no canvas');
  return g;
}
export const load = (src: string) => new Promise<HTMLImageElement>((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });

export interface OldSource { photo: HTMLCanvasElement; depth: { d: Float32Array; w: number; h: number }; aspect: number }
type OldLayer = Sheet & { covers: ((x0: number, y0: number, x1: number, y1: number) => number) | null };

/** crop() of reference/app.js, which cannot be imported because it runs the old page. */
export function oldCrop(img: CanvasImageSource, iw: number, ih: number) {
  const aspect = Math.max(.75, Math.min(1.34, iw / ih)), cw = Math.min(iw, ih * aspect), ch = cw / aspect;
  const w = Math.round(aspect >= 1 ? 1000 : 1000 * aspect), h = Math.round(w / aspect), c = canvasOf(w, h), x = c.getContext('2d');
  if (!x) throw new Error('no canvas');
  x.imageSmoothingQuality = 'high'; x.fillStyle = '#fff'; x.fillRect(0, 0, w, h);
  const rect = [(iw - cw) / 2, (ih - ch) / (iw < ih ? 2.6 : 2), cw, ch] as const;
  x.drawImage(img, ...rect, 0, 0, w, h);
  return { c, aspect, rect };
}

/** sample() of reference/app.js. */
export async function oldSample(id: SampleId): Promise<OldSource> {
  const img = await load(`/samples/${id}.jpg`), map = await load(`/samples/${id}-depth.png`);
  const { c, aspect, rect } = oldCrop(img, img.width, img.height), k = map.width / img.width;
  const t = canvasOf(Math.round(rect[2] * k), Math.round(rect[3] * k)), x = t.getContext('2d');
  if (!x) throw new Error('no canvas');
  x.drawImage(map, rect[0] * k, rect[1] * k, rect[2] * k, rect[3] * k, 0, 0, t.width, t.height);
  const p = x.getImageData(0, 0, t.width, t.height).data, d = new Float32Array(p.length / 4);
  for (let i = 0; i < d.length; i++) d[i] = p[i * 4] / 255;
  return { photo: c, depth: { d, w: t.width, h: t.height }, aspect };
}
export const oldCut = (s: OldSource, design: Design) => oldLayers.makeLayers(s.photo, s.depth, design) as OldLayer[];

export function oldDraw(layers: OldLayer[], aspect: number, design: Design, view: View, year: number): HTMLCanvasElement {
  const [w, h] = oldScene.size(aspect), c = canvasOf(w, h);
  oldScene.draw(penOf(c), { ...design, year, layers, aspect }, view);
  return c;
}
/** The new drawing code fed with the old code's paper, so only the drawing is compared. */
export const asScene = (layers: OldLayer[], aspect: number) => new PaperScene(aspect, layers, (layers[1]?.covers?.(.14, .04, .86, .3) ?? 0) >= .4);

export function newDraw(scene: ReturnType<typeof engine.blank>, design: Design, view: View, width = 1080): HTMLCanvasElement {
  const { height } = engine.size(scene.aspect), c = canvasOf(width, Math.round(height * width / 1080));
  engine.draw(penOf(c), scene, design, view);
  return c;
}

/** mean and worst difference per colour channel, 0 to 255, and the share of pixels more than 16 off. */
export function difference(a: HTMLCanvasElement, b: HTMLCanvasElement) {
  if (a.width !== b.width || a.height !== b.height) throw new Error(`${a.width}x${a.height} against ${b.width}x${b.height}`);
  const p = penOf(a).getImageData(0, 0, a.width, a.height).data, q = penOf(b).getImageData(0, 0, b.width, b.height).data;
  let sum = 0, worst = 0, off = 0;
  for (let i = 0; i < p.length; i += 4) {
    let here = 0;
    for (let k = 0; k < 4; k++) { const d = Math.abs(p[i + k] - q[i + k]); sum += d; here = Math.max(here, d); }
    worst = Math.max(worst, here); if (here > 16) off++;
  }
  return { mean: sum / p.length, worst, off: off / (p.length / 4) };
}

