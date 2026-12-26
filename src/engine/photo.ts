import { decode } from './cutter';
import { EngineError } from './types';
import { check, until } from './signal';

// Opens a picture and crops it to the opening of the box. The picture only ever lives in memory.

export interface Print { canvas: HTMLCanvasElement; aspect: number }
/** whole: the same picture uncropped, if the crop took something off. */
export interface Opened extends Print { whole: HTMLCanvasElement | null }
/** The part of the original that was kept, in its own pixels. */
export interface Crop { x: number; y: number; w: number; h: number }

/** Biggest file and biggest picture we try. Phones make 50 to 108 megapixel photos. */
const MOST_BYTES = 150e6, MOST_PIXELS = 110e6;
/** From here on, shrink while decoding, in a worker. */
const LARGE = 3e6;
const LONG = 1000;

export function blankCanvas(width: number, height: number): HTMLCanvasElement {
  const c = document.createElement('canvas'); c.width = width; c.height = height; return c;
}
export function pen(c: HTMLCanvasElement, options?: CanvasRenderingContext2DSettings): CanvasRenderingContext2D {
  const x = c.getContext('2d', options);
  if (!x) throw new EngineError('unknown', 'no 2d canvas');
  return x;
}
/** Gives the pixels back now instead of when the browser gets round to it. */
export function free(c: HTMLCanvasElement): void { c.width = c.height = 0; }

const unsupported = (why: string) => new EngineError('unsupported-file', why);

export interface Look { kind: 'jpeg' | 'png' | 'gif' | 'webp' | 'bmp' | 'avif'; width: number; height: number }

/**
 * Reads kind and upright size from the first bytes, so nothing odd or enormous reaches the decoder.
 * Null for anything that is not a photo we can open (SVG, HEIC, PDF, text). Size 0 means not found.
 */
export function look(b: Uint8Array): Look | null {
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength), n = b.length;
  const word = (at: number, len = 4) => String.fromCharCode(...b.subarray(at, at + len));
  if (n < 12) return null;
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) {
    let at = 2, turned = false;
    while (at + 10 < n) {
      if (b[at] !== 0xff) break;
      const mark = b[at + 1];
      if (mark === 0xff) { at++; continue; }
      if (mark >= 0xc0 && mark <= 0xcf && mark !== 0xc4 && mark !== 0xc8 && mark !== 0xcc) {
        const height = v.getUint16(at + 5), width = v.getUint16(at + 7);
        return { kind: 'jpeg', width: turned ? height : width, height: turned ? width : height };
      }
      if (mark === 0xda || mark === 0xd9) break;
      if (mark === 0xe1 && word(at + 4) === 'Exif') turned = orientation(b.subarray(at + 10, at + 2 + v.getUint16(at + 2))) >= 5;
      at += 2 + v.getUint16(at + 2);
    }
    return { kind: 'jpeg', width: 0, height: 0 };
  }
  if (v.getUint32(0) === 0x89504e47 && n >= 24) return { kind: 'png', width: v.getUint32(16), height: v.getUint32(20) };
  if (word(0) === 'GIF8') return { kind: 'gif', width: v.getUint16(6, true), height: v.getUint16(8, true) };
  if (word(0, 2) === 'BM' && n >= 26) return { kind: 'bmp', width: Math.abs(v.getInt32(18, true)), height: Math.abs(v.getInt32(22, true)) };
  if (word(0) === 'RIFF' && word(8) === 'WEBP' && n >= 30) {
    const type = word(12), u24 = (at: number) => b[at] | b[at + 1] << 8 | b[at + 2] << 16;
    if (type === 'VP8X') return { kind: 'webp', width: u24(24) + 1, height: u24(27) + 1 };
    if (type === 'VP8L') { const x = v.getUint32(21, true); return { kind: 'webp', width: (x & 0x3fff) + 1, height: (x >>> 14 & 0x3fff) + 1 }; }
    return { kind: 'webp', width: v.getUint16(26, true) & 0x3fff, height: v.getUint16(28, true) & 0x3fff };
  }
  if (word(4) === 'ftyp') {
    const end = Math.min(n, v.getUint32(0));
    let avif = false; for (let at = 8; at + 4 <= end; at += 4) if (/^avi[fs]$/.test(word(at))) avif = true;
    if (!avif) return null;   // HEIC and video
    let width = 0, height = 0;   // several sizes can be listed: thumbnails, tiles, the whole picture
    for (let at = end; at + 16 <= n; at++) if (b[at] === 0x69 && word(at) === 'ispe') { width = Math.max(width, v.getUint32(at + 8)); height = Math.max(height, v.getUint32(at + 12)); }
    return { kind: 'avif', width, height };
  }
  return null;
}

/** EXIF orientation, 1 to 8. 5 and up are lying on their side. */
function orientation(tiff: Uint8Array): number {
  if (tiff.length < 14) return 1;
  const v = new DataView(tiff.buffer, tiff.byteOffset, tiff.byteLength), little = v.getUint16(0) === 0x4949, dir = v.getUint32(4, little);
  if (dir + 2 > tiff.length) return 1;
  for (let i = 0, count = v.getUint16(dir, little); i < count; i++) {
    const at = dir + 2 + i * 12;
    if (at + 10 > tiff.length) break;
    if (v.getUint16(at, little) === 0x0112) return v.getUint16(at + 8, little);
  }
  return 1;
}

/** The shape of the box for a picture, and the part of the picture that goes in it. */
export function cropOf(iw: number, ih: number): { aspect: number; crop: Crop } {
  const aspect = Math.max(.75, Math.min(1.34, iw / ih)), w = Math.min(iw, ih * aspect), h = w / aspect;
  // Tall photos keep more of the top, where faces are.
  return { aspect, crop: { x: (iw - w) / 2, y: (ih - h) / (iw < ih ? 2.6 : 2), w, h } };
}

export function print(img: CanvasImageSource, iw: number, ih: number): Print & { crop: Crop } {
  const { aspect, crop } = cropOf(iw, ih);
  const w = Math.round(aspect >= 1 ? LONG : LONG * aspect), h = Math.round(w / aspect), canvas = blankCanvas(w, h), x = pen(canvas);
  x.imageSmoothingQuality = 'high'; x.fillStyle = '#fff'; x.fillRect(0, 0, w, h);
  x.drawImage(img, crop.x, crop.y, crop.w, crop.h, 0, 0, w, h);
  return { canvas, aspect, crop };
}

function uncropped(img: ImageBitmap): HTMLCanvasElement | null {
  const { width, height } = img, { crop } = cropOf(width, height);
  if (crop.w * crop.h > width * height * .98) return null;
  const k = Math.min(1, LONG / Math.max(width, height)), c = blankCanvas(Math.max(1, Math.round(width * k)), Math.max(1, Math.round(height * k))), x = pen(c);
  x.imageSmoothingQuality = 'high'; x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(img, 0, 0, c.width, c.height);
  return c;
}

export async function openPhoto(file: Blob, signal: AbortSignal): Promise<Opened> {
  if (!file.size) throw unsupported('empty');
  if (file.size > MOST_BYTES) throw unsupported('too many bytes');
  const peek = async (part: Blob) => {
    try { return look(new Uint8Array(await until(signal, part.arrayBuffer()))); }
    catch (e) { check(signal); throw unsupported(e instanceof Error ? e.name : 'unreadable'); }
  };
  let seen = await peek(file.slice(0, 2 ** 21));
  if (seen && !seen.width && file.size > 2 ** 21) seen = await peek(file);   // a lot of extras before the picture
  if (!seen) throw unsupported('not a photo');
  const { width, height } = seen;
  if (!width || !height) throw unsupported('no size');
  if (width * height > MOST_PIXELS) throw unsupported('too many pixels');

  const options: ImageBitmapOptions = { imageOrientation: 'from-image' }, large = width * height > LARGE;
  if (large) {
    const { crop } = cropOf(width, height), k = Math.min(1, 2 * LONG / Math.max(crop.w, crop.h));
    Object.assign(options, { resizeWidth: Math.round(width * k), resizeHeight: Math.round(height * k), resizeQuality: 'high' } satisfies ImageBitmapOptions);
  }
  let bitmap: ImageBitmap;
  try { bitmap = await until(signal, large ? decode(file, options) : createImageBitmap(file, options), late => late.close()); }
  catch (e) { check(signal); throw unsupported(e instanceof Error ? e.name : 'not decoded'); }
  try { const { canvas, aspect } = print(bitmap, bitmap.width, bitmap.height); return { canvas, aspect, whole: uncropped(bitmap) }; }
  finally { bitmap.close(); }
}

export function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((ok, no) => {
    const img = new Image();
    img.onload = () => ok(img); img.onerror = () => no(new EngineError('unknown', 'sample did not load'));
    img.src = src;
  });
}
