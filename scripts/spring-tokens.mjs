// Generates src/styles/springs.css once from the DESIGN.md section 6 spring feels
// using motion's spring() generator sampled at 20ms steps. Run via `node scripts/spring-tokens.mjs`.
import fs from 'node:fs';
import path from 'node:path';
import { spring } from 'motion';

const FEELS = [
  { name: 'opens', stiffness: 22, damping: 8.4, mass: 1 },
  { name: 'falls-shut', stiffness: 90, damping: 16, mass: 1 },
  { name: 'shuts', stiffness: 60, damping: 15, mass: 1 },
  { name: 'drops', stiffness: 320, damping: 20, mass: 0.9 },
  { name: 'flies', stiffness: 180, damping: 18, mass: 1 },
  { name: 'lid', stiffness: 300, damping: 32, mass: 1 },
];

function sampleLinear({ stiffness, damping, mass }) {
  const gen = spring({ keyframes: [0, 1], stiffness, damping, mass });
  const values = [];
  for (let t = 0; t <= 2400; t += 20) {
    const state = gen.next(t);
    values.push(state.value);
    if (state.done && t >= 200) break;
  }
  const last = values.length - 1;
  const points = values.map((v, i) => {
    if (i === 0) return '0';
    if (i === last) return '1';
    const pct = Math.round((i / last) * 100);
    return `${Number(v.toFixed(3))} ${pct}%`;
  });
  return `linear(${points.join(', ')})`;
}

const lines = [
  '/* Generated once by scripts/spring-tokens.mjs from DESIGN.md section 6 feels.',
  '   The app never imports spring() at runtime. */',
  ':root {',
  ...FEELS.map(f => `  --spring-${f.name}: ${sampleLinear(f)};`),
  '}',
  '',
  '@supports not (transition-timing-function: linear(0, 1)) {',
  '  :root {',
  ...FEELS.map(f => `    --spring-${f.name}: cubic-bezier(.4, 0, .3, 1);`),
  '  }',
  '}',
  '',
];

const outPath = path.resolve('src/styles/springs.css');
fs.writeFileSync(outPath, lines.join('\n'), 'utf8');
console.log('Wrote', outPath);
