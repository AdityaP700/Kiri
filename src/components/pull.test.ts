import { describe, expect, it } from 'vitest';
import { openAt, Pull, type Shape } from './pull';

const shape: Shape = { fold: 'fortune', height: 240, corner: { x: 160, y: -120 } };
const make = (more: Partial<Shape> = {}) => { const p = new Pull(); p.reshape({ ...shape, ...more }); return p; };
const run = (p: Pull, seconds: number, each?: () => void) => { for (let t = 0; t < seconds; t += 1 / 60) { p.step(1 / 60); each?.(); } };
/** Pulls in even steps of 16 ms and gives back the time. */
const drag = (p: Pull, dx: number, dy: number, ms: number) => {
  p.grab(0, 0, 0);
  const n = Math.max(1, Math.round(ms / 16));
  for (let i = 1; i <= n; i++) { p.move(dx * i / n, dy * i / n, ms * i / n); p.step(1 / 60); }
  return ms;
};

describe('how far a pull opens the box', () => {
  it('follows the two straight parts and stops before the end', () => {
    expect(openAt(0, 60, shape)).toBeCloseTo(.15);
    expect(openAt(120, 0, shape)).toBeCloseTo(.3);
    expect(openAt(0, -168, shape)).toBeCloseTo(.484);
    expect(openAt(900, 0, shape)).toBe(.85);
  });
  it('counts any direction the same', () => {
    expect(openAt(70, 0, shape)).toBeCloseTo(openAt(-49.497, 49.497, shape), 4);
  });
  it('keeps the tip of an envelope at the finger when pulled up', () => {
    const smooth = (x: number) => x * x * (3 - 2 * x);
    for (const d of [20, 50, 90]) {
      const open = openAt(0, -d, { ...shape, fold: 'envelope' });
      const tip = Math.cos(smooth(open / .36) * 1.74) * 120;   // from the hinge, 120 above the middle
      expect(120 - tip).toBeCloseTo(d, 3);
    }
  });
  it('never jumps, for any fold or direction', () => {
    for (const fold of ['envelope', 'lotus'] as const) for (const [x, y] of [[0, -1], [.5, -.866], [1, 0], [0, 1]]) {
      let was = 0;
      for (let d = 1; d < 300; d++) {
        const now = openAt(x * d, y * d, { ...shape, fold });
        // A flap lying flat has to turn a good way before its tip moves at all.
        expect(Math.abs(now - was)).toBeLessThan(d < 4 ? .07 : .02);
        was = now;
      }
    }
  });
});

describe('pulling', () => {
  it('keeps the star exactly under the finger', () => {
    const p = make();
    p.grab(500, 300, 0);
    p.move(513, 291, 16);
    expect([p.x.x, p.y.x]).toEqual([13, -9]);
    expect(p.open.x).toBeCloseTo(openAt(13, -9, shape), 5);
  });
  it('lets the paper catch up when the finger jumps, but not the star', () => {
    const p = make();
    p.grab(0, 0, 0);
    p.move(0, 150, 16);
    expect(p.y.x).toBe(150);
    expect(p.open.x).toBeLessThan(.1);
    run(p, .4);
    expect(p.open.x).toBeCloseTo(openAt(0, 150, shape), 3);
  });
  it('springs open past the rim, shut before it', () => {
    const far = make(); expect(far.release(drag(far, 0, 130, 800))).toBe(1);
    run(far, 4); expect(far.open.x).toBe(1); expect(far.phase).toBe('open');
    const near = make(); expect(near.release(drag(near, 0, 100, 800))).toBe(0);
    run(near, 4); expect(near.open.x).toBe(0); expect(near.phase).toBe('shut'); expect(near.x.x).toBe(0);
  });
  it('opens on a quick flick outward', () => {
    const p = make();
    expect(p.release(drag(p, 60, 0, 64))).toBe(1);
  });
  it('does not count a flick that stopped first', () => {
    const p = make();
    expect(p.release(drag(p, 60, 0, 64) + 300)).toBe(0);
  });
  it('opens and shuts with a tap, and not with a cancelled one', () => {
    const p = make();
    p.grab(0, 0, 0); p.move(3, 2, 20); expect(p.release(60)).toBe(1);
    run(p, 4);
    p.grab(0, 0, 9000); expect(p.release(9060)).toBe(0);
    run(p, 4);
    p.grab(0, 0, 9900); expect(p.release(9950, true)).toBe(0);
  });
  it('can be caught midway without a jump', () => {
    const p = make();
    p.toggle(); run(p, .35);
    const { x: { x }, open: { x: open } } = p;
    expect(open).toBeGreaterThan(.1);
    p.grab(0, 0, 0); p.move(1, 0, 16); p.step(1 / 60);
    expect(p.x.x).toBeCloseTo(x + 1);
    expect(Math.abs(p.open.x - open)).toBeLessThan(.12);
  });
  it('can be brought back from the corner to shut the box', () => {
    const p = make();
    p.jump(1);
    p.grab(0, 0, 0);
    let was = 1;
    for (let i = 1; i <= 20; i++) { p.move(-7 * i, 5.25 * i, i * 40); p.step(1 / 60); expect(p.open.x).toBeLessThan(was); was = p.open.x; }
    expect(p.release(900)).toBe(0);
  });
  it('is never more than open or less than shut', () => {
    const p = make();
    p.toggle(); run(p, 3, () => { expect(p.open.x).toBeLessThanOrEqual(1); });
    p.toggle(); run(p, 3, () => { expect(p.open.x).toBeGreaterThanOrEqual(0); });
    expect(p.step(1 / 60)).toBe(false);
  });
  it('peeks for a photo and goes back to how it was', () => {
    const p = make();
    p.peek(.18); run(p, .6); expect(p.open.x).toBeCloseTo(.18, 2); expect(p.phase).toBe('shut');
    p.peek(null); run(p, 1); expect(p.open.x).toBe(0);
    p.jump(1); p.peek(.18); run(p, .6); expect(p.phase).toBe('open');
    p.peek(null); run(p, 1); expect(p.open.x).toBe(1);
  });
});
