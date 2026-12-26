import { describe, expect, it, vi } from 'vitest';
import { cutSheets, type CutRequest } from '@/engine/cut';
import type { Rings } from '@/engine/outline';
import { joinScraps, joinSoft, piecesOf } from '@/engine/pieces';

vi.setConfig({ testTimeout: 60_000 });
// Real size, described in quarters so the numbers stay small: x to 120, y to 90.
const W = 480, H = 360;
const depthOf = (f: (x: number, y: number) => number): Float32Array => Float32Array.from({ length: W * H }, (_, i) => f((i % W) / 4, Math.floor(i / W) / 4));
const ask = (d: Float32Array, more: Partial<CutRequest> = {}): CutRequest =>
  ({ rgba: new Uint8ClampedArray(W * H * 4).fill(120), w: W, h: H, fine: new Uint8ClampedArray(W * H * 4).fill(120), W, H, depth: { d, w: W, h: H }, count: 0, edge: 'thin', ...more });
/** What an outline holds, as 0 and 1. */
function solid(rings: Rings): Uint8Array {
  const out = new Uint8Array(W * H);
  for (let y = 0; y < H; y++) {
    const Y = (y + .5) / H, xs: number[] = [];
    for (const r of rings) for (let i = 0; i < r.length; i += 2) {
      const j = (i + 2) % r.length;
      if (r[i + 1] > Y !== r[j + 1] > Y) xs.push(r[i] + (Y - r[i + 1]) / (r[j + 1] - r[i + 1]) * (r[j] - r[i]));
    }
    xs.sort((a, b) => a - b);
    for (let k = 0; k + 1 < xs.length; k += 2) for (let x = 0; x < W; x++) if ((x + .5) / W > xs[k] && (x + .5) / W < xs[k + 1]) out[y * W + x] = 1;
  }
  return out;
}

describe('which pieces stand on their own', () => {
  it('a person whose depth changes slowly from head to lap is never cut in two', () => {
    // Stands clear of the wall, and comes slowly nearer from top to bottom.
    const person = (x: number, y: number) => x > 40 && x < 80 && y > 15;
    const cut = cutSheets(ask(depthOf((x, y) => person(x, y) ? .5 + y / 90 * .5 : 0), { count: 4 }));
    expect(cut.sheets).toHaveLength(2);
    const shape = cut.sheets[1].cut; if (!shape) throw new Error('no shape');
    expect(piecesOf(solid(shape.outline), W, H).layer.filter(v => v === 1)).toHaveLength(1);
  });

  it('two people at different depths stay two sheets', () => {
    const cut = cutSheets(ask(depthOf((x, y) => y < 20 ? 0 : x > 20 && x < 50 ? .5 : x > 60 && x < 100 ? 1 : 0)));
    expect(cut.sheets).toHaveLength(3);
  });

  it('specks and thin strips do not stand alone', () => {
    const label = new Uint8Array(W * H), d = depthOf(() => 0);
    label[W * 160 + 240] = 2;
    for (let x = 40; x < 400; x++) label[W * 80 + x] = 1;
    joinScraps(label, d, W, H, W * H * .004, 6);
    expect(new Set(label)).toEqual(new Set([0]));
  });

  it('ground that reaches the sides keeps its steps', () => {
    const label = Uint8Array.from({ length: W * H }, (_, i) => Math.floor(i / W / 120)), d = depthOf((_, y) => y / 90);
    joinSoft(label, d, W, H);
    expect(new Set(label)).toEqual(new Set([0, 1, 2]));
  });

  it.each<[string, (x: number, y: number) => number, CutRequest['count']]>([
    ['no depth at all', () => 3, 0], ['a faint bulge', (x, y) => 3 + Math.hypot(x - 60, y - 45) / 60, 0], ['a drawing seen as a ball', (x, y) => Math.hypot(x - 60, y - 45) < 20 ? 3 : 2, 4],
    ['a slanted wall', (x, y) => x + y, 0], ['a slanted wall, five sheets asked', x => x, 5],
  ])('%s is never cut', (_, f, count) => {
    expect(cutSheets(ask(depthOf(f), { count }))).toMatchObject({ flat: true, sheets: [] });
  });

  it('a rail from the top and a gap between legs go to the back, and people keep one outline each', () => {
    const cut = cutSheets(ask(depthOf((x, y) => {
      if (y > 25 && (x > 20 && x < 45 || x > 70 && x < 95) && !(x > 30 && x < 35 && y > 60)) return 1;
      return y < 9 && x > 50 ? .6 : 0;
    })));
    expect(cut.sheets).toHaveLength(2);
    expect(cut.sheets[1].cut?.outline).toHaveLength(2);
  });

  it('every sheet runs on behind the one in front, so there are no holes', () => {
    const cut = cutSheets(ask(depthOf((x, y) => Math.hypot(x - 60, y - 60) < 20 ? 1 : y > 40 ? .5 : 0)));
    const near = cut.sheets.slice(1).map(s => { if (!s.cut) throw new Error('no shape'); return solid(s.cut.outline); });
    for (let i = 0; i < near.length - 1; i++) {
      // Just inside the edge of the nearer sheet, the one behind is still there.
      let covered = 0, rim = 0;
      for (let p = W * 180; p < W * 320; p++) if (near[i + 1][p] && (!near[i + 1][p - 2] || !near[i + 1][p + 2])) { rim++; covered += near[i][p]; }
      expect(rim).toBeGreaterThan(0); expect(covered / rim).toBeGreaterThan(.9);
    }
  });
});
