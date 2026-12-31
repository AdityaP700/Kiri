import { clamp, fold, smooth, type Box, type Piece, type Point, type SealAt } from './folds';
import { hues, looks } from './looks';
import { POLAROID_PRESETS, type PolaroidPresetId } from './polaroid';
import { LOOP, type DecorationId, type Design, type PaperId, type Seal, type View } from './types';

// Draws the box: folded flaps, walls, paper layers and decorations, as seen from a moving eye.
// Everything is measured in a space 1080 wide and scaled to the canvas at the end.

/** One sheet of paper, ready to draw. */
export interface Sheet { image: HTMLCanvasElement; shadow: HTMLCanvasElement | null; cells?: { w: number; h: number } }
/** What the drawing needs to know about a scene. */
export interface Stack {
  readonly aspect: number;
  /** Far to near. */
  readonly layers: readonly Sheet[];
  /** The photo is busy where the year would hang, so the year goes small and in front. */
  readonly busyTop: boolean;
  /** One uncut picture that stands in the middle of the box, with nothing on the back wall. */
  readonly flat?: boolean;
  /** The same sheets, already shrunk for a canvas this wide. Shrinking big ones in every frame is what makes a phone stutter. */
  sheetsFor?(width: number): readonly Sheet[];
  /** Optional three Sobel-derived parallax planes (far z=0.85, mid z=0.5, near z=0.2) for zero-model drift. */
  readonly planes?: readonly HTMLCanvasElement[];
  /** Optional Polaroid instant-film craft metadata (renders cardstock frame, vignette, sheen & chin caption). */
  readonly polaroid?: { preset: PolaroidPresetId; dateStamp?: string };
}

export const WIDTH = 1080;
/** Width of the opening. */
export const OW = 868;
const TOP = 108, FOOT = 176, EYE = 2.3 * OW, RIM = 13, TAU = Math.PI * 2;
const INK = (alpha: number) => `rgba(20,5,15,${alpha})`;
const STRING = 'rgba(255,250,240,.9)', CREAM = '#fff8ea', SNOW = '#fffdf6';
// Asked for in bold, so a system font standing in for a missing letter is as heavy as Lilita One.
const LETTERS = '"Lilita One","Nirmala UI","Noto Sans Devanagari","Kohinoor Devanagari","Noto Sans Arabic","Geeza Pro","Segoe UI","Noto Color Emoji","Apple Color Emoji","Segoe UI Emoji",sans-serif';

export const size = (aspect: number) => ({ width: WIDTH, height: 2 * Math.round((OW / aspect + TOP + FOOT) / 2) });

const boxOf = (aspect: number): Box & { cx: number; cy: number; OH: number } => {
  const OH = OW / aspect, cx = WIDTH / 2, cy = TOP + OH / 2;
  return { cx, cy, OH, l: cx - OW / 2, r: cx + OW / 2, t: cy - OH / 2, b: cy + OH / 2 };
};

const SEAL = 86;
export function seal(aspect: number, design: Design, open: number): Seal {
  const s = fold(design.fold, open, boxOf(aspect)).seal;
  return { x: s.at[0], y: s.at[1], r: s.size < .02 ? 0 : SEAL * s.size };
}

// Small falling things. The same every time, so the clip repeats and tests can compare.
const rand = (() => { let s = 7; return () => (s = s * 16807 % 2147483647) / 2147483647; })();
const BITS = Array.from({ length: 60 }, () => ({
  x: rand() * 1.04 - .52, y: rand(), z: rand(), r: rand(), n: 1 + Math.floor(rand() * 2), c: Math.floor(rand() * 9), spin: 1 + Math.floor(rand() * 3),
}));
const CLOUDS = [[-.3, .2, 1.1, .88], [.3, .13, .9, .82], [.04, .34, .7, .9]] as const;
const BURSTS = [[-.3, -.27, .2, 0], [.29, -.31, .23, .33], [.02, -.36, .17, .62], [-.38, .02, .14, .8], [.38, 0, .15, .5]] as const;
const LANTERNS = [[-.34, .17, .3, 1, 0], [.33, .12, .5, .85, 1], [.2, .24, .16, .7, 3]] as const;
const STARS = [[-.4, .13, .2, 40, 0], [-.22, .06, .5, 28, 1], [.05, .08, .1, 24, 2], [.25, .05, .45, 30, 3], [.41, .17, .15, 42, 1]] as const;
const TULIPS = [[-.45, .2, 0], [-.36, .14, 1], [-.27, .1, 3], [.28, .11, 1], [.37, .17, 0], [.46, .13, 3]] as const;
const FANS = [[.16, .5, 2], [.105, .315, 0]] as const;
const TREES = [[-.43, .36, '#2f8a63', '#1f6b4c'], [-.29, .22, '#4aa37b', '#33835f'], [.44, .3, '#2f8a63', '#1f6b4c']] as const;
const CRANES = [[-.31, .2, .3, 1.15, '#ff8a70', '#f06a50', '#ffb3a1', 1], [.3, .13, .55, .85, '#ffd166', '#eab53c', '#ffe4a3', -1], [.12, .3, .1, .6, '#fffaf0', '#ddd3c0', '#fff', 1]] as const;
// Paper whites that would vanish against the white outline of the year.
const PALE = new Set(['#fff3dc', '#fffaf0', '#fff0f6', '#fff6e0', '#fff4ee', '#fff3e0', '#fff3df']);

const spring = (x: number) => x <= 0 ? 0 : x >= 1 ? 1 : 1 + 1.6 * (x - 1) ** 3 + .6 * (x - 1) ** 2;   // rises a touch past upright

/* patterned paper, as repeating tiles */
const TILES: Record<Exclude<PaperId, 'plain'>, [number, number]> = { dots: [56, 56], stripes: [40, 40], waves: [64, 32], checks: [60, 60], blossom: [84, 84] };
const patterns = new WeakMap<CanvasRenderingContext2D, Map<string, CanvasPattern | null>>();

function printOf(g: CanvasRenderingContext2D, paper: PaperId, color: string): CanvasPattern | null {
  if (paper === 'plain') return null;
  let mine = patterns.get(g);
  if (!mine) patterns.set(g, mine = new Map());
  const key = paper + color, had = mine.get(key);
  if (had !== undefined) return had;
  const c = document.createElement('canvas'), x = c.getContext('2d');
  if (!x) return null;
  [c.width, c.height] = TILES[paper];
  x.fillStyle = x.strokeStyle = color;
  const dot = (a: number, b: number, r: number) => { x.beginPath(); x.arc(a, b, r, 0, 7); x.fill(); };
  if (paper === 'dots') { dot(14, 14, 7); dot(42, 42, 7); }
  if (paper === 'stripes') { x.lineWidth = 11; for (const o of [-40, 0, 40]) { x.beginPath(); x.moveTo(o - 10, 50); x.lineTo(o + 50, -10); x.stroke(); } }
  if (paper === 'waves') {
    x.lineWidth = 3.5;
    for (const [a, b] of [[0, 32], [64, 32], [32, 16], [32, 48], [0, 0], [64, 0]]) for (const r of [29, 20, 11]) {
      x.save(); x.beginPath(); x.rect(0, b - 32, 64, 16); x.clip(); x.beginPath(); x.arc(a, b, r, Math.PI, 0); x.stroke(); x.restore();
    }
  }
  if (paper === 'checks') { x.fillRect(0, 0, 30, 30); x.fillRect(30, 30, 30, 30); }
  if (paper === 'blossom') for (const [a, b, r] of [[22, 22, 11], [64, 64, 11]]) {
    for (let i = 0; i < 5; i++) { const t = i * Math.PI * .4 - Math.PI / 2; dot(a + Math.cos(t) * r, b + Math.sin(t) * r, 7.5); }
    x.save(); x.globalCompositeOperation = 'destination-out'; dot(a, b, 4); x.restore();
  }
  const p = g.createPattern(c, 'repeat');
  mine.set(key, p);
  return p;
}

const RTL = /^[^\p{L}]*[\p{Script=Arabic}\p{Script=Hebrew}\p{Script=Syriac}\p{Script=Thaana}\p{Script=Nko}]/u;

/** Shuts out whatever state the page left on the context, and leaves it as it was found. */
export function draw(g: CanvasRenderingContext2D, stack: Stack, design: Design, v: View, mark = ''): void {
  g.save();
  try { paint(g, stack, design, v); if (mark.trim()) tag(g, mark.trim()); } finally { g.restore(); }
}

function paint(g: CanvasRenderingContext2D, S: Stack, D: Design, v: View): void {
  const L = hues[D.hue], has = (k: DecorationId) => D.inside.includes(k), DEEP = D.deep / 100 * OW;
  const fit = g.canvas.width / WIDTH, ch = g.canvas.height / fit;
  const box = boxOf(S.aspect), { cx, cy, OH, l, t, r, b } = box;
  const ex = v.x * .46 * OW, ey = v.y * .3 * OW, turn = v.t / LOOP;
  const at = (z: number) => { const s = EYE / (EYE + z); return { s, x: cx + ex * (1 - s), y: cy + ey * (1 - s) }; };
  // Works in box units: x and y from the centre of the opening, z pixels deep.
  const inBox = (z: number, fn: () => void) => { const p = at(z); g.save(); g.translate(p.x, p.y); g.scale(p.s, p.s); fn(); g.restore(); };
  const up = (i: number) => spring(clamp((v.open - .2 - i * .03) / .45));
  const standing = (z: number, k: number, fn: () => void) => {
    if (k > .01) inBox(z, () => { g.translate(0, OH / 2); g.scale(1, k); g.translate(0, -OH / 2); fn(); });
  };
  const poly = (pts: readonly (readonly [number, number])[], c: string) => {
    g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.closePath(); g.fillStyle = c; g.fill();
  };
  const lifted = (dx: number, dy: number, path: () => void, c: string) => {
    g.save(); g.translate(dx, dy); path(); g.fillStyle = INK(.26); g.fill(); g.restore(); path(); g.fillStyle = c; g.fill();
  };
  const thread = (d: number) => { g.strokeStyle = STRING; g.lineWidth = 2; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, d); g.stroke(); };

  g.setTransform(fit, 0, 0, fit, 0, 0);
  g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
  if (v.ground) { g.fillStyle = L.ground; g.fillRect(0, 0, WIDTH, ch); } else g.clearRect(0, 0, WIDTH, ch);

  /* the folded paper */
  const paper = fold(D.fold, v.open, box), print = printOf(g, D.paper, L.dot);
  const drawPiece = (p: Piece) => {
    const path = () => {
      g.beginPath();
      if (p.curve) {
        const [a, z, tip] = p.pts, m = [(a[0] + z[0]) / 2, (a[1] + z[1]) / 2];
        const to = (q: Point): Point => [q[0] + (tip[0] - m[0]) * .62, q[1] + (tip[1] - m[1]) * .62];
        g.moveTo(...a); g.quadraticCurveTo(...to(a), ...tip); g.quadraticCurveTo(...to(z), ...z);
      } else p.pts.forEach(q => g.lineTo(...q));
      g.closePath();
    };
    const inner = !!p.back !== !!p.flip;
    if (!p.flat) { g.save(); g.translate(10, 14); path(); g.fillStyle = INK(.2); g.fill(); g.restore(); }
    path(); g.fillStyle = inner ? L.inn : p.tone ? L.out2 : L.out; g.fill();
    if (print) { g.save(); g.globalAlpha = inner ? 1 : .5; g.fillStyle = print; g.fill(); g.restore(); }
    if (p.dark) { g.fillStyle = INK(p.dark); g.fill(); }
    if (!p.back) { g.lineWidth = 2.5; g.strokeStyle = 'rgba(255,255,255,.28)'; g.stroke(); }
  };
  const drawSeal = ({ at: [x, y], size: q, squash }: SealAt) => {
    if (q < .02) return;
    const star = (R: number, dip: number, n: number) => {
      g.beginPath(); for (let i = 0; i < n * 2; i++) { const a = i * Math.PI / n, m = i % 2 ? R * dip : R; g.lineTo(Math.sin(a) * m, -Math.cos(a) * m); } g.closePath();
    };
    g.save(); g.translate(x, y); g.scale(q, q * squash);
    lifted(5, 8, () => star(SEAL, .72, 12), L.inn); star(54, .45, 6); g.fillStyle = L.dot; g.fill(); g.restore();
  };

  /* box resting on the page */
  g.fillStyle = INK(.2); g.beginPath(); g.roundRect(l - RIM + 16, t - RIM + 22, OW + RIM * 2, OH + RIM * 2, 6); g.fill();
  paper.behind.forEach(drawPiece);
  const pol = S.polaroid ? POLAROID_PRESETS[S.polaroid.preset] : null;
  const polK = pol ? smooth(clamp(v.open / .35)) : 0;
  const pSide = RIM + (54 - RIM) * polK;
  const pTop = RIM + (50 - RIM) * polK;
  const pChin = RIM + (152 - RIM) * polK;
  if (pol) {
    // Tactile off-white Polaroid cardstock body popping cleanly off the mat with rich lifted shadow
    g.save();
    g.shadowColor = INK(.34); g.shadowBlur = 32 * fit; g.shadowOffsetX = 6 * fit; g.shadowOffsetY = 14 * fit;
    const cardGrad = g.createLinearGradient(l - pSide, t - pTop, r + pSide, b + pChin);
    cardGrad.addColorStop(0, pol.cardTop);
    cardGrad.addColorStop(1, pol.cardBottom);
    g.fillStyle = cardGrad;
    g.beginPath(); g.roundRect(l - pSide, t - pTop, OW + pSide * 2, OH + pTop + pChin, 6); g.fill();
    g.restore();
    // Subtle Polaroid chemical-pod embossed bottom seam + crisp paper rim
    g.save();
    g.strokeStyle = 'rgba(255,255,255,0.82)'; g.lineWidth = 2.5;
    g.beginPath(); g.roundRect(l - pSide + 1.5, t - pTop + 1.5, OW + pSide * 2 - 3, OH + pTop + pChin - 3, 5); g.stroke();
    g.strokeStyle = INK(.20); g.lineWidth = 2;
    g.beginPath(); g.roundRect(l - pSide, t - pTop, OW + pSide * 2, OH + pTop + pChin, 6); g.stroke();
    if (polK > 0.4) {
      g.strokeStyle = INK(.07); g.lineWidth = 2;
      g.beginPath(); g.moveTo(l - pSide + 16, b + pChin - 18); g.lineTo(r + pSide - 16, b + pChin - 18); g.stroke();
    }
    g.restore();
  } else {
    g.fillStyle = L.rim; g.beginPath(); g.roundRect(l - RIM, t - RIM, OW + RIM * 2, OH + RIM * 2, 6); g.fill();
  }

  if (v.open > .02) {
    g.save(); g.beginPath(); g.rect(l, t, OW, OH); g.clip();
    const q = at(DEEP), bl = q.x - OW / 2 * q.s, br = q.x + OW / 2 * q.s, bt = q.y - OH / 2 * q.s, bb = q.y + OH / 2 * q.s;
    g.fillStyle = L.wall; g.fillRect(l, t, OW, OH);
    poly([[l, t], [r, t], [br, bt], [bl, bt]], L.wall2); poly([[r, t], [r, b], [br, bb], [br, bt]], L.wall2); poly([[l, b], [r, b], [br, bb], [bl, bb]], L.inn);
    g.fillStyle = INK(.16); g.fill();

    const layers = S.sheetsFor?.(g.canvas.width) ?? S.layers, n = layers.length, zOf = (i: number) => S.flat ? DEEP * .5 : i ? DEEP * (n === 2 ? .4 : .68 - .5 * (i - 1) / (n - 2)) : DEEP;
    // Zero-model 3-plane parallax inside the 8s loop: d = 3px screen drift (capped at 6px), z = [0.85, 0.5, 0.2].
    const driftScale = fit > 0 ? Math.min(6, 3) / fit : 0;
    const driftX = v.t === 1 ? 0 : Math.sin(turn * TAU) * driftScale;
    const driftY = v.t === 1 ? 0 : Math.cos(turn * TAU) * driftScale * 0.45;
    const planeZ = [0.85, 0.5, 0.2] as const;

    const sheet = (i: number) => {
      const k = i || S.flat ? up(i || 1) : 1, { image, shadow, cells } = layers[i];
      const lean = () => { if (D.wonky && (i || S.flat)) { g.translate(0, OH / 2); g.rotate([.028, -.034, .022, -.026][i % 4]); g.translate([14, -18, 10][i % 3], -OH / 2 + 8); } };
      if (shadow) standing(zOf(i), k, () => { lean(); g.globalAlpha = .42; g.drawImage(shadow, -OW / 2 + 14, -OH / 2 + 16, OW, OH); g.globalAlpha = 1; });
      const cellPx = cells ? Math.max(1, Math.round(fit * OW / cells.w)) : 0;
      const ow = cells ? cellPx * cells.w / fit : OW;
      const oh = cells ? cellPx * cells.h / fit : OH;
      if (i === 0 && cells && S.planes && S.planes.length === 3 && (driftX !== 0 || driftY !== 0)) {
        standing(zOf(i), k, () => {
          lean();
          g.imageSmoothingEnabled = false;
          for (let p = 0; p < 3; p++) {
            const factor = 1 - planeZ[p];
            g.drawImage(S.planes![p], -ow / 2 + driftX * factor, -oh / 2 + driftY * factor, ow, oh);
          }
          g.imageSmoothingEnabled = true;
        });
      } else {
        standing(zOf(i), k, () => {
          lean();
          if (cells) {
            g.imageSmoothingEnabled = false;
            g.drawImage(image, -ow / 2, -oh / 2, ow, oh);
            g.imageSmoothingEnabled = true;
          } else {
            g.imageSmoothingEnabled = true;
            g.imageSmoothingQuality = 'high';
            g.drawImage(image, -ow / 2, -oh / 2, ow, oh);
          }
        });
      }
    };
    const bits = (z: number, lot: number) => {
      const grow = clamp((v.open - .7) / .3), snow = has('snow'), confetti = has('confetti');
      if (!grow || !snow && !confetti) return;
      inBox(z, () => {
        for (let i = lot; i < BITS.length; i += n + 1) {
          const c = BITS[i], y = ((c.y + turn * c.n) % 1 * 1.12 - .56) * OH, x = c.x * OW + Math.sin((turn * 2 + c.r) * TAU) * 16;
          g.save(); g.translate(x, y); g.scale(grow, grow);
          if (snow && (!confetti || c.c % 2)) { g.beginPath(); g.arc(0, 0, 5 + c.r * 8, 0, TAU); g.fillStyle = SNOW; g.fill(); }
          else { g.rotate((turn * c.spin + c.r) * TAU); g.scale(1, Math.cos((turn * c.spin * 2 + c.y) * TAU)); g.fillStyle = L.bits[c.c % 5]; g.fillRect(-10, -7, 20, 14); }
          g.restore();
        }
      });
    };

    if (n && !S.flat) sheet(0);
    if (S.flat && print) { g.save(); g.beginPath(); g.rect(bl, bt, br - bl, bb - bt); g.clip(); g.globalAlpha = .3; g.fillStyle = print; g.fill(); g.restore(); }
    if (has('clouds')) CLOUDS.forEach(([x, y, k, z], i) => standing(DEEP * z, up(1), () => {
      g.translate(x * OW + Math.sin((turn + i * .3) * TAU) * 18, (y - .5) * OH); g.scale(k, k);
      lifted(8, 12, () => { g.beginPath(); g.moveTo(-92, 26); g.arc(-62, 0, 30, 2.2, 4.9); g.arc(-14, -20, 44, 3.5, 5.9); g.arc(48, -4, 34, 4.4, 1.2); g.lineTo(-80, 27); g.closePath(); }, SNOW);
    }));
    if (has('fireworks')) {
      const grow = clamp((v.open - .75) / .25);
      inBox(DEEP * .92, () => BURSTS.forEach(([x, y, R, phase], i) => {
        const p = (turn * 2 + phase) % 1, a = 1 - (1 - clamp(p / .55)) ** 3, gone = smooth(clamp((p - .25) / .6));
        if (gone >= 1 || !a) return;
        g.save(); g.translate(x * OW, y * OH); g.scale(grow, grow); g.rotate(i);
        for (let j = 0; j < 14; j++) {
          const r1 = R * OW * a * (j % 2 ? .72 : 1), r0 = r1 * Math.max(.16, gone), m = (r0 + r1) / 2, h = 8 * (1 - gone) + 2;
          g.rotate(TAU / 14); poly([[r0, 0], [m, h], [r1, 0], [m, -h]], L.bits[(i + j % 2 * 3) % 5]);
        }
        g.restore();
      }));
    }
    const digits = (z: number, fs: number, y: number, k: number) => {
      if (k > 0) inBox(z, () => {
        g.font = `${fs}px "Lilita One",Impact,sans-serif`; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.lineJoin = 'round'; g.direction = 'ltr';
        [...String(looks.year())].forEach((d, i) => {
          const fill = L.bits[[1, 0, 4, 3][i % 4]];
          g.save(); g.translate((i - 1.5) * fs * .66, -OH / 2); g.rotate(Math.sin((turn * 2 + i * .21) * TAU) * .035);
          const drop = (y + (i % 2) * fs * .12) * (.2 + .8 * k);
          g.strokeStyle = 'rgba(255,248,234,.85)'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, drop - fs * .6); g.stroke();
          g.strokeStyle = INK(.28); g.lineWidth = fs * .09; g.strokeText(d, 9, drop + 12);
          g.strokeStyle = CREAM; g.strokeText(d, 0, drop); g.fillStyle = PALE.has(fill) ? L.wall : fill; g.fillText(d, 0, drop); g.restore();
        });
      });
    };
    const hung = spring(clamp((v.open - .5) / .4));
    if (has('year') && !S.busyTop) digits(DEEP * .84, OW * .3, OW * .32, hung);
    bits(DEEP * .85, 0);
    for (let i = S.flat ? 0 : 1; i < n; i++) { sheet(i); bits(zOf(i) * .8, i || 1); }

    if (has('lanterns') && hung > 0) for (const [x, y, z, k, c] of LANTERNS) inBox(DEEP * z, () => {
      g.translate(x * OW, -OH / 2); g.rotate(Math.sin((turn * 2 + z) * TAU) * .05); const d = y * OW * hung;
      thread(d); g.translate(0, d + 52 * k); g.scale(k, k);
      lifted(8, 12, () => { g.beginPath(); g.ellipse(0, 0, 62, 50, 0, 0, TAU); }, L.bits[c]);
      g.strokeStyle = INK(.2); g.lineWidth = 3; for (const w of [22, 45]) { g.beginPath(); g.ellipse(0, 0, w, 50, 0, 0, TAU); g.stroke(); }
      g.fillStyle = L.wall2; g.fillRect(-24, -56, 48, 11); g.fillRect(-24, 45, 48, 11);
      g.fillStyle = L.bits[(c + 1) % 5]; for (const u of [-9, -2, 5]) g.fillRect(u, 56, 4, 40);
    });
    if (has('stars') && hung > 0) for (const [x, y, z, R, c] of STARS) inBox(DEEP * z, () => {
      const d = y * OW * hung + R; g.translate(x * OW, -OH / 2); thread(d - R); g.translate(0, d); g.rotate(Math.sin((turn * 2 + x) * TAU) * .16);
      const tip = (i: number): Point => { const a = i * Math.PI / 5, m = i % 2 ? R * .5 : R; return [Math.sin(a) * m, -Math.cos(a) * m]; };
      g.save(); g.translate(6, 9); poly(Array.from({ length: 10 }, (_, i) => tip(i)), INK(.26)); g.restore();
      for (let i = 0; i < 10; i++) { poly([[0, 0], tip(i), tip(i + 1)], L.bits[c]); if (i % 2) { g.fillStyle = INK(.16); g.fill(); } }
    });
    if (has('year') && S.busyTop) digits(DEEP * .05, OW * .115, OW * .125, hung);
    if (has('tulips')) standing(DEEP * .05, up(2.8), () => {
      for (const [x, h, c] of TULIPS) {
        const T = h * OW; g.save(); g.translate(x * OW, OH / 2); g.rotate(Math.sin((turn * 2 + x) * TAU) * .03);
        poly([[-4, 0], [4, 0], [4, -T], [-4, -T]], '#2f8a63'); poly([[0, 0], [38, -T * .55], [10, -T * .1]], '#4aa37b'); poly([[0, 0], [-32, -T * .42], [-9, -T * .08]], '#1f6b4c'); g.translate(0, -T);
        g.save(); g.translate(6, 9); poly([[-36, -46], [-17, -30], [0, -60], [17, -30], [36, -46], [27, 8], [0, 24], [-27, 8]], INK(.26)); g.restore();
        poly([[0, -60], [22, -18], [0, 24], [-22, -18]], L.bits[c]); g.fillStyle = INK(.2); g.fill();
        poly([[-36, -46], [0, -12], [0, 24], [-27, 8]], L.bits[c]); poly([[36, -46], [0, -12], [0, 24], [27, 8]], L.bits[c]); g.fillStyle = INK(.1); g.fill(); g.restore();
      }
    });
    if (has('fans')) standing(DEEP * .05, up(3.2), () => {
      for (const side of [-1, 1]) for (const [R, dx, c1] of FANS) {
        g.save(); g.translate(side * dx * OW, OH / 2); const N = 12, Q = R * OW;
        g.fillStyle = INK(.26); g.beginPath(); g.arc(8, -8, Q, Math.PI, TAU); g.fill();
        for (let i = 0; i < N; i++) {
          const a = Math.PI + i * Math.PI / N, c = a + Math.PI / N, near = Q * (i % 2 ? .93 : 1), far = Q * (i % 2 ? 1 : .93);
          poly([[0, 0], [Math.cos(a) * near, Math.sin(a) * near], [Math.cos(c) * far, Math.sin(c) * far]], L.bits[c1]);
          if (!(i % 2)) { g.fillStyle = INK(.18); g.fill(); }
        }
        g.fillStyle = CREAM; g.beginPath(); g.arc(0, 0, Q * .2, Math.PI, TAU); g.fill(); g.restore();
      }
    });
    const drift = () => {   // snow along the front
      g.beginPath(); g.moveTo(-OW / 2 - 20, OH / 2 + 30);
      for (let i = 0; i <= 24; i++) { const u = i / 24; g.lineTo((u - .5) * (OW + 40), OH / 2 - OW * (.045 + .02 * Math.sin(u * 9 + 1) + .035 * (2 * u - 1) ** 2)); }
      g.lineTo(OW / 2 + 20, OH / 2 + 30); g.closePath();
    };
    if (has('trees')) standing(DEEP * .1, up(2.6), () => {
      for (const [x, h, c1, c2] of TREES) {
        const T = h * OW, w = T * .3; g.save(); g.translate(x * OW, OH / 2);
        for (let i = 0; i < 3; i++) {
          const y = -T * (.1 + i * .27), u = w * (1 - i * .22), tip = y - T * .37;
          poly([[-u + 7, y + 9], [u + 7, y + 9], [7, tip + 9]], 'rgba(5,20,12,.25)'); poly([[-u, y], [0, y], [0, tip]], c1); poly([[u, y], [0, y], [0, tip]], c2);
          poly([[-u * .28, tip + T * .1], [u * .28, tip + T * .1], [0, tip]], SNOW);
        }
        g.restore();
      }
    });
    if (has('snowman')) standing(DEEP * .07, up(2.9), () => {
      const cloth = [1, 0, 2].map(i => L.bits[i]).find(c => !PALE.has(c)) ?? L.dot, sway = Math.sin(turn * 2 * TAU);
      g.translate(.265 * OW, OH / 2 - OW * .03); g.rotate(sway * .022);
      const ball = (y: number, R: number) => {
        lifted(6, 8, () => { g.beginPath(); g.arc(0, y, R, 0, TAU); }, SNOW);
        g.beginPath(); g.arc(0, y, R, -Math.PI / 2, Math.PI / 2); g.closePath(); g.fillStyle = '#e4d9cc'; g.fill();
      };
      const twig = (s: number) => { g.strokeStyle = '#7a4a2b'; g.lineWidth = 5; g.lineCap = 'round'; g.beginPath(); g.moveTo(s * 32, -92); g.lineTo(s * 74, -118); g.moveTo(s * 58, -108); g.lineTo(s * 64, -128); g.stroke(); };
      twig(-1); twig(1); ball(-38, 52); ball(-98, 38); ball(-146, 29);
      const dot = (x: number, y: number, r: number) => { g.beginPath(); g.arc(x, y, r, 0, TAU); g.fillStyle = '#3a2418'; g.fill(); };
      dot(-10, -152, 3.6); dot(9, -152, 3.6); dot(0, -88, 4); dot(0, -70, 4);
      poly([[-1, -147], [-1, -138], [-30, -140]], '#f2873a'); poly([[-1, -142.5], [-1, -138], [-30, -140]], '#d26a22');
      g.save(); g.translate(14, -120); g.rotate(-.1 + sway * .06); poly([[-9, 0], [9, 0], [13, 46], [-5, 48]], cloth); poly([[0, 0], [9, 0], [13, 46], [4, 47]], INK(.16)); g.restore();
      poly([[-31, -130], [0, -122], [31, -130], [29, -113], [0, -106], [-29, -113]], cloth); poly([[0, -122], [31, -130], [29, -113], [0, -106]], INK(.16));
      g.translate(0, -168); g.rotate(-.08);
      poly([[-32, 5], [32, 5], [32, -3], [-32, -3]], L.wall2); poly([[-21, -3], [21, -3], [19, -38], [-19, -38]], L.wall); poly([[0, -3], [21, -3], [19, -38], [0, -38]], INK(.24)); poly([[-21, -3], [21, -3], [20.4, -13], [-20.4, -13]], cloth);
    });
    if (has('trees')) standing(DEEP * .04, up(3.2), () => lifted(0, -9, drift, SNOW));
    else if (has('snowman')) standing(DEEP * .04, up(3.2), () => lifted(0, -7, () => {   // a heap of his own
      g.beginPath(); g.moveTo(OW * .08, OH / 2 + 30); g.quadraticCurveTo(OW * .15, OH / 2 - OW * .035, OW * .265, OH / 2 - OW * .042); g.quadraticCurveTo(OW * .4, OH / 2 - OW * .035, OW * .46, OH / 2 + 30); g.closePath();
    }, SNOW));
    if (has('lights') && hung > 0) inBox(DEEP * .03, () => {
      const N = 11, cord = '#0a2c20', pt = (u: number): Point => [(u - .5) * OW * 1.02, -OH / 2 + 12 + (OW * .1 * Math.abs(Math.sin(u * Math.PI * 2)) + 6) * hung];
      g.strokeStyle = cord; g.lineWidth = 4; g.beginPath(); for (let i = 0; i <= 60; i++) g.lineTo(...pt(i / 60)); g.stroke();
      for (let i = 0; i < N; i++) {
        const [x, y] = pt((i + .5) / N), lit = .5 + .5 * Math.sin((turn * 4 + i / 2) * TAU);
        g.save(); g.translate(x, y); g.rotate(Math.sin((turn * 2 + i * .17) * TAU) * .12); g.fillStyle = cord; g.fillRect(-6, 0, 12, 10);
        g.beginPath(); g.moveTo(0, 48); g.quadraticCurveTo(-24, 22, -9, 9); g.lineTo(9, 9); g.quadraticCurveTo(24, 22, 0, 48);
        g.fillStyle = L.bits[i % 4]; g.fill(); g.fillStyle = `rgba(255,255,255,${lit * .55})`; g.fill(); g.restore();
      }
    });
    if (has('cranes') && hung > 0) for (const [x, y, z, k, c1, c2, c3, f] of CRANES) inBox(DEEP * z, () => {
      const sway = Math.sin((turn * 2 + z) * TAU), wing = Math.sin((turn * 4 + z) * TAU) * 12;
      g.translate(x * OW, -OH / 2); thread(y * OW * hung); g.translate(0, y * OW * hung); g.rotate(sway * .05); g.scale(k * f, k);
      const crane = (flat?: string) => {
        const part = (p: Point[], c: string) => poly(p, flat ?? c);
        part([[-14, 22], [-104, -34], [-30, 44]], c2); part([[14, 20], [70, -34], [34, 40]], c1); part([[70, -34], [96, -18], [64, -20]], c2);
        part([[-6, 14], [-52, -78 + wing], [30, 26]], c3); part([[-34, 20], [0, 0], [38, 20], [4, 58]], c1); part([[0, 0], [38, 20], [4, 58]], c2);
        part([[-20, 24], [18, -92 + wing], [32, 22]], c3); part([[6, 24], [18, -92 + wing], [32, 22]], c1);
      };
      g.save(); g.translate(8, 12); g.globalAlpha = .25; crane('#14050f'); g.restore(); crane();
    });

    const above = g.createLinearGradient(0, t, 0, t + 60); above.addColorStop(0, INK(.42)); above.addColorStop(1, INK(0)); g.fillStyle = above; g.fillRect(l, t, OW, 60);
    const beside = g.createLinearGradient(l, 0, l + 44, 0); beside.addColorStop(0, INK(.32)); beside.addColorStop(1, INK(0)); g.fillStyle = beside; g.fillRect(l, t, 44, OH);

    if (pol) {
      // Rich radial instant-film vignette inside photo aperture
      const rad = Math.hypot(OW, OH) * 0.56;
      const vig = g.createRadialGradient(cx, cy, rad * 0.42, cx, cy, rad);
      vig.addColorStop(0, 'rgba(18,10,6,0)');
      vig.addColorStop(0.75, 'rgba(18,10,6,0.10)');
      vig.addColorStop(1, 'rgba(18,10,6,0.36)');
      g.fillStyle = vig; g.fillRect(l, t, OW, OH);

      // Organic warm analog film light-leak along top-left corner
      const leak = g.createRadialGradient(l + OW * 0.06, t + OH * 0.08, 12, l + OW * 0.06, t + OH * 0.08, OW * 0.58);
      leak.addColorStop(0, pol.leakColor);
      leak.addColorStop(1, 'rgba(255,140,70,0)');
      g.save();
      g.globalCompositeOperation = 'screen';
      g.fillStyle = leak; g.fillRect(l, t, OW, OH);
      g.restore();

      // Parallax glossy instant-film sheen gliding as you tilt
      const sheenX = cx + v.x * 180;
      const sheen = g.createLinearGradient(sheenX - OW * 0.52, t, sheenX + OW * 0.42, b);
      sheen.addColorStop(0, 'rgba(255,255,255,0)');
      sheen.addColorStop(0.45, 'rgba(255,255,255,0.12)');
      sheen.addColorStop(0.55, 'rgba(255,255,255,0)');
      sheen.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = sheen; g.fillRect(l, t, OW, OH);

      // Authentic instant-film "developing" milky wash clearing as box opens
      const dev = smooth(clamp((v.open - .12) / .88));
      const haze = (1 - dev) ** 1.5 * 0.86;
      if (haze > 0.01) {
        g.fillStyle = `rgba(208, 218, 210, ${haze.toFixed(3)})`;
        g.fillRect(l, t, OW, OH);
      }

      // Glowing vintage amber quartz date stamp at bottom-right of aperture
      if (S.polaroid?.dateStamp && dev > 0.5) {
        g.save();
        g.globalAlpha = smooth(clamp((dev - .5) / .5));
        g.font = '700 32px ui-monospace, SFMono-Regular, Menlo, monospace';
        g.textAlign = 'right'; g.textBaseline = 'bottom';
        g.shadowColor = pol.stampColor; g.shadowBlur = 10 * fit;
        g.fillStyle = pol.stampColor;
        g.fillText(S.polaroid.dateStamp, r - 26, b - 20);
        g.restore();
      }

      // Deep recessed photo aperture bevel (dark top/left, bright bottom/right paper lip)
      g.save();
      g.strokeStyle = 'rgba(20, 14, 12, 0.46)'; g.lineWidth = 5;
      g.beginPath(); g.moveTo(l, b); g.lineTo(l, t); g.lineTo(r, t); g.stroke();
      g.strokeStyle = 'rgba(255, 255, 255, 0.68)'; g.lineWidth = 3;
      g.beginPath(); g.moveTo(r, t); g.lineTo(r, b); g.lineTo(l, b); g.stroke();
      g.restore();
    }
    g.restore();
  }
  paper.front.forEach(drawPiece); if (v.seal !== false) drawSeal(paper.seal);

  /* message strip (or handwritten-style Sharpie caption directly on Polaroid chin) */
  const words = D.line.trim();
  if (words) {
    if (pol && polK > 0.35) {
      let fs = 54;
      const font = () => { g.font = `italic 700 ${fs}px "Fraunces", Georgia, serif`; };
      font(); g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = RTL.test(words) ? 'rtl' : 'ltr';
      const wide = g.measureText(words).width; if (wide > 780) { fs *= 780 / wide; font(); }
      const y = b + pChin * 0.54;
      g.save();
      g.globalAlpha = smooth(clamp((polK - .35) / .55));
      g.translate(cx, y);
      g.rotate(-0.011);
      g.fillStyle = 'rgba(42, 36, 34, 0.88)';
      g.fillText(words, 0, 0);
      g.restore();
      if (v.focus === 'text') {
        g.save();
        g.strokeStyle = '#B94735';
        g.lineWidth = Math.max(3, 2 / fit);
        const w = Math.min(wide, 780) / 2 + 28;
        g.strokeRect(cx - w, y - 36, w * 2, 72);
        g.restore();
      }
    } else if (!pol) {
      let fs = 58; const font = () => { g.font = `700 ${fs}px ${LETTERS}`; };
      font(); g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = RTL.test(words) ? 'rtl' : 'ltr';
      const wide = g.measureText(words).width; if (wide > 800) { fs *= 800 / wide; font(); }
      const w = Math.min(wide, 800) / 2 + 58, y = b + 98;
      lifted(8, 12, () => {
        g.beginPath(); g.moveTo(cx - w - 26, y - 46); g.lineTo(cx + w + 26, y - 50); g.lineTo(cx + w, y - 2); g.lineTo(cx + w + 26, y + 46);
        g.lineTo(cx - w - 26, y + 50); g.lineTo(cx - w, y + 2); g.closePath();
      }, CREAM);
      g.fillStyle = L.wall2; g.fillText(words, cx, y + 2);
      if (v.focus === 'text') {
        g.save();
        g.strokeStyle = '#B94735';
        g.lineWidth = Math.max(3, 2 / fit);
        const pad = 3 / fit;
        g.strokeRect(cx - w - 26 - pad, y - 50 - pad, (w + 26 + pad) * 2, 100 + pad * 2);
        g.restore();
      }
    }
  }
  if (v.focus === 'frame') {
    g.save();
    g.strokeStyle = '#B94735';
    g.lineWidth = Math.max(3, 2 / fit);
    const pad = 3 / fit;
    g.strokeRect(l - pSide - pad, t - pTop - pad, OW + (pSide + pad) * 2, OH + pTop + pChin + pad * 2);
    g.restore();
  }
}

/** The maker's mark: a small paper tag on a string, in the top right corner. */
function tag(g: CanvasRenderingContext2D, words: string): void {
  const h = 46, fit = g.canvas.width / WIDTH;
  let fs = 24;
  g.setTransform(fit, 0, 0, fit, 0, 0);
  g.font = `700 ${fs}px ${LETTERS}`; g.textBaseline = 'middle'; g.textAlign = 'left'; g.direction = 'ltr';
  let wide = g.measureText(words).width;
  if (wide > 320) { fs *= 320 / wide; wide = 320; g.font = `700 ${fs}px ${LETTERS}`; }
  const w = wide + 66;
  g.translate(WIDTH - 24 - w, 26); g.rotate(-.025);
  const shape = () => {
    g.beginPath(); g.moveTo(20, 0); g.lineTo(w, 0); g.lineTo(w, h); g.lineTo(20, h); g.lineTo(0, h - 15); g.lineTo(0, 15); g.closePath();
    g.moveTo(27, h / 2); g.arc(21, h / 2, 6, 0, TAU, true);
  };
  g.save(); g.translate(4, 6); shape(); g.fillStyle = INK(.26); g.fill(); g.restore();
  shape(); g.fillStyle = CREAM; g.fill();
  g.fillStyle = '#4a1230'; g.fillText(words, 44, h / 2 + 2);
}
