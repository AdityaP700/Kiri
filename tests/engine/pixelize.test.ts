import { describe, expect, it } from 'vitest';
import { PIXEL_PRESETS, PIXEL_PRESET_LIST, pixelizePixels } from '@/engine/pixelize';

describe('pixelizePixels (Oklab pixel-art engine)', () => {
  const makeGradient = (w: number, h: number) => {
    const data = new Uint8ClampedArray(w * h * 4);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 4;
        data[i] = Math.round((x / w) * 255);
        data[i + 1] = Math.round((y / h) * 255);
        data[i + 2] = 140;
        data[i + 3] = 255;
      }
    }
    return data;
  };

  it('quantizes within each preset color budget and preserves dimensions', () => {
    const src = makeGradient(48, 36);
    for (const preset of PIXEL_PRESET_LIST) {
      const res = pixelizePixels(src, 48, 36, preset);
      expect(res.width).toBe(48);
      expect(res.height).toBe(36);
      expect(res.data.length).toBe(src.length);
      expect(res.colorsUsed).toBeGreaterThan(1);
      expect(res.colorsUsed).toBeLessThanOrEqual(preset.fixedPalette ? preset.fixedPalette.length : preset.colors);
    }
  });

  it('is non-destructive to the input buffer and preserves transparent pixels', () => {
    const src = makeGradient(24, 24);
    src[3] = 0; // transparent pixel at (0,0)
    const snapshot = src.slice();
    const res = pixelizePixels(src, 24, 24, PIXEL_PRESETS.storybook);
    expect(src).toEqual(snapshot);
    expect(res.data[3]).toBe(0);
  });
});
