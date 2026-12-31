import { describe, expect, it } from 'vitest';
import { conditionHumanDepth } from '@/engine/face';

describe('conditionHumanDepth (face-safe & silhouette-aware cutting)', () => {
  it('leaves non-human landscapes completely untouched', () => {
    const d = new Float32Array([0.1, 0.3, 0.6, 0.9]);
    const depth = { d, w: 2, h: 2 };
    const out = conditionHumanDepth(depth, 100, 100, [], null);
    expect(out).toBe(depth);
  });

  it('flattens nose/cheek depth gradients inside a detected face so scissors never slice a face', () => {
    const w = 40, h = 40;
    const d = new Float32Array(w * h);
    // Simulate a close-up selfie: nose tip near center at 0.98, cheeks 0.70, background 0.10
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const r = Math.hypot((x - 20) / 10, (y - 20) / 12);
        d[y * w + x] = r < 1 ? Math.max(0.55, 0.98 - r * 0.38) : 0.10;
      }
    }
    const face = { x: 100, y: 100, w: 200, h: 200 }; // center of 400x400 photo
    const out = conditionHumanDepth({ d, w, h }, 400, 400, [face], null);

    // Every pixel inside the face (nose & cheeks) must sit tightly in [0.84, 0.89] (spread <= 0.05)
    let faceMin = Infinity, faceMax = -Infinity;
    for (let y = 14; y <= 24; y++) {
      for (let x = 14; x <= 26; x++) {
        const v = out.d[y * w + x];
        if (v < faceMin) faceMin = v;
        if (v > faceMax) faceMax = v;
      }
    }
    expect(faceMin).toBeGreaterThanOrEqual(0.83);
    expect(faceMax).toBeLessThanOrEqual(0.90);
    expect(faceMax - faceMin).toBeLessThanOrEqual(0.06);

    // Background corner stays clearly separated below 0.25
    expect(out.d[0]).toBeLessThan(0.25);
  });

  it('creates a sharp silhouette cliff around a segmented human body', () => {
    const w = 40, h = 40;
    const d = new Float32Array(w * h).fill(0.5);
    const mask = new Float32Array(w * h);
    for (let y = 10; y < 38; y++) {
      for (let x = 12; x < 28; x++) mask[y * w + x] = 0.95;
    }
    const out = conditionHumanDepth({ d, w, h }, 400, 400, [], { mask, w, h });
    // Inside person body -> foreground band ~0.84 (float32)
    expect(out.d[24 * w + 20]).toBeGreaterThanOrEqual(0.839);
    // Outside person body -> background band <= 0.48
    expect(out.d[2 * w + 2]).toBeLessThanOrEqual(0.48);
  });
});
