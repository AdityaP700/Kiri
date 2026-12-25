// The ways the paper can open. Each returns pieces to draw behind the frame and in front of it.
// A piece: {pts, back (inner side showing), dark 0..1, curve, tone}. `open` runs from 0 (shut) to 1.
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), smooth = x => x * x * (3 - 2 * x);
const mix = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];

export function fold(name, open, { l, t, r, b }) {
  const c = [(l + r) / 2, (t + b) / 2], go = (from, len) => smooth(clamp((open - from) / len)), behind = [], front = [];
  const put = p => (p.back && !p.stay ? behind : front).push(p);
  const sides = [[[l, t], [r, t]], [[r, t], [r, b]], [[r, b], [l, b]], [[l, b], [l, t]]];   // clockwise, so each has the box on its right
  // One flap: shape in (u along the hinge, v towards the middle), turned by k around the hinge.
  const flap = (i, k, shape, more = {}) => {
    const [p, q] = sides[i], m = mix(p, q, .5), f = Math.cos(k * (more.far ?? 1.74));
    put({ pts: shape.map(([u, v]) => { const h = mix(p, q, u); return [h[0] + (c[0] - m[0]) * v * f, h[1] + (c[1] - m[1]) * v * f]; }), back: f < 0, dark: (1 - Math.abs(f)) * (f < 0 ? .1 : .35), tone: i % 2, ...more });
    return [m[0] + (c[0] - m[0]) * f, m[1] + (c[1] - m[1]) * f, f];
  };
  const tri = [[0, 0], [1, 0], [.5, 1]];
  let seal = { at: c, size: 1 - go(0, .12) };

  if (name === 'envelope') {
    flap(3, go(.16, .36), tri); flap(1, go(.12, .36), tri); flap(2, go(.06, .36), tri);
    const [x, y, f] = flap(0, go(0, .36), tri); seal = { at: [x, y], size: f > .05 ? 1 : 0, squash: clamp(f) };
  }
  if (name === 'lotus') {   // two rounds of petals, the outer round peels first
    const petal = [[0, 0], [1, 0], [.5, 1]];
    for (const i of [3, 1, 2, 0]) flap(i, go(.2 + i * .02, .34), petal, { curve: 1, far: 1.69, tone: 1 - i % 2, flip: true });
    for (const i of [3, 1, 2, 0]) flap(i, go(i * .025, .32), petal, { curve: 1, far: 1.79 });
    behind.reverse();
  }
  if (name === 'pinwheel') for (const i of [3, 2, 1, 0]) flap(i, go(.03 + i * .06, .36), [[0, 0], [1, 0], [.5, 1], [.17, .86]], { far: 1.72 });
  if (name === 'fortune') {
    const a = go(0, .3), d = go(.28, .3), f = Math.cos(a * Math.PI);
    for (const [i, O] of [[l, t], [r, t], [r, b], [l, b]].entries()) {
      const s = 1 - .74 * d, A = mix(O, [c[0], O[1]], s), B = mix(O, [O[0], c[1]], s), C = [A[0] + B[0] - O[0], A[1] + B[1] - O[1]], F = mix(A, B, .5);
      front.push({ pts: [O, A, B], dark: 0, tone: i % 2 });
      front.push({ pts: [A, B, [F[0] + (C[0] - F[0]) * f, F[1] + (C[1] - F[1]) * f]], back: f < 0, stay: true, dark: (1 - Math.abs(f)) * .35, tone: (i + 1) % 2 });
    }
  }
  if (name === 'fan') {
    const k = go(0, .5), n = 7, half = (r - l) / 2;
    for (const s of [-1, 1]) {
      const edge = s < 0 ? l : r, outer = edge + s * 60 * k, inner = edge - s * half * (1 - k) + s * 8 * k, z = 4 + 14 * k;
      for (let i = 0; i < n; i++) {
        const x0 = outer + (inner - outer) * i / n, x1 = outer + (inner - outer) * (i + 1) / n, y0 = i % 2 ? z : 0, y1 = i % 2 ? 0 : z;
        (k > .97 ? behind : front).push({ pts: [[x0, t + y0], [x1, t + y1], [x1, b - y1], [x0, b - y0]], dark: i % 2 ? .1 + .2 * k : 0, tone: 0, flat: i > 0 });
      }
    }
  }
  return { behind, front, seal };
}
