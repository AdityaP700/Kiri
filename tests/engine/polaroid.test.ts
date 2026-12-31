import { describe, expect, it } from 'vitest';
import { isPolaroidPreset, POLAROID_PRESET_LIST, polaroidGradePixels } from '@/engine/polaroid';

describe('polaroid instant-film engine', () => {
  it('recognizes all three film stock presets', () => {
    expect(POLAROID_PRESET_LIST.map(p => p.id)).toEqual(['polaroid600', 'polaroidSx70', 'polaroidInstax']);
    expect(isPolaroidPreset('polaroid600')).toBe(true);
    expect(isPolaroidPreset('polaroidSx70')).toBe(true);
    expect(isPolaroidPreset('polaroidInstax')).toBe(true);
    expect(isPolaroidPreset('original')).toBe(false);
    expect(isPolaroidPreset('storybook')).toBe(false);
  });

  it('lifts matte blacks, warms highlights, preserves transparent pixels, and is deterministic', () => {
    for (const preset of POLAROID_PRESET_LIST) {
      // 3 pixels: pure black (opaque), pure white (opaque), transparent black
      const a = new Uint8ClampedArray([0, 0, 0, 255, 255, 255, 255, 255, 0, 0, 0, 0]);
      const b = new Uint8ClampedArray(a);
      polaroidGradePixels(a, preset.id);
      polaroidGradePixels(b, preset.id);

      expect(Array.from(a)).toEqual(Array.from(b));
      // Lifted matte black floor
      expect(a[0]).toBeGreaterThanOrEqual(8);
      expect(a[1]).toBeGreaterThanOrEqual(10);
      expect(a[2]).toBeGreaterThanOrEqual(10);
      // Warm highlight tint (R >= B)
      expect(a[4]).toBeGreaterThanOrEqual(a[6]);
      // Transparent pixel untouched
      expect(Array.from(a.slice(8, 12))).toEqual([0, 0, 0, 0]);
    }
  });
});
