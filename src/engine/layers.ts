import { cutSize, type CutRequest, type Depth } from './cut';
import { shapes } from './cutter';
import type { Sheet } from './draw';
import type { Rings } from './outline';
import { blankCanvas, free, pen } from './photo';
import { check, until } from './signal';

// Asks for the shapes in a worker, then paints them into sheets here.

/** Lets the page breathe between two heavy bits of painting. */
const breathe = () => new Promise<void>(ok => { const { port1, port2 } = new MessageChannel(); port1.onmessage = () => { port1.close(); ok(); }; port2.postMessage(0); });

/** Paper white, for rims and frames. */
const PAPER = '#fffcf4';

function pathOf(rings: Rings, W: number, H: number): Path2D {
  const p = new Path2D();
  for (const r of rings) { p.moveTo(r[0] * W, r[1] * H); for (let i = 2; i < r.length; i += 2) p.lineTo(r[i] * W, r[i + 1] * H); p.closePath(); }
  return p;
}

export interface Material {
  /** Already cropped to the opening. */
  readonly photo: HTMLCanvasElement;
  /** The uncropped picture, if the crop took something off. A flat one is shown whole. */
  readonly whole: HTMLCanvasElement | null;
  readonly depth: Depth;
  /** Pixel-art grid dimensions when the photo has been quantized. */
  readonly cells?: { w: number; h: number };
}

/** Far to near. */
export async function makeLayers(
  { photo, whole, depth, cells }: Material, { count, edge }: Pick<CutRequest, 'count' | 'edge'>, signal?: AbortSignal,
): Promise<{ layers: Sheet[]; busyTop: boolean; flat: boolean }> {
  const PW = photo.width, PH = photo.height, { w, h } = cutSize(PW, PH), { w: W, h: H } = cutSize(PW, PH, 800);
  const read = (w: number, h: number) => {
    const c = blankCanvas(w, h), x = pen(c, { willReadFrequently: true });
    x.imageSmoothingQuality = 'high'; x.drawImage(photo, 0, 0, w, h);
    const { data } = x.getImageData(0, 0, w, h); free(c); return data;
  };
  const cut = await until(signal, shapes({ rgba: read(w, h), w, h, fine: read(W, H), W, H, depth, count, edge }));
  if (cut.flat) return { layers: [card(whole ?? photo, PW, PH, cells)], busyTop: true, flat: true };

  const small = blankCanvas(w, h), sx = pen(small), stamp = (px: Uint8ClampedArray<ArrayBuffer>, onto: CanvasRenderingContext2D) => {
    sx.putImageData(new ImageData(px, w, h), 0, 0); onto.drawImage(small, 0, 0, PW, PH);
  };
  const layers: Sheet[] = [];
  try {
    for (const { behind, cut: line } of cut.sheets) {
      const image = blankCanvas(PW, PH), p = pen(image);
      if (cells) {
        const k = Math.max(1, Math.floor(PW / cells.w));
        const dw = cells.w * k, dh = cells.h * k;
        p.imageSmoothingEnabled = false;
        p.drawImage(photo, Math.floor((PW - dw) / 2), Math.floor((PH - dh) / 2), dw, dh);
        p.imageSmoothingEnabled = true;
      } else {
        p.imageSmoothingQuality = 'high'; p.drawImage(photo, 0, 0);
      }
      if (behind) {
        p.globalCompositeOperation = 'destination-in'; stamp(behind.keep, p);
        p.globalCompositeOperation = 'destination-over'; stamp(behind.fill, p);
      }
      let shadow: HTMLCanvasElement | null = null;
      if (line) {
        const outline = pathOf(line.outline, PW, PH);
        p.globalCompositeOperation = 'destination-in'; p.fill(outline, 'evenodd');
        // The rim goes under the picture, so one canvas is enough.
        p.globalCompositeOperation = 'destination-over'; p.fillStyle = p.strokeStyle = PAPER; p.lineJoin = 'round';
        if (line.torn) p.fill(pathOf(line.torn, PW, PH), 'evenodd');
        else if (line.edge) { p.lineWidth = 2 * line.edge * PW; p.stroke(outline); }
        shadow = blankCanvas(w, h); pen(shadow).putImageData(new ImageData(line.shadow, w, h), 0, 0);
      }
      p.globalCompositeOperation = 'source-over';
      layers.push({ image, shadow, cells });
      await breathe(); check(signal);
    }
  } catch (e) { layers.forEach(freeSheet); throw e; } finally { free(small); }
  return { layers, busyTop: cut.busyTop, flat: false };
}

/** A flat picture, whole, on a paper card that stands on the floor of the box. */
function card(picture: HTMLCanvasElement, W: number, H: number, cells?: { w: number; h: number }): Sheet {
  const rim = W * .022, foot = W * .05;
  let w: number, h: number;
  if (cells) {
    const k = Math.max(1, Math.floor(Math.min(W * .84 / cells.w, (H * .87 - rim - foot) / cells.h)));
    w = cells.w * k;
    h = cells.h * k;
  } else {
    const k = Math.min(W * .84 / picture.width, (H * .87 - rim - foot) / picture.height);
    w = picture.width * k;
    h = picture.height * k;
  }
  const cw = w + 2 * rim, ch = Math.max(h + rim + foot, cw * .5), x = (W - cw) / 2, y = H - ch;   // a long strip gets a taller card
  const image = blankCanvas(W, H), p = pen(image), px = Math.round(x + rim), py = Math.round(y + (ch - foot + rim - h) / 2);
  p.fillStyle = PAPER; p.fillRect(x, y, cw, ch);
  if (cells) {
    p.imageSmoothingEnabled = false;
    p.drawImage(picture, px, py, w, h);
    p.imageSmoothingEnabled = true;
  } else {
    p.imageSmoothingQuality = 'high'; p.drawImage(picture, px, py, w, h);
  }
  p.strokeStyle = 'rgba(20,5,15,.14)'; p.lineWidth = 1.5; p.strokeRect(px, py, w, h);
  const s = .5, shadow = blankCanvas(Math.round(W * s), Math.round(H * s)), g = pen(shadow);
  g.shadowColor = '#000'; g.shadowBlur = W * s * .03; g.shadowOffsetX = W;   // only the shadow lands on the canvas
  g.fillRect(x * s - W, y * s, cw * s, ch * s);
  return { image, shadow, cells };
}

export function freeSheet({ image, shadow }: Sheet): void { free(image); if (shadow) free(shadow); }
