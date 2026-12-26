// Second look at the cut-outs, after the depths have been split: which pieces should really stand on their own?
// Plain numbers in, plain numbers out.

export interface Contact { a: number; b: number; length: number; /** Mean jump in depth, 0 to 1. */ sharp: number; /** Share of it with hardly any jump. */ smooth: number }
export interface Pieces {
  /** Which piece each pixel belongs to. */
  of: Int32Array;
  layer: number[];
  area: number[];
  /** Touches the left or right side of the picture, as ground and walls do. */
  side: boolean[];
  top: boolean[];
  bottom: boolean[];
  /** How far the innermost pixel is from the piece's own edge. */
  thick: number[];
}

/** Joined-up areas of one layer. */
export function piecesOf(label: Uint8Array, w: number, h: number): Pieces {
  const n = w * h, of = new Int32Array(n).fill(-1), queue = new Int32Array(n);
  const layer: number[] = [], area: number[] = [], side: boolean[] = [], top: boolean[] = [], bottom: boolean[] = [], thick: number[] = [];
  for (let s = 0; s < n; s++) {
    if (of[s] >= 0) continue;
    const id = layer.length, v = label[s]; let end = 1, atSide = false, atTop = false, atBottom = false; queue[0] = s; of[s] = id;
    for (let at = 0; at < end; at++) {
      const i = queue[at], x = i % w;
      if (x === 0 || x === w - 1) atSide = true;
      if (i < w) atTop = true;
      if (i + w >= n) atBottom = true;
      if (x && of[i - 1] < 0 && label[i - 1] === v) { of[i - 1] = id; queue[end++] = i - 1; }
      if (x < w - 1 && of[i + 1] < 0 && label[i + 1] === v) { of[i + 1] = id; queue[end++] = i + 1; }
      if (i >= w && of[i - w] < 0 && label[i - w] === v) { of[i - w] = id; queue[end++] = i - w; }
      if (i + w < n && of[i + w] < 0 && label[i + w] === v) { of[i + w] = id; queue[end++] = i + w; }
    }
    layer.push(v); area.push(end); side.push(atSide); top.push(atTop); bottom.push(atBottom); thick.push(0);
  }
  // City-block distance to another piece. The picture's own edge does not count.
  const d = new Int32Array(n);
  for (let i = 0; i < n; i++) {
    const x = i % w; let v = 1e6;
    if (x) v = of[i - 1] === of[i] ? d[i - 1] + 1 : 1;
    if (i >= w) v = Math.min(v, of[i - w] === of[i] ? d[i - w] + 1 : 1);
    d[i] = v;
  }
  for (let i = n - 1; i >= 0; i--) {
    const x = i % w; let v = d[i];
    if (x < w - 1) v = Math.min(v, of[i + 1] === of[i] ? d[i + 1] + 1 : 1);
    if (i + w < n) v = Math.min(v, of[i + w] === of[i] ? d[i + w] + 1 : 1);
    d[i] = v;
    if (v > thick[of[i]]) thick[of[i]] = v;
  }
  return { of, layer, area, side, top, bottom, thick };
}

/** Where two pieces meet, for how long, and how sharply the depth jumps there (0 to 1). */
export function contactsOf({ of }: Pieces, d: Float32Array, w: number, h: number): Contact[] {
  const all = new Map<number, Contact>(), n = w * h, many = n;
  const meet = (i: number, j: number, before: number, after: number) => {
    const a = Math.min(of[i], of[j]), b = Math.max(of[i], of[j]), key = a * many + b;
    let c = all.get(key);
    if (!c) all.set(key, c = { a, b, length: 0, sharp: 0, smooth: 0 });
    const jump = Math.max(0, Math.min(1, (Math.abs(d[before] - d[after]) - .02) / .08));
    c.length++; c.sharp += jump; if (jump < .25) c.smooth++;
  };
  for (let i = 0; i < n; i++) {
    const x = i % w, y = Math.floor(i / w);
    if (x < w - 1 && of[i] !== of[i + 1]) meet(i, i + 1, i - Math.min(x, 2), i + 1 + Math.min(w - 2 - x, 2));
    if (y < h - 1 && of[i] !== of[i + w]) meet(i, i + w, i - Math.min(y, 2) * w, i + w + Math.min(h - 2 - y, 2) * w);
  }
  return [...all.values()].map(c => ({ ...c, sharp: c.sharp / c.length, smooth: c.smooth / c.length }));
}

/** Pieces with only nearer paper round them: what shows between two people, or between an arm and a body. */
function gapsOf(p: Pieces, near: Contact[]): boolean[] {
  const gap = p.area.map(() => true);
  for (const c of near) gap[p.layer[c.a] > p.layer[c.b] ? c.a : c.b] = false;
  return gap;
}

/**
 * Pieces too small or too thin to stand as paper join the neighbour they run into most smoothly. A small thing
 * hanging from the top, such as a branch or the rail of a fence, goes back to the background, not onto a person.
 */
export function joinScraps(label: Uint8Array, d: Float32Array, w: number, h: number, small: number, thin: number): Pieces {
  for (let round = 0; ; round++) {
    const p = piecesOf(label, w, h), near = contactsOf(p, d, w, h), gap = gapsOf(p, near), edge = p.area.map(() => 0);
    for (const c of near) { edge[c.a] += c.length; edge[c.b] += c.length; }
    const hangs = p.area.map((a, i) => p.top[i] && !p.bottom[i] && p.layer[i] > 0 && a < small * 3);
    // At the side of the picture only half of a piece can be seen, so it has to look twice as wide.
    const scrap = p.area.map((a, i) => hangs[i] || (gap[i] ? a < small * .4 || p.thick[i] < thin * .6 : a < small || p.thick[i] < thin * (p.side[i] ? 1.6 : 1)));
    if (round === 12 || !scrap.includes(true) || !scrap.includes(false)) return p;
    const to = p.area.map(() => -1), best = p.area.map(() => Infinity);
    const offer = (me: number, other: number, { length, sharp }: Contact) => {
      if (!scrap[me] || (scrap[other] && p.area[other] < p.area[me]) || length < edge[me] * .12) return;
      const cost = sharp - .2 * length / edge[me] + (p.layer[other] > p.layer[me] ? hangs[me] ? 9 : .15 : 0);
      if (cost < best[me]) { best[me] = cost; to[me] = other; }
    };
    for (const c of near) { offer(c.a, c.b, c); offer(c.b, c.a, c); }
    // Where two of them want each other, only the smaller one moves.
    for (let i = 0; i < label.length; i++) { const me = p.of[i], t = to[me]; if (t >= 0 && (to[t] < 0 || p.area[t] > p.area[me])) label[i] = p.layer[t]; }
  }
}

/**
 * The scissors go where the depth jumps. A piece that runs on smoothly into another one along much of the cut (half
 * a face, the chest of a dog, the same grass) belongs to it. Only ground that is cut from side to side may be cut anywhere.
 */
export function joinSoft(label: Uint8Array, d: Float32Array, w: number, h: number): Pieces {
  const little = w * h * .1;
  let p = piecesOf(label, w, h);
  for (let round = 0; round < 24; round++) {
    let soft: Contact | null = null;
    for (const c of contactsOf(p, d, w, h)) {
      if (c.length < 10 || (p.side[c.a] && p.side[c.b] && c.length > w * .6)) continue;
      // A large piece can be someone standing close behind someone else, so it takes more.
      if (c.smooth > (Math.min(p.area[c.a], p.area[c.b]) < little ? .4 : .52) && (!soft || c.smooth > soft.smooth)) soft = c;
    }
    if (!soft) break;
    const [from, into] = p.area[soft.a] < p.area[soft.b] ? [soft.a, soft.b] : [soft.b, soft.a];
    for (let i = 0; i < label.length; i++) if (p.of[i] === from) label[i] = p.layer[into];
    p = piecesOf(label, w, h);
  }
  return p;
}

/** How deep a gap is does not matter much, and one background is calmer than several. */
export function gapsToBack(label: Uint8Array, d: Float32Array, w: number, h: number): void {
  const p = piecesOf(label, w, h), gap = gapsOf(p, contactsOf(p, d, w, h));
  for (let i = 0; i < label.length; i++) if (gap[p.of[i]] && p.area[p.of[i]] < w * h * .06) label[i] = 0;
}

/** Nothing in the picture stands clearly in front of anything else. */
export const isFlat = (p: Pieces, d: Float32Array, w: number, h: number): boolean =>
  !contactsOf(p, d, w, h).some(c => c.length >= 10 && c.sharp >= .2);
