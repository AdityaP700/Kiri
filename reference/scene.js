import { HUES, tile } from './looks.js';
import { fold } from './folds.js';

// Draws the box: folded flaps, walls, paper layers and decorations, as seen from a moving eye.
export const LOOP = 8;                         // every movement repeats after this many seconds
const W = 1080, OW = 868, TOP = 108, FOOT = 176, EYE = 2.3 * OW, TAU = Math.PI * 2;
export const size = aspect => [W, 2 * Math.round((OW / aspect + TOP + FOOT) / 2)];

const rand = (() => { let s = 7; return () => (s = s * 16807 % 2147483647) / 2147483647; })();
const BITS = Array.from({ length: 60 }, () => ({ x: rand() * 1.04 - .52, y: rand(), z: rand(), r: rand(), n: 1 + (rand() * 2 | 0), c: rand() * 9 | 0, spin: 1 + (rand() * 3 | 0) }));
const CLOUDS = [[-.3, .2, 1.1, .88], [.3, .13, .9, .82], [.04, .34, .7, .9]];
const BURSTS = [[-.3, -.27, .2, 0], [.29, -.31, .23, .33], [.02, -.36, .17, .62], [-.38, .02, .14, .8], [.38, .0, .15, .5]];
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), smooth = x => x * x * (3 - 2 * x);
const spring = x => x <= 0 ? 0 : x >= 1 ? 1 : 1 + 1.6 * (x - 1) ** 3 + .6 * (x - 1) ** 2;   // rises a touch past upright

export function draw(g, S, v) {
  const L = HUES[S.hue], has = k => S.inside.includes(k), DEEP = S.deep / 100 * OW, OH = OW / S.aspect, cw = g.canvas.width, ch = g.canvas.height, cx = W / 2, cy = TOP + OH / 2;
  const ex = v.x * .46 * OW, ey = v.y * .3 * OW, turn = v.t / LOOP;
  const at = z => { const s = EYE / (EYE + z); return { s, x: cx + ex * (1 - s), y: cy + ey * (1 - s) }; };
  // Works in box units: x and y from the centre of the opening, z pixels deep.
  const inBox = (z, fn) => { const p = at(z); g.save(); g.translate(p.x, p.y); g.scale(p.s, p.s); fn(); g.restore(); };
  const up = i => { const k = clamp((v.open - .2 - i * .03) / .45); return spring(k); };
  const standing = (z, k, fn) => k > .01 && inBox(z, () => { g.translate(0, OH / 2); g.scale(1, k); g.translate(0, -OH / 2); fn(); });
  const poly = (pts, c) => { g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.closePath(); g.fillStyle = c; g.fill(); };
  const lifted = (dx, dy, path, c) => { g.save(); g.translate(dx, dy); path(); g.fillStyle = 'rgba(20,5,15,.26)'; g.fill(); g.restore(); path(); g.fillStyle = c; g.fill(); };

  g.setTransform(1, 0, 0, 1, 0, 0); g.imageSmoothingQuality = 'high';
  if (v.ground) { g.fillStyle = L.ground; g.fillRect(0, 0, cw, ch); } else g.clearRect(0, 0, cw, ch);
  const l = cx - OW / 2, t = cy - OH / 2, r = cx + OW / 2, b = cy + OH / 2, rim = 13;

  /* the folded paper */
  const paper = fold(S.fold, v.open, { l, t, r, b });
  const drawPiece = p => {
    const path = () => { g.beginPath(); if (p.curve) { const [a, z, tip] = p.pts, m = [(a[0] + z[0]) / 2, (a[1] + z[1]) / 2], to = q => [q[0] + (tip[0] - m[0]) * .62, q[1] + (tip[1] - m[1]) * .62]; g.moveTo(...a); g.quadraticCurveTo(...to(a), ...tip); g.quadraticCurveTo(...to(z), ...z); } else p.pts.forEach(q => g.lineTo(...q)); g.closePath(); };
    const inner = !!p.back !== !!p.flip, face = inner ? L.inn : p.tone ? L.out2 : L.out, print = tile(g, S.paper, L.dot);
    if (!p.flat) { g.save(); g.translate(10, 14); path(); g.fillStyle = 'rgba(20,5,15,.2)'; g.fill(); g.restore(); }
    path(); g.fillStyle = face; g.fill();
    if (print) { g.save(); g.globalAlpha = inner ? 1 : .5; g.fillStyle = print; g.fill(); g.restore(); }
    if (p.dark) { g.fillStyle = `rgba(20,5,15,${p.dark})`; g.fill(); }
    if (!p.back) { g.lineWidth = 2.5; g.strokeStyle = 'rgba(255,255,255,.28)'; g.stroke(); }
  };
  const drawSeal = ({ at: [x, y], size, squash = 1 }) => {
    if (size < .02) return;
    const star = (R, q, n) => { g.beginPath(); for (let i = 0; i < n * 2; i++) { const a = i * Math.PI / n, m = i % 2 ? R * q : R; g.lineTo(Math.sin(a) * m, -Math.cos(a) * m); } g.closePath(); };
    g.save(); g.translate(x, y); g.scale(size, size * squash); lifted(5, 8, () => star(86, .72, 12), L.inn); star(54, .45, 6); g.fillStyle = L.dot; g.fill(); g.restore();
  };

  /* box resting on the page */
  g.fillStyle = 'rgba(20,5,15,.2)'; g.beginPath(); g.roundRect(l - rim + 16, t - rim + 22, OW + rim * 2, OH + rim * 2, 6); g.fill();
  paper.behind.forEach(drawPiece);
  g.fillStyle = L.rim; g.beginPath(); g.roundRect(l - rim, t - rim, OW + rim * 2, OH + rim * 2, 6); g.fill();

  if (v.open > .02) {
    g.save(); g.beginPath(); g.rect(l, t, OW, OH); g.clip();
    const q = at(DEEP), bl = q.x - OW / 2 * q.s, br = q.x + OW / 2 * q.s, bt = q.y - OH / 2 * q.s, bb = q.y + OH / 2 * q.s;
    g.fillStyle = L.wall; g.fillRect(l, t, OW, OH);
    poly([[l, t], [r, t], [br, bt], [bl, bt]], L.wall2); poly([[r, t], [r, b], [br, bb], [br, bt]], L.wall2); poly([[l, b], [r, b], [br, bb], [bl, bb]], L.inn);
    g.fillStyle = 'rgba(20,5,15,.16)'; g.fill();

    const n = S.layers.length, zOf = i => i ? DEEP * (n === 2 ? .4 : .68 - .5 * (i - 1) / (n - 2)) : DEEP;
    const sheet = i => {
      const k = i ? up(i) : 1, a = S.layers[i];
      const lean = () => { if (S.wonky && i) { g.translate(0, OH / 2); g.rotate([.028, -.034, .022, -.026][i % 4]); g.translate([14, -18, 10][i % 3], -OH / 2 + 8); } };
      if (a.shadow) { standing(zOf(i), k, () => { lean(); g.globalAlpha = .42; g.drawImage(a.shadow, -OW / 2 + 14, -OH / 2 + 16, OW, OH); g.globalAlpha = 1; }); }
      standing(zOf(i), k, () => { lean(); g.drawImage(a.image, -OW / 2, -OH / 2, OW, OH); });
    };
    const bits = (z, lot) => {
      const grow = clamp((v.open - .7) / .3); if (!grow || !has('snow') && !has('confetti')) return;
      inBox(z, () => { for (let i = lot; i < BITS.length; i += n + 1) {
        const c = BITS[i], y = ((c.y + turn * c.n) % 1 * 1.12 - .56) * OH, x = c.x * OW + Math.sin((turn * 2 + c.r) * TAU) * 16;
        g.save(); g.translate(x, y); g.scale(grow, grow);
        if (has('snow') && (!has('confetti') || c.c % 2)) { g.beginPath(); g.arc(0, 0, 5 + c.r * 8, 0, TAU); g.fillStyle = '#fffdf6'; g.fill(); }
        else { g.rotate((turn * c.spin + c.r) * TAU); g.scale(1, Math.cos((turn * c.spin * 2 + c.y) * TAU)); g.fillStyle = L.bits[c.c % 5]; g.fillRect(-10, -7, 20, 14); }
        g.restore();
      } });
    };
    const top = !(S.layers[1]?.covers(.14, .04, .86, .3) >= .4);

    sheet(0);
    if (has('clouds')) CLOUDS.forEach(([x, y, q, z], i) => standing(DEEP * z, up(1), () => {
      g.translate(x * OW + Math.sin((turn + i * .3) * TAU) * 18, (y - .5) * OH); g.scale(q, q);
      lifted(8, 12, () => { g.beginPath(); g.moveTo(-92, 26); g.arc(-62, 0, 30, 2.2, 4.9); g.arc(-14, -20, 44, 3.5, 5.9); g.arc(48, -4, 34, 4.4, 1.2); g.lineTo(-80, 27); g.closePath(); }, '#fffdf6');
    }));
    if (has('fireworks')) {
      const grow = clamp((v.open - .75) / .25);
      inBox(DEEP * .92, () => BURSTS.forEach(([x, y, R, phase], i) => {
        const p = (turn * 2 + phase) % 1, a = 1 - (1 - clamp(p / .55)) ** 3, bq = smooth(clamp((p - .25) / .6)); if (bq >= 1 || !a) return;
        g.save(); g.translate(x * OW, y * OH); g.scale(grow, grow); g.rotate(i);
        for (let j = 0; j < 14; j++) { const r1 = R * OW * a * (j % 2 ? .72 : 1), r0 = r1 * Math.max(.16, bq), m = (r0 + r1) / 2, h = 8 * (1 - bq) + 2; g.rotate(TAU / 14); poly([[r0, 0], [m, h], [r1, 0], [m, -h]], L.bits[(i + j % 2 * 3) % 5]); }
        g.restore();
      }));
    }
    const digits = (z, fs, y, k) => k > 0 && inBox(z, () => {
      const text = String(S.year); g.font = `${fs}px "Lilita One",Impact,sans-serif`; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.lineJoin = 'round';
      [...text].forEach((d, i) => {
        const x = (i - 1.5) * fs * .66; g.save(); g.translate(x, -OH / 2); g.rotate(Math.sin((turn * 2 + i * .21) * TAU) * .035); const drop = (y + (i % 2) * fs * .12) * (.2 + .8 * k);
        g.strokeStyle = 'rgba(255,248,234,.85)'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, drop - fs * .6); g.stroke();
        g.fillStyle = g.strokeStyle = 'rgba(20,5,15,.28)'; g.lineWidth = fs * .09; g.strokeText(d, 9, drop + 12);
        g.strokeStyle = '#fff8ea'; g.strokeText(d, 0, drop); g.fillStyle = [L.bits[1], L.bits[0], L.bits[4], L.bits[3]].map(c => c === '#fff3dc' || c === '#fffaf0' || c === '#fff0f6' || c === '#fff6e0' || c === '#fff4ee' || c === '#fff3e0' || c === '#fff3df' ? L.wall : c)[i % 4]; g.fillText(d, 0, drop); g.restore();
      });
    });
    const hung = spring(clamp((v.open - .5) / .4));
    if (has('year') && top) digits(DEEP * .84, OW * .3, OW * .32, hung);
    bits(DEEP * .85, 0);
    for (let i = 1; i < n; i++) { sheet(i); bits(zOf(i) * .8, i); }

    if (has('lanterns') && hung > 0) for (const [x, y, z, q, c] of [[-.34, .17, .3, 1, 0], [.33, .12, .5, .85, 1], [.2, .24, .16, .7, 3]]) inBox(DEEP * z, () => {
      g.translate(x * OW, -OH / 2); g.rotate(Math.sin((turn * 2 + z) * TAU) * .05); const d = y * OW * hung;
      g.strokeStyle = 'rgba(255,250,240,.9)'; g.lineWidth = 2; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, d); g.stroke(); g.translate(0, d + 52 * q); g.scale(q, q);
      lifted(8, 12, () => { g.beginPath(); g.ellipse(0, 0, 62, 50, 0, 0, TAU); }, L.bits[c]); g.strokeStyle = 'rgba(20,5,15,.2)'; g.lineWidth = 3; for (const w of [22, 45]) { g.beginPath(); g.ellipse(0, 0, w, 50, 0, 0, TAU); g.stroke(); }
      g.fillStyle = L.wall2; g.fillRect(-24, -56, 48, 11); g.fillRect(-24, 45, 48, 11); g.fillStyle = L.bits[(c + 1) % 5]; for (const x of [-9, -2, 5]) g.fillRect(x, 56, 4, 40);
    });
    if (has('stars') && hung > 0) for (const [x, y, z, R, c] of [[-.4, .13, .2, 40, 0], [-.22, .06, .5, 28, 1], [.05, .08, .1, 24, 2], [.25, .05, .45, 30, 3], [.41, .17, .15, 42, 1]]) inBox(DEEP * z, () => {
      const d = y * OW * hung + R; g.translate(x * OW, -OH / 2); g.strokeStyle = 'rgba(255,250,240,.9)'; g.lineWidth = 2; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, d - R); g.stroke(); g.translate(0, d); g.rotate(Math.sin((turn * 2 + x) * TAU) * .16);
      const at = i => { const a = i * Math.PI / 5, m = i % 2 ? R * .5 : R; return [Math.sin(a) * m, -Math.cos(a) * m]; };
      g.save(); g.translate(6, 9); poly(Array.from({ length: 10 }, (_, i) => at(i)), 'rgba(20,5,15,.26)'); g.restore();
      for (let i = 0; i < 10; i++) { poly([[0, 0], at(i), at(i + 1)], L.bits[c]); if (i % 2) { g.fillStyle = 'rgba(20,5,15,.16)'; g.fill(); } }
    });
    if (has('year') && !top) digits(DEEP * .05, OW * .115, OW * .125, hung);
    if (has('tulips')) standing(DEEP * .05, up(2.8), () => { for (const [x, h, c] of [[-.45, .2, 0], [-.36, .14, 1], [-.27, .1, 3], [.28, .11, 1], [.37, .17, 0], [.46, .13, 3]]) {
      const T = h * OW; g.save(); g.translate(x * OW, OH / 2); g.rotate(Math.sin((turn * 2 + x) * TAU) * .03);
      poly([[-4, 0], [4, 0], [4, -T], [-4, -T]], '#2f8a63'); poly([[0, 0], [38, -T * .55], [10, -T * .1]], '#4aa37b'); poly([[0, 0], [-32, -T * .42], [-9, -T * .08]], '#1f6b4c'); g.translate(0, -T);
      g.save(); g.translate(6, 9); poly([[-36, -46], [-17, -30], [0, -60], [17, -30], [36, -46], [27, 8], [0, 24], [-27, 8]], 'rgba(20,5,15,.26)'); g.restore();
      poly([[0, -60], [22, -18], [0, 24], [-22, -18]], L.bits[c]); g.fillStyle = 'rgba(20,5,15,.2)'; g.fill(); poly([[-36, -46], [0, -12], [0, 24], [-27, 8]], L.bits[c]); poly([[36, -46], [0, -12], [0, 24], [27, 8]], L.bits[c]); g.fillStyle = 'rgba(20,5,15,.1)'; g.fill(); g.restore();
    } });
    if (has('fans')) {
      standing(DEEP * .05, up(3.2), () => { for (const side of [-1, 1]) for (const [R, dx, c1] of [[.16, .5, L.bits[2]], [.105, .315, L.bits[0]]]) {
        g.save(); g.translate(side * dx * OW, OH / 2); const N = 12, Q = R * OW;
        g.fillStyle = 'rgba(20,5,15,.26)'; g.beginPath(); g.arc(8, -8, Q, Math.PI, TAU); g.fill();
        for (let i = 0; i < N; i++) { const a = Math.PI + i * Math.PI / N, c = a + Math.PI / N; poly([[0, 0], [Math.cos(a) * Q * (i % 2 ? .93 : 1), Math.sin(a) * Q * (i % 2 ? .93 : 1)], [Math.cos(c) * Q * (i % 2 ? 1 : .93), Math.sin(c) * Q * (i % 2 ? 1 : .93)]], c1); if (!(i % 2)) { g.fillStyle = 'rgba(20,5,15,.18)'; g.fill(); } }
        g.fillStyle = '#fff8ea'; g.beginPath(); g.arc(0, 0, Q * .2, Math.PI, TAU); g.fill(); g.restore();
      } });
    }
    if (has('trees')) {
      standing(DEEP * .1, up(2.6), () => { for (const [x, h, c1, c2] of [[-.43, .36, '#2f8a63', '#1f6b4c'], [-.29, .22, '#4aa37b', '#33835f'], [.44, .3, '#2f8a63', '#1f6b4c']]) {
        const T = h * OW, w = T * .3; g.save(); g.translate(x * OW, OH / 2);
        for (let i = 0; i < 3; i++) { const y = -T * (.1 + i * .27), q = w * (1 - i * .22), tip = y - T * .37; poly([[-q + 7, y + 9], [q + 7, y + 9], [7, tip + 9]], 'rgba(5,20,12,.25)'); poly([[-q, y], [0, y], [0, tip]], c1); poly([[q, y], [0, y], [0, tip]], c2); poly([[-q * .28, tip + T * .1], [q * .28, tip + T * .1], [0, tip]], '#fffdf6'); }
        g.restore();
      } });
      standing(DEEP * .04, up(3.2), () => { const wave = () => { g.beginPath(); g.moveTo(-OW / 2 - 20, OH / 2 + 30); for (let i = 0; i <= 24; i++) { const u = i / 24; g.lineTo((u - .5) * (OW + 40), OH / 2 - OW * (.045 + .02 * Math.sin(u * 9 + 1) + .035 * (2 * u - 1) ** 2)); } g.lineTo(OW / 2 + 20, OH / 2 + 30); g.closePath(); }; lifted(0, -9, wave, '#fffdf6'); });
    }
    if (has('lights') && hung > 0) inBox(DEEP * .03, () => {
        const N = 11, pt = u => [(u - .5) * OW * 1.02, -OH / 2 + 12 + (OW * .1 * Math.abs(Math.sin(u * Math.PI * 2)) + 6) * hung];
        g.strokeStyle = '#0a2c20'; g.lineWidth = 4; g.beginPath(); for (let i = 0; i <= 60; i++) g.lineTo(...pt(i / 60)); g.stroke();
        for (let i = 0; i < N; i++) { const [x, y] = pt((i + .5) / N), lit = .5 + .5 * Math.sin((turn * 4 + i / 2) * TAU / 2 * 2); g.save(); g.translate(x, y); g.rotate(Math.sin((turn * 2 + i * .17) * TAU) * .12); g.fillStyle = '#0a2c20'; g.fillRect(-6, 0, 12, 10); g.beginPath(); g.moveTo(0, 48); g.quadraticCurveTo(-24, 22, -9, 9); g.lineTo(9, 9); g.quadraticCurveTo(24, 22, 0, 48); g.fillStyle = L.bits[i % 4]; g.fill(); g.fillStyle = `rgba(255,255,255,${lit * .55})`; g.fill(); g.restore(); }
    });
    if (has('cranes') && hung > 0) for (const [x, y, z, q, c1, c2, c3, f] of [[-.31, .2, .3, 1.15, '#ff8a70', '#f06a50', '#ffb3a1', 1], [.3, .13, .55, .85, '#ffd166', '#eab53c', '#ffe4a3', -1], [.12, .3, .1, .6, '#fffaf0', '#ddd3c0', '#fff', 1]]) inBox(DEEP * z, () => {
      const sway = Math.sin((turn * 2 + z) * TAU), flapUp = Math.sin((turn * 4 + z) * TAU) * 12; g.translate(x * OW, -OH / 2); g.strokeStyle = 'rgba(255,250,240,.9)'; g.lineWidth = 2; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, y * OW * hung); g.stroke();
      g.translate(0, y * OW * hung); g.rotate(sway * .05); g.scale(q * f, q);
      const crane = s => { const C = (p, c) => poly(p, s || c); C([[-14, 22], [-104, -34], [-30, 44]], c2); C([[14, 20], [70, -34], [34, 40]], c1); C([[70, -34], [96, -18], [64, -20]], c2); C([[-6, 14], [-52, -78 + flapUp], [30, 26]], c3); C([[-34, 20], [0, 0], [38, 20], [4, 58]], c1); C([[0, 0], [38, 20], [4, 58]], c2); C([[-20, 24], [18, -92 + flapUp], [32, 22]], c3); C([[6, 24], [18, -92 + flapUp], [32, 22]], c1); };
      g.save(); g.translate(8, 12); g.globalAlpha = .25; crane('#14050f'); g.restore(); crane();
    });

    const sh = g.createLinearGradient(0, t, 0, t + 60); sh.addColorStop(0, 'rgba(20,5,15,.42)'); sh.addColorStop(1, 'rgba(20,5,15,0)'); g.fillStyle = sh; g.fillRect(l, t, OW, 60);
    const sl = g.createLinearGradient(l, 0, l + 44, 0); sl.addColorStop(0, 'rgba(20,5,15,.32)'); sl.addColorStop(1, 'rgba(20,5,15,0)'); g.fillStyle = sl; g.fillRect(l, t, 44, OH);
    g.restore();
  }
  paper.front.forEach(drawPiece); drawSeal(paper.seal);

  /* message strip */
  const words = S.line.trim();
  if (words) {
    let fs = 58; const font = () => g.font = `${fs}px "Lilita One","Nirmala UI","Noto Sans Devanagari",sans-serif`; font(); g.textAlign = 'center'; g.textBaseline = 'middle';
    const wide = g.measureText(words).width; if (wide > 800) { fs *= 800 / wide; font(); }
    const w = Math.min(wide, 800) / 2 + 58, y = b + 98, strip = () => { g.beginPath(); g.moveTo(cx - w - 26, y - 46); g.lineTo(cx + w + 26, y - 50); g.lineTo(cx + w, y - 2); g.lineTo(cx + w + 26, y + 46); g.lineTo(cx - w - 26, y + 50); g.lineTo(cx - w, y + 2); g.closePath(); };
    lifted(8, 12, strip, '#fff8ea'); g.fillStyle = L.wall2; g.fillText(words, cx, y + 2);
  }
}
