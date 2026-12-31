import { blankCanvas, free, pen } from './photo';

// 100% local, zero-dependency 3-template photo collage composer.
// Draws center-cropped photos onto warm cream cardstock with crisp gutters, then releases all bitmaps.

export type CollageTemplateId = 'duo' | 'trio' | 'grid';

export interface CollageTemplate {
  id: CollageTemplateId;
  name: string;
  count: number;
  hint: string;
}

export const COLLAGE_TEMPLATES: readonly CollageTemplate[] = [
  { id: 'duo', name: 'Side by side', count: 2, hint: '2 photos' },
  { id: 'trio', name: 'Feature + 2', count: 3, hint: '3 photos' },
  { id: 'grid', name: '2×2 Grid', count: 4, hint: '4 photos' },
];

const COLLAGE_W = 1200;
const COLLAGE_H = 1000;
const PAD = 22;
const GAP = 16;

interface Slot { x: number; y: number; w: number; h: number }

function layoutFor(template: CollageTemplateId): Slot[] {
  const iw = COLLAGE_W - PAD * 2;
  const ih = COLLAGE_H - PAD * 2;
  if (template === 'duo') {
    const w = (iw - GAP) / 2;
    return [
      { x: PAD, y: PAD, w, h: ih },
      { x: PAD + w + GAP, y: PAD, w, h: ih },
    ];
  }
  if (template === 'trio') {
    const leftW = Math.round(iw * 0.56);
    const rightW = iw - leftW - GAP;
    const halfH = (ih - GAP) / 2;
    return [
      { x: PAD, y: PAD, w: leftW, h: ih },
      { x: PAD + leftW + GAP, y: PAD, w: rightW, h: halfH },
      { x: PAD + leftW + GAP, y: PAD + halfH + GAP, w: rightW, h: halfH },
    ];
  }
  // 'grid': crisp 2x2 keepsake grid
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
  ctx.roundRect(slot.x, slot.y, slot.w, slot.h, 10);
  ctx.clip();
  ctx.drawImage(img, sx, sy, sw, sh, slot.x, slot.y, slot.w, slot.h);
  ctx.restore();
}

/**
 * Merges 2 to 4 local photo blobs into a single warm cardstock collage JPEG blob using the chosen template.
 * Never uploads or persists any image.
 */
export async function composeCollage(files: readonly Blob[], template?: CollageTemplateId): Promise<Blob> {
  const picks = files.slice(0, 4);
  if (picks.length <= 1) return picks[0];

  const chosen: CollageTemplateId = template
    ?? (picks.length === 2 ? 'duo' : picks.length === 3 ? 'trio' : 'grid');

  const bitmaps: ImageBitmap[] = [];
  const canvas = blankCanvas(COLLAGE_W, COLLAGE_H);
  try {
    for (const f of picks) {
      bitmaps.push(await createImageBitmap(f));
    }
    const ctx = pen(canvas, { alpha: false });
    ctx.fillStyle = '#FFF9F0';
    ctx.fillRect(0, 0, COLLAGE_W, COLLAGE_H);

    const slots = layoutFor(chosen);
    for (let i = 0; i < slots.length; i++) {
      // If user chose e.g. 2x2 Grid with 2 or 3 photos, fill cleanly by cycling
      drawCover(ctx, bitmaps[i % bitmaps.length], slots[i]);
    }

    const blob = await new Promise<Blob | null>(ok => canvas.toBlob(ok, 'image/jpeg', 0.92));
    if (!blob) throw new Error('Could not compose collage');
    return blob;
  } finally {
    bitmaps.forEach(b => b.close());
    free(canvas);
  }
}
