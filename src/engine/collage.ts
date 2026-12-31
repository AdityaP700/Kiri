import { blankCanvas, free, pen } from './photo';

// 100% local, zero-dependency 2-to-4 photo keepsake collage composer.
// Draws center-cropped photos onto warm cream cardstock with crisp gutters, then releases all bitmaps.

const COLLAGE_W = 1200;
const COLLAGE_H = 1000;
const PAD = 22;
const GAP = 16;

interface Slot { x: number; y: number; w: number; h: number }

function layoutFor(count: number): Slot[] {
  const iw = COLLAGE_W - PAD * 2;
  const ih = COLLAGE_H - PAD * 2;
  if (count === 2) {
    const w = (iw - GAP) / 2;
    return [
      { x: PAD, y: PAD, w, h: ih },
      { x: PAD + w + GAP, y: PAD, w, h: ih },
    ];
  }
  if (count === 3) {
    const leftW = Math.round(iw * 0.56);
    const rightW = iw - leftW - GAP;
    const halfH = (ih - GAP) / 2;
    return [
      { x: PAD, y: PAD, w: leftW, h: ih },
      { x: PAD + leftW + GAP, y: PAD, w: rightW, h: halfH },
      { x: PAD + leftW + GAP, y: PAD + halfH + GAP, w: rightW, h: halfH },
    ];
  }
  // 4 photos: crisp 2x2 keepsake grid
  const halfW = (iw - GAP) / 2;
  const halfH = (ih - GAP) / 2;
  return [
    { x: PAD, y: PAD, w: halfW, h: halfH },
    { x: PAD + halfW + GAP, y: PAD, w: halfW, h: halfH },
    { x: PAD, y: PAD + halfH + GAP, w: halfW, h: halfH },
    { x: PAD + halfW + GAP, y: PAD + halfH + GAP, w: halfW, h: halfH },
  ];
}

function drawCover(ctx: CanvasRenderingContext2D, img: ImageBitmap, slot: Slot): void {
  const srcRatio = img.width / img.height;
  const dstRatio = slot.w / slot.h;
  let sx = 0, sy = 0, sw = img.width, sh = img.height;
  if (srcRatio > dstRatio) {
    sw = img.height * dstRatio;
    sx = (img.width - sw) / 2;
  } else {
    sh = img.width / dstRatio;
    sy = (img.height - sh) / 2;
  }
  ctx.save();
  ctx.beginPath();
  const r = 10;
  ctx.roundRect(slot.x, slot.y, slot.w, slot.h, r);
  ctx.clip();
  ctx.drawImage(img, sx, sy, sw, sh, slot.x, slot.y, slot.w, slot.h);
  ctx.restore();
}

/**
 * Merges 2 to 4 local photo blobs into a single warm cardstock collage JPEG blob in memory.
 * Never uploads or persists any image.
 */
export async function composeCollage(files: readonly Blob[]): Promise<Blob> {
  const picks = files.slice(0, 4);
  if (picks.length <= 1) return picks[0];

  const bitmaps: ImageBitmap[] = [];
  const canvas = blankCanvas(COLLAGE_W, COLLAGE_H);
  try {
    for (const f of picks) {
      bitmaps.push(await createImageBitmap(f));
    }
    const ctx = pen(canvas, { alpha: false });
    ctx.fillStyle = '#FFF9F0';
    ctx.fillRect(0, 0, COLLAGE_W, COLLAGE_H);

    const slots = layoutFor(bitmaps.length);
    for (let i = 0; i < bitmaps.length; i++) {
      drawCover(ctx, bitmaps[i], slots[i]);
    }

    const blob = await new Promise<Blob | null>(ok => canvas.toBlob(ok, 'image/jpeg', 0.92));
    if (!blob) throw new Error('Could not compose collage');
    return blob;
  } finally {
    bitmaps.forEach(b => b.close());
    free(canvas);
  }
}
