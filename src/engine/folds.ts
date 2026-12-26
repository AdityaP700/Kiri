import type { FoldId } from './types';

// The ways the paper can open. Each returns pieces to draw behind the frame and in front of it.
export type Point = [number, number];
export interface Piece {
  pts: Point[];
  /** The inner side of the paper is showing. */
  back?: boolean;
  /** Shade over the paper, 0 to 1. */
  dark: number;
  /** Second outside colour. */
  tone?: boolean;
  /** Draw as a petal instead of a straight-sided flap. */
  curve?: boolean;
  /** Inside and outside swapped. */
  flip?: boolean;
  /** No shadow of its own. */
  flat?: boolean;
}
export interface SealAt { at: Point; size: number; squash: number }
export interface Folded { behind: Piece[]; front: Piece[]; seal: SealAt }
export interface Box { l: number; t: number; r: number; b: number }

export const clamp = (x: number, a = 0, b = 1) => Math.max(a, Math.min(b, x));
export const smooth = (x: number) => x * x * (3 - 2 * x);
const mix = (a: Point, b: Point, k: number): Point => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];

const TRIANGLE: Point[] = [[0, 0], [1, 0], [.5, 1]];
const BLADE: Point[] = [[0, 0], [1, 0], [.5, 1], [.17, .86]];

/** `open` runs from 0 (shut) to 1. */
export function fold(name: FoldId, open: number, { l, t, r, b }: Box): Folded {
  const c: Point = [(l + r) / 2, (t + b) / 2];
  const go = (from: number, len: number) => smooth(clamp((open - from) / len));
  const behind: Piece[] = [], front: Piece[] = [];
  // Clockwise, so each side has the box on its right.
  const sides: [Point, Point][] = [[[l, t], [r, t]], [[r, t], [r, b]], [[r, b], [l, b]], [[l, b], [l, t]]];

  // One flap: shape in (u along the hinge, v towards the middle), turned by k around the hinge.
  const flap = (i: number, k: number, shape: Point[], { far = 1.74, ...more }: { far?: number } & Partial<Piece> = {}) => {
    const [p, q] = sides[i], m = mix(p, q, .5), f = Math.cos(k * far);
    const pts = shape.map(([u, v]): Point => { const h = mix(p, q, u); return [h[0] + (c[0] - m[0]) * v * f, h[1] + (c[1] - m[1]) * v * f]; });
    (f < 0 ? behind : front).push({ pts, back: f < 0, dark: (1 - Math.abs(f)) * (f < 0 ? .1 : .35), tone: i % 2 === 1, ...more });
    return { tip: [m[0] + (c[0] - m[0]) * f, m[1] + (c[1] - m[1]) * f] as Point, f };
  };
  let seal: SealAt = { at: c, size: 1 - go(0, .12), squash: 1 };

  if (name === 'envelope') {
    flap(3, go(.16, .36), TRIANGLE); flap(1, go(.12, .36), TRIANGLE); flap(2, go(.06, .36), TRIANGLE);
    const { tip, f } = flap(0, go(0, .36), TRIANGLE);
    seal = { at: tip, size: f > .05 ? 1 : 0, squash: clamp(f) };
  }
  if (name === 'lotus') {   // two rounds of petals, the outer round peels first
    for (const i of [3, 1, 2, 0]) flap(i, go(.2 + i * .02, .34), TRIANGLE, { curve: true, far: 1.69, tone: i % 2 === 0, flip: true });
    for (const i of [3, 1, 2, 0]) flap(i, go(i * .025, .32), TRIANGLE, { curve: true, far: 1.79 });
    behind.reverse();
  }
  if (name === 'pinwheel') for (const i of [3, 2, 1, 0]) flap(i, go(.03 + i * .06, .36), BLADE, { far: 1.72 });
  if (name === 'fortune') {
    const a = go(0, .3), d = go(.28, .3), f = Math.cos(a * Math.PI), s = 1 - .74 * d;
    const corners: Point[] = [[l, t], [r, t], [r, b], [l, b]];
    corners.forEach((O, i) => {
      const A = mix(O, [c[0], O[1]], s), B = mix(O, [O[0], c[1]], s), C: Point = [A[0] + B[0] - O[0], A[1] + B[1] - O[1]], F = mix(A, B, .5);
      front.push({ pts: [O, A, B], dark: 0, tone: i % 2 === 1 });
      front.push({ pts: [A, B, mix(F, C, f)], back: f < 0, dark: (1 - Math.abs(f)) * .35, tone: i % 2 === 0 });
    });
  }
  if (name === 'fan') {
    const k = go(0, .5), n = 7, half = (r - l) / 2;
    for (const s of [-1, 1]) {
      const edge = s < 0 ? l : r, outer = edge + s * 60 * k, inner = edge - s * half * (1 - k) + s * 8 * k, z = 4 + 14 * k;
      for (let i = 0; i < n; i++) {
        const x0 = outer + (inner - outer) * i / n, x1 = outer + (inner - outer) * (i + 1) / n, y0 = i % 2 ? z : 0, y1 = i % 2 ? 0 : z;
        (k > .97 ? behind : front).push({ pts: [[x0, t + y0], [x1, t + y1], [x1, b - y1], [x0, b - y0]], dark: i % 2 ? .1 + .2 * k : 0, flat: i > 0 });
      }
    }
  }
  return { behind, front, seal };
}
