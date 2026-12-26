import { readFileSync, statSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { engine, looks, type Design } from '@/engine';
import { MODEL_BYTES, WASM_BYTES } from '@/engine/helper';
import { look } from '@/engine/photo';
import * as old from '../../reference/looks.js';

const base: Design = { ...looks.ready[1].style, line: 'Hello' };

describe('looks', () => {
  it('has every choice of the reference, unchanged, and the new ones', () => {
    expect(looks.folds).toEqual(old.FOLDS);
    expect(looks.papers).toEqual(old.PAPERS);
    expect(looks.decorations).toEqual({ ...old.INSIDE, snowman: 'Snowman' });
    expect(looks.edges).toEqual(old.EDGES);
    expect(looks.hues).toEqual(old.HUES);
    const own = (name: string, fold: string, paper: string, hue: string, inside: string[]) => ({ name, fold, paper, hue, inside });
    const all = {
      winter: own('Winter', 'fortune', 'waves', 'holly', ['snow', 'trees', 'snowman', 'lights']),
      ...old.READY,
      birthday: own('Birthday', 'fan', 'stripes', 'cobalt', ['confetti', 'lanterns']),
      letter: own('Love letter', 'envelope', 'plain', 'rose', ['stars', 'tulips']),
      moon: own('Moonlight', 'lotus', 'plain', 'plum', ['stars', 'clouds']),
    };
    expect(looks.ready.map(r => r.id)).toEqual(Object.keys(all));
    expect(Object.fromEntries(looks.ready.map(r => [r.id, { name: r.name, ...r.style }])))
      .toEqual(Object.fromEntries(Object.entries(all).map(([id, r]) => [id, { ...r, ...old.LAYERS }])));
    expect(looks.ready.map(r => r.line(2027))).toEqual(['Happy New Year 2027', 'Happy New Year 2027', 'Merry Christmas', 'Wish you were here', 'Happy Birthday', 'I miss you', 'Good night']);
  });

  it('surprise always changes the paper and keeps the words and sheets', () => {
    let now: Design = { ...base, count: 4 };
    for (let i = 0; i < 300; i++) {
      const next = looks.surprise(now);
      expect(looks.clean(next, base)).toEqual(next);
      expect(next).toMatchObject({ line: 'Hello', count: 4 });
      expect(next.fold).not.toBe(now.fold); expect(next.paper).not.toBe(now.paper); expect(next.hue).not.toBe(now.hue);
      expect(next.inside.length).toBeGreaterThan(0); expect(next.inside.length).toBeLessThanOrEqual(4);
      now = next;
    }
  });

  it.each([null, undefined, 0, NaN, '', 'junk', [], {}, () => 1, new Date(), [1, 2]])('clean survives %s', junk => {
    expect(looks.clean(junk, base)).toEqual(base);
  });

  it('clean keeps what is good and replaces what is not', () => {
    expect(looks.clean({
      fold: 'constructor', paper: 'waves', hue: 7, inside: ['snow', 'snow', 'toString', null, { a: 1 }, 'year'],
      count: 1, deep: 9000, edge: '__proto__', wonky: 'yes', line: 12, extra: 'gone',
    }, base)).toEqual({ ...base, paper: 'waves', inside: ['snow', 'year'], deep: 70 });
    expect(looks.clean({ deep: Infinity, count: '3', inside: 'snow', line: 'x'.repeat(5000) }, base)).toEqual({ ...base, line: 'x'.repeat(200) });
    const got = looks.clean({}, base); got.inside.push('snow');
    expect(base.inside).not.toContain('snow');
  });

  it('the year turns over in July', () => {
    expect(looks.year(new Date(2026, 5, 30))).toBe(2026);
    expect(looks.year(new Date(2026, 6, 1))).toBe(2027);
    expect(looks.year(new Date(2027, 0, 1))).toBe(2027);
  });
});

describe('plain maths', () => {
  it('imports and answers without a browser', () => {
    expect(engine.canRecord()).toBeNull();
    expect(engine.size(1)).toEqual({ width: 1080, height: 1152 });
    for (const aspect of [.75, .9, 1, 1.1, 1.34]) expect(engine.size(aspect).height % 2).toBe(0);
  });

  it('the clip loops without a jump', () => {
    expect(engine.clip(8)).toEqual(engine.clip(0));
    expect(engine.clip(0)).toEqual({ open: 0, x: 0, y: 0, t: 0, ground: true });
    expect(engine.clip(4).open).toBe(1);
    for (let t = 0; t < 8; t += 1 / 60) {
      const a = engine.clip(t), b = engine.clip(t + 1 / 60);
      expect(Math.abs(a.open - b.open)).toBeLessThan(.02); expect(Math.abs(a.x - b.x)).toBeLessThan(.05); expect(Math.abs(a.y - b.y)).toBeLessThan(.05);
    }
  });

  it('the seal is there when shut and gone when open', () => {
    for (const fold of ['envelope', 'lotus', 'pinwheel', 'fortune', 'fan'] as const) {
      expect(engine.seal(1, { ...base, fold }, 0).r).toBeCloseTo(86);
      expect(engine.seal(1, { ...base, fold }, 1).r).toBe(0);
    }
  });

  it('knows the exact size of the helper files', () => {
    expect(statSync('public/engine/depth.onnx').size).toBe(MODEL_BYTES);
    expect(statSync('node_modules/onnxruntime-web/dist/ort-wasm-simd-threaded.wasm').size).toBe(WASM_BYTES);
  });
});

describe('reading the first bytes', () => {
  const text = (s: string) => new TextEncoder().encode(s.padEnd(64));
  it('reads the size of a sample', () => {
    expect(look(readFileSync('public/samples/boats.jpg'))).toMatchObject({ kind: 'jpeg' });
    const png = look(readFileSync('public/samples/boats-depth.png'));
    expect(png?.kind).toBe('png'); expect(png?.width).toBeGreaterThan(100);
  });
  it('refuses what is not a photo', () => {
    expect(look(new Uint8Array())).toBeNull();
    expect(look(text('<svg xmlns="http://www.w3.org/2000/svg">'))).toBeNull();
    expect(look(text('%PDF-1.7'))).toBeNull();
    expect(look(text('just some words'))).toBeNull();
    const heic = text('....ftypheic....mif1heic'); heic.set([0, 0, 0, 24]);
    expect(look(heic)).toBeNull();
    const avif = text('....ftypavif....mif1miaf'); avif.set([0, 0, 0, 24]);
    expect(look(avif)?.kind).toBe('avif');
  });
});
