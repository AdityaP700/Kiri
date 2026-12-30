import type {
  DecorationId, Design, EdgeId, FoldId, Hue, HueId, Looks, PaperId, ReadyBox, Style,
} from './types';

// Everything a person can choose. Each list is independent, so any mix works.
const folds: Record<FoldId, string> = {
  envelope: 'Envelope', lotus: 'Lotus', pinwheel: 'Pinwheel', fortune: 'Fortune teller', fan: 'Accordion',
};
const papers: Record<PaperId, string> = {
  plain: 'Plain', dots: 'Dots', stripes: 'Stripes', waves: 'Waves', checks: 'Checks', blossom: 'Blossom',
};
const decorations: Record<DecorationId, string> = {
  year: 'Year', fireworks: 'Fireworks', confetti: 'Confetti', fans: 'Paper fans', lights: 'String lights', snow: 'Snow',
  trees: 'Pine trees', snowman: 'Snowman', cranes: 'Cranes', stars: 'Stars', lanterns: 'Lanterns', tulips: 'Tulips', clouds: 'Clouds',
};
const edges: Record<EdgeId, string> = { none: 'None', thin: 'Thin', thick: 'Thick', torn: 'Torn' };

type Five = [string, string, string, string, string];
type Six = [string, string, string, string, string, string];
const hue = (name: string, [ground, ink, go, goink, soft]: Five, [out, out2, inn, dot, wall, wall2]: Six, bits: Five): Hue =>
  ({ name, ground, ink, go, goink, soft, out, out2, inn, dot, wall, wall2, rim: inn, bits });

export const hues: Record<HueId, Hue> = {
  marigold: hue('Marigold', ['#ffb31a', '#3d0b2f', '#d3195c', '#ffffff', '#ffd27a'], ['#d3195c', '#b81250', '#ffe7bf', '#f0598f', '#5e1a4d', '#46113a'], ['#ffb31a', '#ff5a4e', '#17a398', '#fff3dc', '#f0598f']),
  holly: hue('Holly', ['#b51f2e', '#fff3df', '#fff3df', '#8a1522', '#96182a'], ['#1f6b4c', '#17553c', '#fff3df', '#d8404a', '#134d38', '#0d3a2a'], ['#ffd166', '#f25f5c', '#fff3df', '#7bc8a4', '#e8b04a']),
  sky: hue('Sky', ['#a5d8ee', '#17323f', '#17323f', '#ffffff', '#c9e9f6'], ['#ff8a70', '#f07458', '#fffaf0', '#ffb3a1', '#3d7f9c', '#2f6a85'], ['#ff8a70', '#fffaf0', '#ffd166', '#3d7f9c', '#f06a50']),
  plum: hue('Plum', ['#3b1d5e', '#ffe9f3', '#ff9ec4', '#3b1d5e', '#52307c'], ['#ff9ec4', '#ee82ad', '#fff0f6', '#b78be0', '#24103d', '#1b0a30'], ['#ff9ec4', '#ffd166', '#b78be0', '#fff0f6', '#7de0d0']),
  peacock: hue('Peacock', ['#0f7565', '#fff6e0', '#ffcf4a', '#0a3b33', '#0c6154'], ['#ffcf4a', '#eeb92c', '#fff6e0', '#f0735a', '#0a4a40', '#073830'], ['#ffcf4a', '#f0735a', '#fff6e0', '#58c9b9', '#f4a03a']),
  rose: hue('Rose', ['#f7b7c6', '#4a1230', '#a81e4f', '#ffffff', '#fbd3dc'], ['#a81e4f', '#8f1742', '#fff4ee', '#e98aa6', '#7d1f45', '#641636'], ['#a81e4f', '#ffd9a0', '#fff4ee', '#e2607f', '#6f9f8a']),
  cobalt: hue('Cobalt', ['#1f4fd1', '#ffffff', '#ffd34d', '#10296b', '#1a43b4'], ['#ff6b4a', '#ec5535', '#fff3e0', '#7d9cf0', '#12307f', '#0d2463'], ['#ff6b4a', '#ffd34d', '#fff3e0', '#7d9cf0', '#ff9f8a']),
  kraft: hue('Kraft', ['#d9b384', '#3a2313', '#3a2313', '#fff3e0', '#e7cba6'], ['#b98850', '#a87840', '#fffaf0', '#c2452d', '#6e4a2a', '#573a20'], ['#c2452d', '#fffaf0', '#e0a23a', '#4f7d6b', '#8a5a30']),
};

const ownStyle = (fold: FoldId, paper: PaperId, hueId: HueId, inside: DecorationId[]): Style =>
  ({ fold, paper, hue: hueId, inside, count: 0, deep: 44, edge: 'thin', wonky: false });

const ready: ReadyBox[] = [
  { id: 'winter', name: 'Winter', sample: 'house', line: year => `Happy New Year ${year}`, style: ownStyle('fortune', 'waves', 'holly', ['snow', 'trees', 'snowman', 'lights']) },
  { id: 'newyear', name: 'New Year', sample: 'boats', line: year => `Happy New Year ${year}`, style: ownStyle('envelope', 'dots', 'marigold', ['year', 'fireworks', 'confetti', 'fans']) },
  { id: 'xmas', name: 'Christmas', sample: 'coffee', line: () => 'Merry Christmas', style: ownStyle('pinwheel', 'stripes', 'holly', ['snow', 'trees', 'lights']) },
  { id: 'plain', name: 'Origami', sample: 'house', line: () => 'Wish you were here', style: ownStyle('lotus', 'waves', 'sky', ['cranes', 'clouds', 'tulips']) },
  { id: 'birthday', name: 'Birthday', sample: 'coffee', line: () => 'Happy Birthday', style: ownStyle('fan', 'stripes', 'cobalt', ['confetti', 'lanterns']) },
  { id: 'letter', name: 'Love letter', sample: 'boats', line: () => 'I miss you', style: ownStyle('envelope', 'plain', 'rose', ['stars', 'tulips']) },
  { id: 'moon', name: 'Moonlight', sample: 'house', line: () => 'Good night', style: ownStyle('lotus', 'plain', 'plum', ['stars', 'clouds']) },
];

const COUNTS: readonly Design['count'][] = [0, 2, 3, 4, 5, 6];
const LONGEST = 200;

const keys = <K extends string>(o: Record<K, unknown>) => Object.keys(o) as K[];
const any = <T>(list: readonly T[]): T => list[Math.floor(Math.random() * list.length)];
const known = <K extends string>(list: Record<K, unknown>, x: unknown): x is K =>
  typeof x === 'string' && Object.prototype.hasOwnProperty.call(list, x);
const pick = <K extends string>(list: Record<K, unknown>, x: unknown, fallback: K): K => known(list, x) ? x : fallback;

// One from each of these groups at most, which keeps the photo clear.
const CROWD: DecorationId[][] = [['cranes', 'stars', 'lanterns', 'lights'], ['trees', 'fans', 'tulips'], ['snowman', 'fans', 'tulips'], ['snow', 'confetti']];

function surprise(now: Design): Design {
  const other = <K extends string>(list: Record<K, unknown>, was: K) => any(keys(list).filter(k => k !== was));
  // Keep postcards clean and timeless: never drop giant year numbers in Surprise me, and limit to 2 subtle accents.
  const pool = keys(decorations)
    .filter(k => k !== 'year')
    .map(k => ({ k, at: Math.random() }))
    .sort((a, b) => a.at - b.at);
  const inside: DecorationId[] = [];
  for (const { k } of pool) {
    if (inside.length < 2 && !CROWD.some(g => g.includes(k) && g.some(x => inside.includes(x)))) inside.push(k);
  }
  return {
    fold: other(folds, now.fold), paper: other(papers, now.paper), hue: other(hues, now.hue), inside,
    count: now.count, deep: 34 + Math.floor(Math.random() * 28),
    edge: Math.random() < .6 ? 'thin' : any(keys(edges)), wonky: Math.random() < .3, line: now.line,
  };
}

function clean(saved: unknown, fallback: Design): Design {
  const d: Record<string, unknown> = saved && typeof saved === 'object' ? { ...saved } : {};
  const count = COUNTS.find(n => n === d.count);
  return {
    fold: pick(folds, d.fold, fallback.fold),
    paper: pick(papers, d.paper, fallback.paper),
    hue: pick(hues, d.hue, fallback.hue),
    inside: Array.isArray(d.inside)
      ? [...new Set(d.inside.filter((x): x is DecorationId => known(decorations, x)))]
      : [...fallback.inside],
    count: count ?? fallback.count,
    deep: typeof d.deep === 'number' && Number.isFinite(d.deep) ? Math.max(18, Math.min(70, d.deep)) : fallback.deep,
    edge: pick(edges, d.edge, fallback.edge),
    wonky: typeof d.wonky === 'boolean' ? d.wonky : fallback.wonky,
    line: typeof d.line === 'string' ? [...d.line].slice(0, LONGEST).join('') : fallback.line,
  };
}

const year = (now: Date = new Date()) => now.getFullYear() + (now.getMonth() >= 6 ? 1 : 0);

export const looks: Looks = { folds, papers, decorations, edges, hues, ready, surprise, clean, year };
