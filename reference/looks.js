// Everything a person can choose. Each list is independent, so any mix works.
export const FOLDS = { envelope: 'Envelope', lotus: 'Lotus', pinwheel: 'Pinwheel', fortune: 'Fortune teller', fan: 'Accordion' };
export const PAPERS = { plain: 'Plain', dots: 'Dots', stripes: 'Stripes', waves: 'Waves', checks: 'Checks', blossom: 'Blossom' };
export const INSIDE = { year: 'Year', fireworks: 'Fireworks', confetti: 'Confetti', fans: 'Paper fans', lights: 'String lights', snow: 'Snow', trees: 'Pine trees', cranes: 'Cranes', stars: 'Stars', lanterns: 'Lanterns', tulips: 'Tulips', clouds: 'Clouds' };
export const EDGES = { none: 'None', thin: 'Thin', thick: 'Thick', torn: 'Torn' };

const hue = (name, page, box, bits) => {
  const [ground, ink, go, goink, soft] = page, [out, out2, inn, dot, wall, wall2] = box;
  return { name, ground, ink, go, goink, soft, out, out2, inn, dot, wall, wall2, rim: inn, bits };
};
export const HUES = {
  marigold: hue('Marigold', ['#ffb31a', '#3d0b2f', '#d3195c', '#ffffff', '#ffd27a'], ['#d3195c', '#b81250', '#ffe7bf', '#f0598f', '#5e1a4d', '#46113a'], ['#ffb31a', '#ff5a4e', '#17a398', '#fff3dc', '#f0598f']),
  holly: hue('Holly', ['#b51f2e', '#fff3df', '#fff3df', '#8a1522', '#96182a'], ['#1f6b4c', '#17553c', '#fff3df', '#d8404a', '#134d38', '#0d3a2a'], ['#ffd166', '#f25f5c', '#fff3df', '#7bc8a4', '#e8b04a']),
  sky: hue('Sky', ['#a5d8ee', '#17323f', '#17323f', '#ffffff', '#c9e9f6'], ['#ff8a70', '#f07458', '#fffaf0', '#ffb3a1', '#3d7f9c', '#2f6a85'], ['#ff8a70', '#fffaf0', '#ffd166', '#3d7f9c', '#f06a50']),
  plum: hue('Plum', ['#3b1d5e', '#ffe9f3', '#ff9ec4', '#3b1d5e', '#52307c'], ['#ff9ec4', '#ee82ad', '#fff0f6', '#b78be0', '#24103d', '#1b0a30'], ['#ff9ec4', '#ffd166', '#b78be0', '#fff0f6', '#7de0d0']),
  peacock: hue('Peacock', ['#0f7565', '#fff6e0', '#ffcf4a', '#0a3b33', '#0c6154'], ['#ffcf4a', '#eeb92c', '#fff6e0', '#f0735a', '#0a4a40', '#073830'], ['#ffcf4a', '#f0735a', '#fff6e0', '#58c9b9', '#f4a03a']),
  rose: hue('Rose', ['#f7b7c6', '#4a1230', '#a81e4f', '#ffffff', '#fbd3dc'], ['#a81e4f', '#8f1742', '#fff4ee', '#e98aa6', '#7d1f45', '#641636'], ['#a81e4f', '#ffd9a0', '#fff4ee', '#e2607f', '#6f9f8a']),
  cobalt: hue('Cobalt', ['#1f4fd1', '#ffffff', '#ffd34d', '#10296b', '#1a43b4'], ['#ff6b4a', '#ec5535', '#fff3e0', '#7d9cf0', '#12307f', '#0d2463'], ['#ff6b4a', '#ffd34d', '#fff3e0', '#7d9cf0', '#ff9f8a']),
  kraft: hue('Kraft', ['#d9b384', '#3a2313', '#3a2313', '#fff3e0', '#e7cba6'], ['#b98850', '#a87840', '#fffaf0', '#c2452d', '#6e4a2a', '#573a20'], ['#c2452d', '#fffaf0', '#e0a23a', '#4f7d6b', '#8a5a30'])
};

export const READY = {
  newyear: { name: 'New Year', fold: 'envelope', paper: 'dots', hue: 'marigold', inside: ['year', 'fireworks', 'confetti', 'fans'] },
  xmas: { name: 'Christmas', fold: 'pinwheel', paper: 'stripes', hue: 'holly', inside: ['snow', 'trees', 'lights'] },
  plain: { name: 'Origami', fold: 'lotus', paper: 'waves', hue: 'sky', inside: ['cranes', 'clouds', 'tulips'] }
};
export const LAYERS = { count: 0, deep: 44, edge: 'thin', wonky: false };   // count 0 lets the photo decide

const any = o => { const k = Object.keys(o); return k[Math.random() * k.length | 0]; };
export function surprise(now) {
  const other = (o, was) => { let k; do k = any(o); while (k === was); return k; };
  const pool = Object.keys(INSIDE).sort(() => Math.random() - .5), inside = [];
  const crowd = [['cranes', 'stars', 'lanterns', 'lights'], ['trees', 'fans', 'tulips'], ['snow', 'confetti']];   // one from each group keeps the photo clear
  for (const k of pool) if (inside.length < 4 && !crowd.some(g => g.includes(k) && g.some(x => inside.includes(x)))) inside.push(k);
  return { fold: other(FOLDS, now.fold), paper: other(PAPERS, now.paper), hue: other(HUES, now.hue), inside, count: now.count, deep: 34 + (Math.random() * 28 | 0), edge: Math.random() < .6 ? 'thin' : any(EDGES), wonky: Math.random() < .3 };
}

/* patterned paper, as repeating tiles */
const tiles = new Map();
export function tile(g, paper, color) {
  if (paper === 'plain') return null;
  const key = paper + color; if (tiles.has(key)) return tiles.get(key);
  const [w, h] = { dots: [56, 56], stripes: [40, 40], waves: [64, 32], checks: [60, 60], blossom: [84, 84] }[paper];
  const c = Object.assign(document.createElement('canvas'), { width: w, height: h }), x = c.getContext('2d'); x.fillStyle = x.strokeStyle = color;
  const dot = (a, b, r) => { x.beginPath(); x.arc(a, b, r, 0, 7); x.fill(); };
  if (paper === 'dots') { dot(14, 14, 7); dot(42, 42, 7); }
  if (paper === 'stripes') { x.lineWidth = 11; for (const o of [-40, 0, 40]) { x.beginPath(); x.moveTo(o - 10, 50); x.lineTo(o + 50, -10); x.stroke(); } }
  if (paper === 'waves') { x.lineWidth = 3.5; for (const [a, b] of [[0, 32], [64, 32], [32, 16], [32, 48], [0, 0], [64, 0]]) for (const r of [29, 20, 11]) { x.save(); x.beginPath(); x.rect(0, b - 32, 64, 16); x.clip(); x.beginPath(); x.arc(a, b, r, Math.PI, 0); x.stroke(); x.restore(); } }
  if (paper === 'checks') { x.fillRect(0, 0, 30, 30); x.fillRect(30, 30, 30, 30); }
  if (paper === 'blossom') for (const [a, b, r] of [[22, 22, 11], [64, 64, 11]]) { for (let i = 0; i < 5; i++) { const t = i * Math.PI * .4 - Math.PI / 2; dot(a + Math.cos(t) * r, b + Math.sin(t) * r, 7.5); } x.save(); x.globalCompositeOperation = 'destination-out'; dot(a, b, 4); x.restore(); }
  const p = g.createPattern(c, 'repeat'); tiles.set(key, p); return p;
}
