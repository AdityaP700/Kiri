import { beforeAll, describe, expect, it, vi } from 'vitest';
import { engine, looks, type DecorationId, type Design, type FoldId, type PaperId, type Scene } from '@/engine';
import { ours } from '@/engine/scene';
import { asScene, canvasOf, difference, newDraw, oldCut, oldDraw, oldSample, penOf } from './help';

const views = [0, .4, 1].map(open => ({ open, x: .6, y: -.4, t: 1.3, ground: true }));
const ids = <K extends string>(o: Readonly<Record<K, unknown>>) => Object.keys(o) as K[];

vi.setConfig({ testTimeout: 90_000 });
beforeAll(() => engine.fonts());

describe('the drawing matches the reference', () => {
  for (const box of looks.ready.filter(b => !b.style.inside.includes('snowman'))) it(`${box.sample}, as the ${box.name} box`, async () => {
    const design: Design = { ...box.style, line: box.line(2027) }, source = await oldSample(box.sample), layers = oldCut(source, design), scene = asScene(layers, source.aspect);
    for (const view of views) {
      const d = difference(oldDraw(layers, source.aspect, design, view, looks.year()), newDraw(scene, design, view));
      console.log(box.sample, 'open', view.open, JSON.stringify(d));
      expect(d.mean).toBeLessThan(.05); expect(d.worst).toBeLessThanOrEqual(4);
    }
  });

  it('for every fold, paper and decoration', async () => {
    const source = await oldSample('boats'), base: Design = { ...looks.ready[0].style, inside: [], line: '', wonky: true, edge: 'torn' };
    const layers = oldCut(source, base), scene = asScene(layers, source.aspect);
    const designs: Design[] = [
      ...ids(looks.folds).map((fold: FoldId) => ({ ...base, fold })),
      ...ids(looks.papers).map((paper: PaperId) => ({ ...base, paper })),
      ...ids(looks.decorations).filter(k => k !== 'snowman').map((k: DecorationId) => ({ ...base, inside: [k] })),
      { ...base, inside: ['snow', 'confetti', 'year'], deep: 70, hue: 'holly' },
    ];
    for (const design of designs) for (const open of [.3, .75, 1]) {
      const view = { open, x: -1, y: 1, t: 5.1, ground: false };
      const d = difference(oldDraw(layers, source.aspect, design, view, looks.year()), newDraw(scene, design, view));
      expect(d.worst, `${design.fold} ${design.paper} ${design.inside} at ${open}`).toBeLessThanOrEqual(4);
    }
  });
});

describe('drawing at other sizes and states', () => {
  let scene: Scene;
  const design: Design = { ...looks.ready[0].style, inside: ids(looks.decorations), line: 'Happy New Year 2027' };
  beforeAll(async () => { scene = await engine.cutSample('boats', design); });

  it.each([720, 480, 270])('at %i wide looks like the full one', width => {
    for (const view of views) {
      const full = newDraw(scene, design, view), small = newDraw(scene, design, view, width), shrunk = canvasOf(small.width, small.height), g = penOf(shrunk);
      g.imageSmoothingQuality = 'high'; g.drawImage(full, 0, 0, small.width, small.height);
      const d = difference(shrunk, small);
      console.log(width, 'open', view.open, JSON.stringify(d));
      expect(d.mean).toBeLessThan(4);
    }
  });

  it('keeps shrunk paper for two sizes and frees it', async () => {
    const mine = ours(await engine.recut(scene, design)), a = mine.sheetsFor(480), b = mine.sheetsFor(600);
    expect(mine.sheetsFor(470)).toBe(a); expect(a[0].image.width).toBeLessThan(b[0].image.width); expect(mine.sheetsFor(1080)).toBe(mine.layers);
    mine.sheetsFor(720); expect(b[0].image.width).toBe(0); expect(a[0].image.width).toBeGreaterThan(0);
    mine.dispose(); expect(a[0].image.width).toBe(0);
  });

  it('nothing moves while shut, so the clip starts and ends on the same picture', () => {
    for (const box of looks.ready) {
      const d = { ...box.style, line: 'Hi' };
      expect(difference(newDraw(scene, d, engine.clip(0)), newDraw(scene, d, engine.clip(8))).worst).toBe(0);
      expect(difference(newDraw(scene, d, engine.clip(0)), newDraw(scene, d, engine.clip(7.97))).worst).toBe(0);
    }
  });

  it('leaves the context as it found it and ignores its state', () => {
    const { width, height } = engine.size(scene.aspect), c = canvasOf(width, height), g = penOf(c), view = views[2];
    g.globalAlpha = .3; g.fillStyle = '#123456'; g.translate(50, 50); g.globalCompositeOperation = 'xor';
    engine.draw(g, scene, design, view);
    expect(g.globalAlpha).toBeCloseTo(.3); expect(g.fillStyle).toBe('#123456'); expect(g.getTransform().e).toBe(50); expect(g.globalCompositeOperation).toBe('xor');
    expect(difference(c, newDraw(scene, design, view)).worst).toBeLessThanOrEqual(1);
  });

  it('leaves out only the star when asked', () => {
    const d: Design = { ...design, paper: 'plain' }, { x, y, r } = engine.seal(scene.aspect, d, 0), without = newDraw(scene, d, { ...views[0], seal: false });
    const [red, green, blue] = penOf(without).getImageData(Math.round(x), Math.round(y), 1, 1).data, dot = looks.hues[d.hue].dot;
    expect(`#${[red, green, blue].map(v => v.toString(16).padStart(2, '0')).join('')}`).not.toBe(dot);
    const a = newDraw(scene, d, views[0]); for (const c of [a, without]) penOf(c).clearRect(x - r - 14, y - r - 14, r * 2 + 34, r * 2 + 34);
    expect(difference(a, without).worst).toBe(0);
  });

  it('the snowman stands low, sways, and is back in place after 8 seconds', () => {
    const at = (t: number, inside: DecorationId[]) => newDraw(scene, { ...design, inside, line: '' }, { open: 1, x: 0, y: 0, t, ground: true }), still = at(1, ['snowman']);
    expect(difference(still, at(3, ['snowman'])).worst).toBeGreaterThan(16);
    expect(difference(at(0, ['snowman']), at(8, ['snowman'])).worst).toBeLessThanOrEqual(1);
    const none = at(1, []), top = Math.round(none.height * .5); for (const c of [still, none]) penOf(c).clearRect(0, top, c.width, c.height);
    expect(difference(still, none).worst).toBe(0);
  });

  it('leaves the canvas see-through without the ground', () => {
    const c = newDraw(scene, design, { ...views[2], ground: false });
    expect(penOf(c).getImageData(1, 1, 1, 1).data[3]).toBe(0);
  });

  it('the seal is where it is drawn', () => {
    for (const fold of ids(looks.folds)) {
      const d: Design = { ...design, fold, paper: 'plain' }, { x, y } = engine.seal(scene.aspect, d, 0), c = newDraw(scene, d, views[0]);
      const [r, g, b] = penOf(c).getImageData(Math.round(x), Math.round(y), 1, 1).data, dot = looks.hues[d.hue].dot;
      expect(`#${[r, g, b].map(v => v.toString(16).padStart(2, '0')).join('')}`).toBe(dot);
    }
  });

  it('draws a blank sheet, and a disposed scene without failing', () => {
    const plain = engine.blank(1.2);
    expect(plain.aspect).toBe(1.2); expect(plain.sheets).toBe(1);
    newDraw(plain, design, views[2]); plain.dispose(); plain.dispose(); newDraw(plain, design, views[2]);
  });
});
