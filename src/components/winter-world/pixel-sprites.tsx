// Crisp run-length-encoded SVG pixel-art sprites for Shoebox's living 2D winter world.
// Zero external dependencies; consistent 1:1 pixel grid with shape-rendering="crispEdges".

import React from 'react';

export const PIXEL_PALETTE: Readonly<Record<string, string>> = {
  o: '#42251D', // espresso outline
  w: '#FFFDF8', // snow white
  s: '#E7DFD7', // snow shadow
  b: '#8C4E32', // cabin wood mid
  d: '#633320', // cabin wood dark
  l: '#B8744B', // cabin wood light
  g: '#486A54', // pine mid
  G: '#2F4A39', // pine dark
  r: '#B94735', // terracotta red
  R: '#87372F', // deep burgundy
  y: '#F7C96E', // warm glow yellow
  Y: '#E7AD62', // warm amber
  f: '#C66A36', // fox fur
  F: '#9B4822', // fox dark
  t: '#E8C59B', // tan belly
  k: '#3A231D', // hat / coal
  n: '#E87A35', // carrot nose
  u: 'cls:px-glow', // animated glowing window / light
};

export const SPRITES = {
  logoBox: [
    '....o..o....',
    '...oYo.oYo..',
    '..ooYYYYoo..',
    '.oRRRRRRRRo.',
    '.oRrrYYrrRo.',
    '.oooooooooo.',
    '..orrrYYro..',
    '..orrrYYro..',
    '..orrrYYro..',
    '..oRRRYYRo..',
    '..oooooooo..',
  ],
  pineTall: [
    '.......oo.......',
    '......oGwo......',
    '.....oGwwGo.....',
    '....oGgwwgGo....',
    '....oGGggGGo....',
    '...oGwwggwwGo...',
    '..oGggGggGggGo..',
    '..oGGggGGggGGo..',
    '.oGwwwggggwwwGo.',
    '.oGggGggggGggGo.',
    '.oGGggGGGGggGGo.',
    'oGwwwggggggwwwGo',
    'oGgggGggggGgggGo',
    'oGGGggGGGGggGGGo',
    '.ooGGGGGGGGGGoo.',
    '.....ooddoo.....',
    '.....ooddoo.....',
    '....ooossssoo...',
  ],
  pineSmall: [
    '.....oo.....',
    '....oGwo....',
    '...oGwwGo...',
    '..oGggwwGo..',
    '..oGGggGGo..',
    '.oGwwggwwGo.',
    '.oGggGGggGo.',
    'oGwwggggwwGo',
    'oGGGggggGGGo',
    '.ooGGGGGGoo.',
    '....oddo....',
    '...oossoo...',
  ],
  cabin: [
    '...............oo.......',
    '..............oRRo......',
    '.............oRrrRo.....',
    '............ooRrrRo.....',
    '..........oowwoooRoo....',
    '........oowwwwwwoRRo....',
    '......oowwwwwwwwwwoo....',
    '....oowwwwwwsswwwwwoo...',
    '..oowwwwwwsssssswwwwwoo.',
    '.owwwwwsssddddddssswwwwo',
    'oowwwssddddddddddddsswoo',
    '.oooobbbbbbbbbbbbbboooo.',
    '..oobllbbbbbbbbbbllboo..',
    '..oobboouuobboouuobboo..',
    '..oobboouuobboouuobboo..',
    '..oobllboobllboobllboo..',
    '..oobbbboooddoobbbbboo..',
    '..oobbbboouddoobbbbboo..',
    '..oobllboooddooblllboo..',
    '..oodddddooddoodddddoo..',
    '.oossssssssssssssssssoo.',
  ],
  lamp: [
    '..ooo..',
    '.oYYYo.',
    '.oYuuo.',
    '.oYYYo.',
    '..ooo..',
    '...o...',
    '...o...',
    '...o...',
    '...o...',
    '..ooo..',
  ],
  fox: [
    '...o...o........',
    '..ofo.ofo.......',
    '..offfffo.......',
    '.offfofffo......',
    '.offffffffo.....',
    '..otttfffo......',
    '...orrrrro..oo..',
    '..ofrrfffooowwo.',
    '..offfffffowffo.',
    '..offfffffoffo..',
    '..oFffffFFfoo...',
    '..oFo..oFo......',
    '..oo....oo......',
  ],
  snowman: [
    '....oooooo....',
    '....okkkko....',
    '....okrrko....',
    '..oooooooooo..',
    '....owwwwo....',
    '...owkwwkwo...',
    '...owwwnnno...',
    '...owwwwwwo...',
    '...orrrrrro...',
    '..owwrrowwwo..',
    '.owwwwrowwwwo.',
    '.owwwwkwwwwwo.',
    '.owwwwwwwwwwo.',
    '.oswwwkwwwwso.',
    '..oswwwwwwso..',
    '...oooooooo...',
  ],
  gift: [
    '...oYo..oYo...',
    '..oYYYYYYYYo..',
    '.orrrrYYrrrro.',
    '.orrrrYYrrrro.',
    '.oooooooooooo.',
    '..orrrYYrrro..',
    '..orrrYYrrro..',
    '..oRRRYYRRRo..',
    '..oooooooooo..',
  ],
  signpost: [
    '....oo....',
    '.oooooooo.',
    'ollllllllo',
    'olwwlwwllo',
    '.oooooooo.',
    '....oo....',
    '....oo....',
    '....oo....',
    '...osso...',
  ],
  santaSleigh: [
    '............................o..o......o..o......o..o....',
    '....oo......................offo......offo......offo....',
    '...orro......oo...........oofffo....oofffo....oofffo....',
    '..orwwro....oYYo........offffffo..offffffo..offffffo....',
    '..orrrro...oYrrYo.......oFo..oFo..oFo..oFo..oFo..oFo....',
    '.oRRRRRRo.oRRRRRRooooooo................................',
    '.oRrrrrRRRRrrrrrrRo.....................................',
    '..oYYYYYYYYYYYYYYo......................................',
    '.oYYYYYYYYYYYYYYYYo.....................................',
  ],
  twigLeft: [
    'o...............',
    '.o...rr.........',
    '..o..rr.........',
    '...o.o....g.....',
    '....oo...gg.....',
    '..rr..o.g.......',
    '..rr...oo...rr..',
    '....o...o...rr..',
    '.....oo..o..o...',
    '.......oo.oo....',
    '.........oo.....',
  ],
  twigRight: [
    '...............o',
    '.........rr...o.',
    '.........rr..o..',
    '.....g....o.o...',
    '.....gg...oo....',
    '.......g.o..rr..',
    '..rr...oo...rr..',
    '..rr...o...o....',
    '...o..o..oo.....',
    '....oo.oo.......',
    '.....oo.........',
  ],
  iconSnow: [
    '.....oo.....',
    '..o..oo..o..',
    '...o.oo.o...',
    '....oooo....',
    '.oooooooooo.',
    '....oooo....',
    '...o.oo.o...',
    '..o..oo..o..',
    '.....oo.....',
  ],
  iconLights: [
    'oooooooooooo',
    '..o......o..',
    '.oYo....oYo.',
    '.oYo....oYo.',
    '..o..oo..o..',
    '....oYYo....',
    '....oYYo....',
    '.....oo.....',
  ],
  iconSanta: [
    '....oooo....',
    '...orrrro...',
    '..orrrrwo...',
    '.owwwwwwwwo.',
    '.oowwwwwwoo.',
    '..owowwowo..',
    '..owwwwwwo..',
    '...owwwwo...',
    '....oooo....',
  ],
  iconStar: [
    '.....oo.....',
    '.....YY.....',
    '....YYYY....',
    '.ooYYYYYYoo.',
    '..YYYYYYYY..',
    '....YYYY....',
    '.....YY.....',
    '.....oo.....',
  ],
  iconConfetti: [
    '..rr....YY..',
    '..rr....YY..',
    '......gg....',
    '.YY...gg.rr.',
    '.YY......rr.',
    '....rr......',
    '.gg.rr..YY..',
    '.gg.....YY..',
  ],
} as const;

export type SpriteName = keyof typeof SPRITES;

interface RunRect {
  x: number;
  y: number;
  w: number;
  fill?: string;
  className?: string;
}

const cache = new Map<SpriteName, { w: number; h: number; rects: RunRect[] }>();

function compile(name: SpriteName) {
  const hit = cache.get(name);
  if (hit) return hit;
  const rows = SPRITES[name];
  const h = rows.length;
  const w = Math.max(...rows.map(r => r.length));
  const rects: RunRect[] = [];
  for (let y = 0; y < h; y++) {
    const row = rows[y];
    let x = 0;
    while (x < row.length) {
      const ch = row[x];
      const val = PIXEL_PALETTE[ch];
      if (!val) { x++; continue; }
      let run = 1;
      while (x + run < row.length && row[x + run] === ch) run++;
      if (val.startsWith('cls:')) rects.push({ x, y, w: run, className: val.slice(4) });
      else rects.push({ x, y, w: run, fill: val });
      x += run;
    }
  }
  const built = { w, h, rects };
  cache.set(name, built);
  return built;
}

export function PixelSprite({
  name,
  className = '',
  label,
}: {
  name: SpriteName;
  className?: string;
  label?: string;
}) {
  const { w, h, rects } = compile(name);
  return (
    <svg
      viewBox={`0 0 ${w} ${h}`}
      shapeRendering="crispEdges"
      className={`px-svg ${className}`.trim()}
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      {rects.map((r, i) => (
        <rect key={i} x={r.x} y={r.y} width={r.w} height={1} fill={r.fill} className={r.className} />
      ))}
    </svg>
  );
}
